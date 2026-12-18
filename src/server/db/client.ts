import { drizzle, type NodePgDatabase } from "drizzle-orm/node-postgres";
import pg from "pg";
import { requireDatabaseUrl } from "@/server/env";
import { DB_FUNCTIONS, type DbFunctions } from "@/server/db/functions";
import * as schema from "@/server/db/schema";
import { toIsoTimestamp } from "@/server/db/schema";
import { toUserMessage } from "@omerdlw/base-framework/utils";
import { getTableColumns, type Table } from "drizzle-orm";

pg.types.setTypeParser(pg.types.builtins.TIMESTAMPTZ, toIsoTimestamp);
pg.types.setTypeParser(pg.types.builtins.DATE, (value) => value);
pg.types.setTypeParser(pg.types.builtins.NUMERIC, Number.parseFloat);
pg.types.setTypeParser(pg.types.builtins.INT8, Number);

type Database = NodePgDatabase<typeof schema>;

interface Queryable {
  query: (
    config: string | pg.QueryConfig,
    values?: unknown[],
  ) => Promise<pg.QueryResult>;
}

export interface Session {
  db: Database;
  call: <N extends keyof DbFunctions>(
    name: N,
    args?: DbFunctions[N]["args"],
  ) => Promise<DbFunctions[N]["returns"]>;
}

const globalPool = globalThis as typeof globalThis & { guffinPool?: pg.Pool };

const CONNECT_TIMEOUT_MS = 10_000;
const QUERY_TIMEOUT_MS = 15_000;
const SLOW_QUERY_TIMEOUT_MS = 120_000;
const SLOW_FUNCTIONS: ReadonlySet<string> = new Set(["refresh_home_pulse"]);

const WORKERS_MODULE = "cloudflare:workers";
const hyperdriveUrl: string | null = await import(
  /* webpackIgnore: true */ WORKERS_MODULE
)
  .then(
    (module: { env?: { HYPERDRIVE?: { connectionString?: string } } }) =>
      module.env?.HYPERDRIVE?.connectionString ?? null,
  )
  .catch(() => null);

function createPool(max: number): pg.Pool {
  const pool = new pg.Pool({
    connectionString: hyperdriveUrl ?? requireDatabaseUrl(),
    connectionTimeoutMillis: CONNECT_TIMEOUT_MS,
    idleTimeoutMillis: 30_000,
    keepAlive: true,
    max,
    query_timeout: QUERY_TIMEOUT_MS,
  });
  pool.on("error", (error) => {
    console.warn("[db] idle client error:", error.message);
  });
  return pool;
}

function getPool(): pg.Pool {
  globalPool.guffinPool ??= createPool(10);
  return globalPool.guffinPool;
}

/**
 * The Worker entry runs every request inside a scope (`worker/scope.ts`) and
 * closes it once the response has been sent. Workers can't share a socket
 * between requests, so on Hyperdrive each request gets one small pool of its
 * own: every query of that request reuses its connections, instead of opening
 * a new one per query.
 */
interface RequestScope {
  cleanups: (() => Promise<unknown>)[];
  closed: boolean;
  values: Map<string, unknown>;
}

const SCOPE_KEY = "__guffinRequestScope";

const REQUEST_POOL = "db.pool";

const REQUEST_POOL_SIZE = 5;

function requestScope(): RequestScope | undefined {
  const holder = globalThis as typeof globalThis & {
    [SCOPE_KEY]?: { getStore(): RequestScope | undefined };
  };
  return holder[SCOPE_KEY]?.getStore();
}

function requestPool(): pg.Pool | null {
  const scope = requestScope();
  if (!scope || scope.closed) return null;
  const kept = scope.values.get(REQUEST_POOL);
  if (kept instanceof pg.Pool) return kept;
  const pool = createPool(REQUEST_POOL_SIZE);
  scope.values.set(REQUEST_POOL, pool);
  scope.cleanups.push(() => pool.end().catch(() => undefined));
  return pool;
}

async function withPool<T>(work: (pool: pg.Pool) => Promise<T>): Promise<T> {
  if (hyperdriveUrl === null) return work(getPool());
  const shared = requestPool();
  if (shared) return work(shared);
  const pool = createPool(1);
  try {
    return await work(pool);
  } finally {
    await pool.end().catch(() => undefined);
  }
}

const sharedClient: Queryable =
  hyperdriveUrl === null
    ? { query: (config, values) => getPool().query(config, values) }
    : {
        query: (config, values) =>
          withPool((pool) => pool.query(config, values)),
      };

