// Connection handling for the simulation. It writes with triggers and foreign
// keys switched off for its own sessions only (session_replication_role), so it
// computes every derived row itself: activity, counters, stats, notifications.
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import pg from "pg";
import { required } from "../seed/lib/env.mjs";

pg.types.setTypeParser(pg.types.builtins.INT8, Number);

const CACHE = resolve(import.meta.dirname, ".cache");
const RDS_BUNDLE = resolve(CACHE, "rds-global-bundle.pem");
const RDS_BUNDLE_URL =
  "https://truststore.pki.rds.amazonaws.com/global/global-bundle.pem";

export function targetUrl(flags) {
  const named = flags.target === "neon" ? "DATABASE_URL" : "RDS_URL";
  return required(flags.env ?? named);
}

async function rdsBundle() {
  if (existsSync(RDS_BUNDLE)) return readFileSync(RDS_BUNDLE, "utf8");
  const response = await fetch(RDS_BUNDLE_URL);
  if (!response.ok)
    throw new Error(`Could not fetch the RDS CA bundle (${response.status})`);
  const pem = await response.text();
  if (!pem.includes("BEGIN CERTIFICATE"))
    throw new Error("The RDS CA bundle is not a certificate file");
  mkdirSync(CACHE, { recursive: true });
  writeFileSync(RDS_BUNDLE, pem);
  return pem;
}

export async function connectionConfig(url) {
  const parsed = new URL(url);
  const config = {
    allowExitOnIdle: true,
    database: decodeURIComponent(parsed.pathname.slice(1)) || "postgres",
    host: parsed.hostname,
    password: decodeURIComponent(parsed.password),
    port: Number(parsed.port) || 5432,
    user: decodeURIComponent(parsed.username),
  };
  if (/\.rds\.amazonaws\.com$/.test(parsed.hostname)) {
    config.ssl = { ca: await rdsBundle() };
  } else if (!["localhost", "127.0.0.1", "::1"].includes(parsed.hostname)) {
    config.ssl = { rejectUnauthorized: true };
  }
  return { config, host: parsed.hostname, database: config.database };
}

/** A pool whose every connection ignores triggers and foreign keys. */
export async function openPool(url, { max = 6 } = {}) {
  const { config, host, database } = await connectionConfig(url);
  const pool = new pg.Pool({ ...config, idleTimeoutMillis: 30_000, max });
  pool.on("connect", (client) => {
    client.on("error", () => {}); // a dropped link must fail the running query, not crash the process
    client.query("set session_replication_role = replica").catch(() => {});
    client.query("set synchronous_commit = off").catch(() => {});
    client.query("set statement_timeout = 0").catch(() => {});
    client.query("set maintenance_work_mem = '256MB'").catch(() => {});
  });
  pool.on("error", () => {});
  return { database, host, pool };
}

export async function one(pool, text, values) {
  const { rows } = await pool.query(text, values);
  return rows[0] ? Object.values(rows[0])[0] : null;
}

export const databaseBytes = (pool) =>
  one(pool, "select pg_database_size(current_database())::bigint");

export async function walBytes(pool) {
  try {
    return await one(
      pool,
      "select coalesce(sum(size), 0)::bigint from pg_ls_waldir()",
    );
  } catch {
    return null;
  }
}

/** Fails loudly when the session cannot skip triggers: nothing below would be right. */
export async function assertBulkSession(pool) {
  const role = await one(pool, "show session_replication_role");
  if (role !== "replica") {
    throw new Error(
      `session_replication_role is "${role}": this account cannot switch triggers off, so a bulk load would be wrong.`,
    );
  }
}

export const gb = (bytes) => (Number(bytes) / 1024 ** 3).toFixed(2);
export const mb = (bytes) => Math.round(Number(bytes) / 1024 ** 2);
