// The simulation. Builds three years of a living community (accounts, a follow
// graph, films, series, reviews, lists, reactions, notifications, activity)
// and bulk-loads it with COPY. Usage:
//
//   node scripts/sim/run.mjs --users 10000 --dry          estimate only, no writes
//   node scripts/sim/run.mjs --users 10000 --yes --reset  write to RDS_URL
//
// Flags: --users, --volume (library size), --social (reaction volume),
//        --seed, --target rds|neon, --limit-gb, --cohort, --concurrency.
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { createRandom } from "../seed/lib/random.mjs";
import { catalogRow } from "../seed/lib/media.mjs";
import { COLUMNS, createSink, stageInsert } from "./copy.mjs";
import {
  databaseBytes,
  gb,
  mb,
  openPool,
  one,
  targetUrl,
  walBytes,
  assertBulkSession,
} from "./db.mjs";
import { createEngine } from "./person.mjs";
import { EMAIL_DOMAIN, buildFollows, drawFame, drawPeople } from "./people.mjs";
import { createClock } from "./time.mjs";
import { buildWorld } from "./world.mjs";

const argv = process.argv.slice(2);
const flag = (name) => argv.includes(`--${name}`);
const option = (name, fallback) => {
  const index = argv.indexOf(`--${name}`);
  return index >= 0 ? argv[index + 1] : fallback;
};
const number = (name, fallback) => Number(option(name, fallback));

const USERS = number("users", 10000);
const VOLUME = number("volume", 1);
const SOCIAL = number("social", 1);
const SEED = number("seed", 20261209);
const LIMIT_GB = number("limit-gb", 17);
const COHORT = number("cohort", 40);
const CONCURRENCY = number("concurrency", 4);
const DRY = flag("dry");

const startedAt = Date.now();
const log = (...parts) =>
  console.log(`[${((Date.now() - startedAt) / 1000).toFixed(0)}s]`, ...parts);
const iso = (time) => new Date(time).toISOString();

const MIGRATION = resolve(
  import.meta.dirname,
  "../db/migrations/0005_series_activity.sql",
);

async function preflight(pool) {
  const { rows } = await pool.query(
    "select table_name, column_name from information_schema.columns where table_schema = 'public'",
  );
  const have = new Map();
  for (const { column_name, table_name } of rows) {
    if (!have.has(table_name)) have.set(table_name, new Set());
    have.get(table_name).add(column_name);
  }
  const missing = [];
  for (const [table, columns] of Object.entries(COLUMNS)) {
    for (const column of columns) {
      if (!have.get(table)?.has(column)) missing.push(`${table}.${column}`);
    }
  }
  if (missing.length > 0) {
    throw new Error(
      `The database is behind the schema the simulation writes: missing ${missing.join(", ")}. Apply the migrations first.`,
    );
  }

  const constraint = await one(
    pool,
    "select pg_get_constraintdef(oid) from pg_constraint where conname = 'account_activity_type_check'",
  );
  if (!String(constraint).includes("SERIES_COMPLETED")) {
    log(
      "applying 0005_series_activity (series event types for the activity feed)",
    );
    for (const statement of readFileSync(MIGRATION, "utf8").split(
      "--> statement-breakpoint",
    )) {
      if (statement.replace(/--.*$/gm, "").trim()) await pool.query(statement);
    }
  }
}

const DATA_TABLES = [
  "account_activity",
  "account_diary",
  "account_favorites",
  "account_follows",
  "account_likes",
  "account_series",
  "account_series_diary",
  "account_series_likes",
  "account_series_ratings",
  "account_series_reviews",
  "account_series_watchlist",
  "account_watched",
  "account_watchlist",
  "list_items",
  "list_likes",
  "lists",
  "notifications",
  "review_likes",
  "reviews",
];