function bind(client: Queryable): Session {
  return {
    call: (name, args) => callFunction(client, name, args),
    db: drizzle({ client: client as pg.Pool, schema }),
  };
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const PIN = "set_config('search_path', 'public', true)";

function scopeStatement(viewerId: string | null): string {
  if (viewerId === null)
    return `begin; select ${PIN}, set_config('role', 'anon', true)`;
  if (!UUID.test(viewerId)) throw new Error("Invalid viewer id");
  return `begin; select ${PIN}, set_config('role', 'authenticated', true), set_config('app.viewer_id', '${viewerId}', true)`;
}

const { prepareValue } = (
  pg as unknown as {
    utils: { prepareValue: (value: unknown) => unknown };
  }
).utils;

function inline(text: string, values: readonly unknown[] = []): string | null {
  const literals: string[] = [];
  for (const value of values) {
    const prepared = prepareValue(value);
    if (prepared === null || prepared === undefined) literals.push("NULL");
    else if (typeof prepared === "string")
      literals.push(pg.escapeLiteral(prepared));
    else return null;
  }

  let out = "";
  let quote: "'" | '"' | null = null;
  for (let i = 0; i < text.length; i++) {
    const char = text[i];
    if (quote) {
      out += char;
      if (char === quote) quote = null;
      continue;
    }
    if (char === "'" || char === '"') {
      quote = char;
      out += char;
      continue;
    }
    if (char === "$" && text[i - 1] === "$") return null;
    if (char !== "$" || !/\d/.test(text[i + 1] ?? "")) {
      out += char;
      continue;
    }
    let end = i + 1;
    while (/\d/.test(text[end] ?? "")) end++;
    const literal = literals[Number(text.slice(i + 1, end)) - 1];
    if (literal === undefined) return null;
    out += literal;
    i = end - 1;
  }
  return quote ? null : out.replace(/[\s;]+$/, "");
}

async function inScope(
  viewerId: string | null,
  config: string | pg.QueryConfig,
  values?: unknown[],
): Promise<pg.QueryResult> {
  const scope = scopeStatement(viewerId);
  const query: pg.QueryConfig & { rowMode?: "array" } =
    typeof config === "string" ? { text: config } : config;
  const work = query.name
    ? null
    : inline(query.text, values ?? (query.values as unknown[] | undefined));
  return withPool(async (pool) => {
    const client = await pool.connect();
    let broken = false;
    try {
      if (work !== null) {
        const results = (await client.query({
          rowMode: query.rowMode,
          text: `${scope}; ${work}; commit`,
          types: query.types,
        } as pg.QueryConfig)) as unknown as pg.QueryResult[];
        return results[2];
      }
      await client.query(scope);
      const result = await client.query(query, values);
      await client.query("commit");
      return result;
    } catch (error) {
      await client.query("rollback").catch(() => {
        broken = true;
      });
      throw error;
    } finally {
      client.release(broken);
    }
  });
}

async function callFunction<N extends keyof DbFunctions>(
  client: Queryable,
  name: N,
  args?: DbFunctions[N]["args"],
): Promise<DbFunctions[N]["returns"]> {
  const shape = DB_FUNCTIONS[name];
  const given = (args ?? {}) as Record<string, unknown>;
  const values: unknown[] = [];
  const params = shape.args.flatMap(([arg, type]) => {
    if (given[arg] === undefined) return [];
    const value = given[arg];
    values.push(
      type === "jsonb" && value !== null ? JSON.stringify(value) : value,
    );
    return [`${arg} => $${values.length}::${type}`];
  });
  const target = `public.${name}(${params.join(", ")})`;
  const text =
    shape.kind === "scalar"
      ? `select ${target} as value`
      : `select * from ${target}`;
  const { rows } = await client.query(
    SLOW_FUNCTIONS.has(name)
      ? ({
          query_timeout: SLOW_QUERY_TIMEOUT_MS,
          text,
          values,
        } as pg.QueryConfig)
      : text,
    SLOW_FUNCTIONS.has(name) ? undefined : values,
  );

  if (shape.kind === "scalar") {
    return (rows[0]?.value ?? null) as DbFunctions[N]["returns"];
  }
  return rows as DbFunctions[N]["returns"];
}

let adminSession: Session | null = null;

export function admin(): Session {
  adminSession ??= bind(sharedClient);
  return adminSession;
}

export function viewer(viewerId: string | null): Session {
  scopeStatement(viewerId);
  return bind({
    query: (config, values) => inScope(viewerId, config, values),
  });
}

export function pgError(error: unknown): pg.DatabaseError | null {
  let current: unknown = error;
  for (let depth = 0; current && depth < 3; depth += 1) {
    if (current instanceof pg.DatabaseError) return current;
    current = (current as { cause?: unknown }).cause;
  }
  return null;
}

export function pgErrorCode(error: unknown): string | null {
  return pgError(error)?.code ?? null;
}

const RAISED: Readonly<Record<string, string>> = {
  DIARY_DATE_BEFORE_LATEST_ENTRY: "This movie is already logged on a later day",
  DIARY_DATE_IN_FUTURE: "You can't log a movie in the future",
  LIST_FULL: "That list is full",
  "This account is private": "This account is private",
  "You cannot comment on your own list": "You can't comment on your own list",
  "A follow cannot be moved to other accounts": "You can't change this follow",
  "A follow request can only be accepted or rejected":
    "This follow request has already been answered",
  "A list's owner and slug cannot be changed": "This list can't be moved",
  "Authentication required": "Sign in to continue",
  "List not found": "That list no longer exists",
  "Not allowed to change this follow": "You can't change this follow",
  "Only the followed account can answer a follow request":
    "Only the person you asked can answer this request",
  "The order must contain every list item exactly once":
    "The list changed while you were arranging it. Please try again",
  "You cannot like your own list": "You can't like your own list",
  "You cannot like your own review": "You can't like your own review",
};

const CONSTRAINTS: Readonly<Record<string, string>> = {
  account_favorites_position_check:
    "You can pin up to 5 favorites. Unpin one first",
  accounts_bio_length: "Your bio can be up to 500 characters",
  accounts_display_name_length: "Your name can be 1 to 80 characters",
  accounts_username_format:
    "Usernames are 3-30 lowercase letters, numbers, _ or -, and start and end with a letter or number",
  accounts_username_key: "That username is already taken",
  auth_users_email_key: "That email is already linked to another account",
  chk_no_self_follow: "You can't follow yourself",
  list_items_position_check: "A list can hold up to 2,000 titles",
  lists_description_check: "A list description can be up to 2,000 characters",
  lists_title_check: "Give the list a name of up to 120 characters",
  reviews_content_check: "A review can be up to 8,000 characters",
  reviews_not_empty: "Add a rating or write a review",
  reviews_rating_range: "Ratings go from half a star to five stars",
  uq_account_emails_email: "That email is already linked to another account",
  uq_account_follows: "You already follow this account",
  uq_lists_account_slug: "You already have a list with that name",
};

const CODES: Readonly<Record<string, string>> = {
  "42501": "You don't have permission to do that",
  "23503": "That's no longer available",
  "57014": "That took too long. Please try again",
  "28000": "Sign in to continue",
};

export function dbErrorMessage(error: unknown): string | null {
  const db = pgError(error);
  if (!db) return null;
  return (
    RAISED[db.message] ??
    (db.constraint ? CONSTRAINTS[db.constraint] : undefined) ??
    (db.code ? CODES[db.code] : undefined) ??
    null
  );
}

export function toServerMessage(
  error: unknown,
  { fallback }: { fallback?: string } = {},
): string {
  return dbErrorMessage(error) ?? toUserMessage(error, { fallback });
}

type Camel<S extends string> = S extends `${infer Head}_${infer Tail}`
  ? `${Head}${Capitalize<Camel<Tail>>}`
  : S;

type Snake<S extends string> = S extends `${infer Head}${infer Tail}`
  ? `${Head extends Lowercase<Head> ? Head : `_${Lowercase<Head>}`}${Snake<Tail>}`
  : S;

type Columns<T extends Table> = T["_"]["columns"];

type SnakeKey<T extends Table> = Snake<keyof Columns<T> & string>;

export type SnakeRow<T extends Table> = {
  [K in keyof T["$inferSelect"] & string as Snake<K>]: T["$inferSelect"][K];
};

function camel(value: string): string {
  return value.replace(/_([a-z0-9])/g, (_, char: string) => char.toUpperCase());
}

export function pick<T extends Table, K extends SnakeKey<T>>(
  table: T,
  keys: readonly K[],
): { [P in K]: Columns<T>[Camel<P> & keyof Columns<T>] } {
  const columns = getTableColumns(table) as Record<string, unknown>;
  return Object.fromEntries(
    keys.map((key) => {
      const column = columns[camel(key)];
      if (!column) throw new Error(`Unknown column ${key}`);
      return [key, column];
    }),
  ) as { [P in K]: Columns<T>[Camel<P> & keyof Columns<T>] };
}

export function pickAll<T extends Table>(
  table: T,
): { [P in SnakeKey<T>]: Columns<T>[Camel<P> & keyof Columns<T>] } {
  const columns = getTableColumns(table) as Record<string, { name: string }>;
  return Object.fromEntries(
    Object.values(columns).map((column) => [column.name, column]),
  ) as { [P in SnakeKey<T>]: Columns<T>[Camel<P> & keyof Columns<T>] };
}
