// COPY-based bulk writer. Rows are plain objects keyed by column name; each
// table buffers encoded text and ships it with COPY ... FROM STDIN, several
// flushes in flight at once.
import { Readable } from "node:stream";
import { pipeline } from "node:stream/promises";
import copyStreams from "pg-copy-streams";
import { createValidator, loadSchema } from "../seed/lib/schema.mjs";

const { from: copyFrom } = copyStreams;

export const COLUMNS = {
  account_activity: [
    "id",
    "account_id",
    "type",
    "tmdb_id",
    "list_id",
    "review_id",
    "target_account_id",
    "payload",
    "dedupe_key",
    "created_at",
  ],
  account_diary: [
    "id",
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "watched_on",
    "watched_at",
    "is_rewatch",
    "created_at",
    "updated_at",
  ],
  account_emails: [
    "id",
    "account_id",
    "email",
    "is_primary",
    "verified_at",
    "created_at",
  ],
  account_favorites: ["account_id", "tmdb_id", "position", "created_at"],
  account_follows: [
    "id",
    "follower_id",
    "following_id",
    "status",
    "responded_at",
    "created_at",
    "updated_at",
  ],
  account_likes: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "payload",
    "created_at",
    "updated_at",
  ],
  account_series: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "first_air_date",
    "payload",
    "cursor_season",
    "cursor_episode",
    "watched_count",
    "aired_total",
    "rewatch_count",
    "started_at",
    "last_watched_at",
    "completed_at",
    "created_at",
    "updated_at",
  ],
  account_series_diary: [
    "id",
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "first_air_date",
    "season_number",
    "episode_number",
    "watched_on",
    "watched_at",
    "is_rewatch",
    "created_at",
  ],
  account_series_likes: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "first_air_date",
    "payload",
    "created_at",
    "updated_at",
  ],
  account_series_ratings: [
    "account_id",
    "tmdb_id",
    "season_number",
    "episode_number",
    "rating",
    "created_at",
    "updated_at",
  ],
  account_series_reviews: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "first_air_date",
    "content",
    "rating",
    "is_spoiler",
    "created_at",
    "updated_at",
  ],
  account_series_watchlist: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "first_air_date",
    "payload",
    "created_at",
    "updated_at",
  ],
  account_stats: [
    "account_id",
    "followers_count",
    "following_count",
    "watched_count",
    "watchlist_count",
    "likes_count",
    "lists_count",
    "reviews_count",
    "diary_count",
    "updated_at",
  ],
  account_watched: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "payload",
    "first_watched_at",
    "last_watched_at",
    "created_at",
    "updated_at",
  ],
  account_watchlist: [
    "account_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "payload",
    "created_at",
    "updated_at",
  ],
  accounts: [
    "id",
    "username",
    "display_name",
    "avatar_url",
    "background_url",
    "bio",
    "is_private",
    "is_active",
    "created_at",
    "updated_at",
  ],
  auth_users: [
    "id",
    "name",
    "email",
    "email_verified",
    "image",
    "is_seed",
    "created_at",
    "updated_at",
  ],
  film_catalog: [
    "tmdb_id",
    "title",
    "original_title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "status",
    "original_language",
    "origin_countries",
    "genre_ids",
    "runtime_minutes",
    "vote_average",
    "vote_count",
    "popularity",
    "quality_score",
    "quality_flags",
    "eligible",
    "fetched_at",
    "updated_at",
  ],
  film_stats: [
    "tmdb_id",
    "watched_count",
    "liked_count",
    "listed_count",
    "watchlist_count",
    "reviews_count",
    "ratings",
    "updated_at",
  ],
  list_items: [
    "list_id",
    "tmdb_id",
    "title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "payload",
    "position",
    "created_at",
    "updated_at",
  ],
  list_likes: ["list_id", "account_id", "created_at"],
  lists: [
    "id",
    "account_id",
    "slug",
    "title",
    "description",
    "poster_path",
    "backdrop_path",
    "is_ranked",
    "is_private",
    "items_count",
    "likes_count",
    "reviews_count",
    "created_at",
    "updated_at",
    "kind",
  ],
  notifications: [
    "id",
    "user_id",
    "actor_id",
    "type",
    "payload",
    "list_id",
    "review_id",
    "dedupe_key",
    "read",
    "read_at",
    "created_at",
  ],
  review_likes: ["review_id", "account_id", "created_at"],
  reviews: [
    "id",
    "account_id",
    "tmdb_id",
    "list_id",
    "title",
    "poster_path",
    "backdrop_path",
    "release_date",
    "content",
    "rating",
    "is_spoiler",
    "likes_count",
    "created_at",
    "updated_at",
  ],
};

const SPECIAL = /[\\\t\n\r]/;
const escapeText = (text) =>
  SPECIAL.test(text)
    ? text
        .replace(/\\/g, "\\\\")
        .replace(/\t/g, "\\t")
        .replace(/\n/g, "\\n")
        .replace(/\r/g, "\\r")
    : text;