async function reset(pool) {
  // Only simulated accounts may go. If a real account has library rows, stop.
  const real = await pool.query(
    "select id from public.auth_users where not (is_seed and email like $1)",
    [`%@${EMAIL_DOMAIN}`],
  );
  const ids = real.rows.map((row) => row.id);
  if (ids.length > 0) {
    const owners = {
      account_activity: "account_id",
      account_diary: "account_id",
      account_favorites: "account_id",
      account_follows: "follower_id",
      account_likes: "account_id",
      account_series: "account_id",
      account_watched: "account_id",
      account_watchlist: "account_id",
      lists: "account_id",
      notifications: "user_id",
      reviews: "account_id",
    };
    for (const [table, column] of Object.entries(owners)) {
      const count = await one(
        pool,
        `select count(*) from public.${table} where ${column} = any($1::uuid[])`,
        [ids],
      );
      if (count > 0) {
        throw new Error(
          `Refusing to reset: a non-simulated account owns ${count} rows in ${table}.`,
        );
      }
    }
  }
  log("reset: truncating simulated data");
  await pool.query(
    `truncate ${DATA_TABLES.map((t) => `public.${t}`).join(", ")}`,
  );
  await pool.query(
    "delete from public.account_stats where account_id in (select id from public.auth_users where is_seed and email like $1)",
    [`%@${EMAIL_DOMAIN}`],
  );
  await pool.query("delete from public.account_emails where email like $1", [
    `%@${EMAIL_DOMAIN}`,
  ]);
  await pool.query(
    "delete from public.accounts where id in (select id from public.auth_users where is_seed and email like $1)",
    [`%@${EMAIL_DOMAIN}`],
  );
  await pool.query(
    "delete from public.auth_users where is_seed and email like $1",
    [`%@${EMAIL_DOMAIN}`],
  );
  await pool.query("truncate public.film_stats");
}

