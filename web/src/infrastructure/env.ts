import { trimToNull } from "@omerdlw/base-framework/utils";
import type { TmdbConfig } from "@/infrastructure/tmdb/transport";

export function requireDatabaseUrl(): string {
  const url = trimToNull(process.env.DATABASE_URL);
  if (!url) {
    throw new Error("DATABASE_URL is not set in .env");
  }
  return url;
}

interface UpstashRedisConfig {
  token: string;
  url: string;
}

export function getUpstashRedisConfig(): UpstashRedisConfig | null {
  const url = trimToNull(process.env.UPSTASH_REDIS_REST_URL);
  const token = trimToNull(process.env.UPSTASH_REDIS_REST_TOKEN);

  if (!url || !token) return null;
  return { token, url };
}

export function getTmdbConfig(): TmdbConfig | null {
  const accessToken = trimToNull(process.env.TMDB_READ_ACCESS_TOKEN);
  if (!accessToken) return null;
  const baseUrl = trimToNull(process.env.TMDB_API_BASE_URL);
  return baseUrl ? { accessToken, baseUrl } : { accessToken };
}

export function getMdblistKey(): string | null {
  if (process.env.NEXT_PHASE === "phase-production-build") return null;
  const live =
    process.env.NODE_ENV === "production" ||
    (process.env.NODE_ENV === "development" && process.env.MDBLIST_DEV === "1");
  if (!live) return null;
  return trimToNull(process.env.MDBLIST_API_KEY);
}

export function getSentryDsn(): string | null {
  return trimToNull(process.env.NEXT_PUBLIC_SENTRY_DSN);
}