function cell(value) {
  if (value === null || value === undefined) return "\\N";
  switch (typeof value) {
    case "string":
      return escapeText(value);
    case "number":
      return String(value);
    case "boolean":
      return value ? "t" : "f";
    default:
      if (value instanceof Date) return value.toISOString();
      if (Array.isArray(value)) {
        return `{${value.map((item) => (typeof item === "string" ? `"${item.replace(/(["\\])/g, "\\$1")}"` : item)).join(",")}}`.replace(
          /\\/g,
          "\\\\",
        );
      }
      return escapeText(JSON.stringify(value));
  }
}

export function createSink(
  pool,
  { concurrency = 4, flushBytes = 8 * 1024 * 1024 } = {},
) {
  const writers = new Map();
  const inflight = new Set();
  const written = {};
  const bytes = {};
  const validator = createValidator(loadSchema());
  let failure = null;

  function writerFor(table) {
    let writer = writers.get(table);
    if (!writer) {
      const columns = COLUMNS[table];
      if (!columns) throw new Error(`Unknown table ${table}`);
      writer = {
        columns,
        parts: [],
        bytes: 0,
        rows: 0,
        statement: `copy public.${table} (${columns.map((c) => `"${c}"`).join(", ")}) from stdin`,
      };
      writers.set(table, writer);
    }
    return writer;
  }

  async function ship(table, writer) {
    if (writer.rows === 0) return;
    const text = writer.parts.join("");
    const rows = writer.rows;
    writer.parts = [];
    writer.bytes = 0;
    writer.rows = 0;
    bytes[table] = (bytes[table] ?? 0) + text.length;
    if (!pool) {
      written[table] = (written[table] ?? 0) + rows;
      return;
    }
    // A COPY is one atomic statement: if the connection drops mid-way nothing
    // is kept, so retrying on a fresh connection cannot duplicate rows.
    for (let attempt = 1; ; attempt += 1) {
      const client = await pool.connect();
      let broken = false;
      try {
        await pipeline(
          Readable.from([text]),
          client.query(copyFrom(writer.statement)),
        );
        break;
      } catch (error) {
        broken = true;
        if (
          attempt >= 6 ||
          !/ECONNRESET|terminat|timeout|EPIPE|Connection/i.test(error.message)
        ) {
          throw new Error(`${table}: ${error.message}`, { cause: error });
        }
        await new Promise((done) => setTimeout(done, 2000 * attempt));
      } finally {
        client.release(broken ? true : undefined);
      }
    }
    written[table] = (written[table] ?? 0) + rows;
  }

  async function flush(table, writer) {
    const job = ship(table, writer).catch((error) => {
      failure ??= error;
    });
    inflight.add(job);
    job.finally(() => inflight.delete(job));
    while (inflight.size >= concurrency) await Promise.race(inflight);
    if (failure) throw failure;
  }

  return {
    bytes,
    written,
    problems: () => validator.problems(),
    /** Adds a row; resolves once there is room for more. */
    async push(table, row) {
      if (failure) throw failure;
      const writer = writerFor(table);
      if (writer.rows < 40 && writer.checked !== true)
        validator.check(table, [row], 400);
      let line = "";
      const { columns } = writer;
      for (let i = 0; i < columns.length; i += 1) {
        line += (i ? "\t" : "") + cell(row[columns[i]]);
      }
      line += "\n";
      writer.parts.push(line);
      writer.bytes += line.length;
      writer.rows += 1;
      if (writer.bytes >= flushBytes) await flush(table, writer);
    },
    async pushAll(table, rows) {
      for (const row of rows) await this.push(table, row);
    },
    async drain() {
      for (const [table, writer] of writers) await flush(table, writer);
      await Promise.all(inflight);
      if (failure) throw failure;
    },
    pendingRows: () =>
      [...writers.values()].reduce((sum, w) => sum + w.rows, 0),
  };
}

/**
 * Loads rows into a table that may already hold other data: COPY into a temp
 * table, then insert with the given ON CONFLICT clause.
 */
export async function stageInsert(
  pool,
  table,
  rows,
  conflict,
  { chunk = 20_000 } = {},
) {
  const columns = COLUMNS[table];
  const client = await pool.connect();
  try {
    await client.query(
      `create temp table _stage (like public.${table} including defaults) on commit drop`.replace(
        " on commit drop",
        "",
      ),
    );
    for (let i = 0; i < rows.length; i += chunk) {
      let text = "";
      for (const row of rows.slice(i, i + chunk)) {
        text += `${columns.map((column) => cell(row[column])).join("\t")}\n`;
      }
      await pipeline(
        Readable.from([text]),
        client.query(
          copyFrom(
            `copy _stage (${columns.map((c) => `"${c}"`).join(", ")}) from stdin`,
          ),
        ),
      );
    }
    const list = columns.map((c) => `"${c}"`).join(", ");
    await client.query(
      `insert into public.${table} (${list}) select ${list} from _stage ${conflict}`,
    );
    await client.query("drop table _stage");
  } finally {
    client.release();
  }
}