async function main() {
  const random = createRandom(SEED);
  const clock = createClock({ days: 1095, tau: 520 });
  log(
    `simulating ${USERS.toLocaleString()} accounts over ${clock.days} days (volume ${VOLUME}, social ${SOCIAL})`,
  );

  const world = await buildWorld({ clock });
  log(
    `content pool: ${world.movies.length.toLocaleString()} films, ${world.series.length.toLocaleString()} series`,
  );

  const people = drawPeople({ clock, count: USERS, random, world });
  drawFame(random, people);
  const follows = buildFollows({ clock, people, random });
  log(
    `accounts ${people.length.toLocaleString()}, follow edges ${follows.rows.length.toLocaleString()}`,
  );

  let pool = null;
  let db = null;
  if (!DRY) {
    if (!flag("yes"))
      throw new Error(
        "This writes to the database. Pass --yes (and --reset to replace an earlier simulation).",
      );
    db = await openPool(targetUrl({ target: option("target", "rds") }), {
      max: CONCURRENCY + 2,
    });
    pool = db.pool;
    await assertBulkSession(pool);
    log(
      `target ${db.host}/${db.database}, now ${gb(await databaseBytes(pool))} GB`,
    );
    await preflight(pool);
    if (flag("reset")) await reset(pool);
    else if (
      (await one(
        pool,
        "select count(*) from public.auth_users where is_seed",
      )) > 0
    ) {
      throw new Error(
        "Simulated accounts already exist. Pass --reset to replace them.",
      );
    }
  }

  const sink = createSink(pool, { concurrency: CONCURRENCY });

  for (const person of people) {
    await sink.push("auth_users", {
      created_at: iso(person.joinedAt),
      email: person.email,
      email_verified: true,
      id: person.id,
      image: null,
      is_seed: true,
      name: person.displayName,
      updated_at: iso(person.joinedAt),
    });
    await sink.push("accounts", {
      avatar_url: person.profile.avatar_url,
      background_url: person.profile.background_url,
      bio: person.profile.bio,
      created_at: iso(person.joinedAt),
      display_name: person.displayName,
      id: person.id,
      is_active: true,
      is_private: person.isPrivate,
      updated_at: iso(person.joinedAt),
      username: person.username,
    });
    await sink.push("account_emails", {
      account_id: person.id,
      created_at: iso(person.joinedAt),
      email: person.email,
      id: person.id,
      is_primary: true,
      verified_at: iso(person.joinedAt),
    });
  }
  for (const row of follows.rows) await sink.push("account_follows", row);
  await sink.drain();
  log("accounts and follows written");

  const engine = createEngine({
    clock,
    follows,
    people,
    random,
    social: SOCIAL,
    volume: VOLUME,
    world,
  });
  const cohorts = Math.ceil(people.length / COHORT);
  for (let c = 0; c < cohorts; c += 1) {
    for (const person of people.slice(c * COHORT, (c + 1) * COHORT)) {
      const rows = engine.generate(person);
      for (const [table, list] of Object.entries(rows)) {
        for (const row of list) await sink.push(table, row);
      }
    }
    if (c === 0) {
      const problems = sink.problems();
      if (problems.length > 0) {
        throw new Error(
          `The generated rows do not match the schema:\n${problems.map(([key, why]) => `  ${key}: ${why}`).join("\n")}`,
        );
      }
    }
    if ((c + 1) % 5 === 0 || c + 1 === cohorts) {
      const seconds = (Date.now() - startedAt) / 1000;
      const done = (c + 1) / cohorts;
      let line = `cohort ${c + 1}/${cohorts} · ${Object.values(sink.written)
        .reduce((a, b) => a + b, 0)
        .toLocaleString()} rows`;
      line += ` · eta ${Math.round((seconds / done - seconds) / 60)} min`;
      if (pool && (c + 1) % 25 === 0) {
        const size = await databaseBytes(pool);
        const wal = await walBytes(pool);
        line += ` · db ${gb(size)} GB${wal === null ? "" : ` (wal ${mb(wal)} MB)`}`;
        if (size > LIMIT_GB * 1024 ** 3) {
          await sink.drain();
          throw new Error(
            `Database passed ${LIMIT_GB} GB: stopped at cohort ${c + 1}/${cohorts}. Re-run with fewer --users.`,
          );
        }
      }
      log(line);
    }
  }
  await sink.drain();

  // Catalog and counters
  const catalog = world.movies.map((film) => ({
    ...catalogRow(film),
    fetched_at: iso(clock.now),
    updated_at: iso(clock.now),
  }));
  const stats = [...engine.filmStats].map(([id, row]) => ({
    liked_count: row[1],
    listed_count: row[2],
    ratings: [...row.slice(5, 15)],
    reviews_count: row[4],
    tmdb_id: id,
    updated_at: iso(clock.now),
    watched_count: row[0],
    watchlist_count: row[3],
  }));
  if (pool) {
    await stageInsert(
      pool,
      "film_catalog",
      catalog,
      "on conflict (tmdb_id) do nothing",
    );
    await stageInsert(
      pool,
      "film_stats",
      stats,
      "on conflict (tmdb_id) do update set watched_count = excluded.watched_count, liked_count = excluded.liked_count, listed_count = excluded.listed_count, watchlist_count = excluded.watchlist_count, reviews_count = excluded.reviews_count, ratings = excluded.ratings, updated_at = excluded.updated_at",
    );
    log(
      `film_catalog ${catalog.length.toLocaleString()}, film_stats ${stats.length.toLocaleString()}`,
    );
    if (!flag("no-analyze")) {
      log("analyze");
      await pool.query("analyze");
    }
    log(`done · database ${gb(await databaseBytes(pool))} GB`);
    await pool.end();
  } else {
    const total = Object.values(sink.bytes).reduce((a, b) => a + b, 0);
    console.log(
      "\nrows and text bytes per table (heap and index overhead come on top):",
    );
    const table = Object.entries(sink.written).sort(
      (a, b) => sink.bytes[b[0]] - sink.bytes[a[0]],
    );
    for (const [name, rows] of table) {
      console.log(
        `  ${name.padEnd(26)} ${String(rows.toLocaleString()).padStart(12)} rows  ${String(mb(sink.bytes[name])).padStart(7)} MB`,
      );
    }
    console.log(
      `\ntext total ${gb(total)} GB for ${USERS.toLocaleString()} accounts = ${(total / USERS / 1024).toFixed(0)} KB per account`,
    );
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
