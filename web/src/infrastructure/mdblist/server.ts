import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import { report } from "@omerdlw/base-framework/utils";
import { eq, sql } from "drizzle-orm";
import { admin } from "@/infrastructure/db/client";
import { movieRatings } from "@/infrastructure/db/schema";
import { getMdblistKey } from "@/infrastructure/env";
import {
  mdblistResponseSchema,
  nextRefresh,
  type OutsideRating,
  readOutsideRatings,
} from "./ratings";

const MDBLIST_URL = "https://api.mdblist.com/tmdb/movie/";
const MDBLIST_TIMEOUT_MS = 4_000;
const DAILY_BUDGET = 900;
const LEASE = "1 hour";
const CACHE_SECONDS = 60 * 60 * 24 * 10;

class Unsettled extends Error {}

interface Stored {
  ratings: unknown;
  refreshAt: string | null;
}

async function readStored(tmdbId: number): Promise<Stored | null> {
  const [row] = await admin()
    .db.select({
      ratings: movieRatings.ratings,
      refreshAt: movieRatings.refreshAt,
    })
    .from(movieRatings)
    .where(eq(movieRatings.tmdbId, tmdbId))
    .limit(1);
  return row ?? null;
}

const isDue = (stored: Stored | null, now: Date): boolean =>
  stored === null ||
  (stored.refreshAt !== null && Date.parse(stored.refreshAt) <= now.getTime());

async function claim(tmdbId: number): Promise<boolean> {
  const result = await admin().db.execute(sql`
    with today as (
      select count(*) as spent,
             coalesce(bool_or(last_status in (401, 403, 429)), false) as refused
        from public.movie_ratings
       where attempted_at >= date_trunc('day', now(), 'UTC')
    )
    insert into public.movie_ratings as r (tmdb_id, attempted_at, refresh_at)
    select ${tmdbId}, now(), now() + ${LEASE}::interval
      from today
     where spent < ${DAILY_BUDGET} and not refused
    on conflict (tmdb_id) do update
       set attempted_at = excluded.attempted_at,
           refresh_at = excluded.refresh_at,
           last_status = null
     where r.refresh_at is not null and r.refresh_at <= now()
    returning r.tmdb_id`);
  return result.rows.length > 0;
}

async function settle(
  tmdbId: number,
  ratings: unknown[],
  refreshAt: Date | null,
): Promise<void> {
  await admin()
    .db.update(movieRatings)
    .set({
      fetchedAt: sql`now()`,
      lastStatus: 200,
      ratings,
      refreshAt: refreshAt?.toISOString() ?? null,
    })
    .where(eq(movieRatings.tmdbId, tmdbId));
}

async function fail(tmdbId: number, status: number): Promise<void> {
  const untilTomorrow = status === 429 || status === 401 || status === 403;
  await admin()
    .db.update(movieRatings)
    .set({
      lastStatus: status,
      ...(untilTomorrow
        ? {
            refreshAt: sql`date_trunc('day', now(), 'UTC') + interval '1 day'`,
          }
        : {}),
    })
    .where(eq(movieRatings.tmdbId, tmdbId));
}

async function fetchFromMdblist(
  key: string,
  tmdbId: number,
): Promise<{ ratings: unknown[] } | { status: number }> {
  try {
    const url = new URL(`${MDBLIST_URL}${tmdbId}`);
    url.searchParams.set("apikey", key);
    const response = await fetch(url, {
      cache: "no-store",
      signal: AbortSignal.timeout(MDBLIST_TIMEOUT_MS),
    });
    if (response.status === 404) return { ratings: [] };
    if (!response.ok) return { status: response.status };
    const parsed = mdblistResponseSchema.safeParse(await response.json());
    if (!parsed.success) return { status: 422 };
    return { ratings: parsed.data.ratings ?? [] };
  } catch (error) {
    report("MDBList ratings", error);
    return { status: 0 };
  }
}

async function resolve(
  tmdbId: number,
  releaseDate: string | null,
): Promise<unknown> {
  const now = new Date();
  const stored = await readStored(tmdbId);
  const known = stored?.ratings ?? null;

  const key = getMdblistKey();
  if (!key || !isDue(stored, now) || !(await claim(tmdbId))) {
    if (known === null) throw new Unsettled(String(tmdbId));
    return known;
  }

  const answer = await fetchFromMdblist(key, tmdbId);
  if ("status" in answer) {
    await fail(tmdbId, answer.status);
    if (answer.status !== 0)
      report("MDBList ratings", new Error(`HTTP ${answer.status}`));
    if (known === null) throw new Unsettled(String(tmdbId));
    return known;
  }

  const fresh = readOutsideRatings(answer.ratings);
  await settle(tmdbId, answer.ratings, nextRefresh(fresh, releaseDate, now));
  return answer.ratings;
}

const cached = unstable_cache(resolve, ["mdblist-raw-v1"], {
  revalidate: CACHE_SECONDS,
});

async function outsideRatings(
  tmdbId: number,
  releaseDate: string | null,
): Promise<OutsideRating[]> {
  if (!Number.isInteger(tmdbId) || tmdbId <= 0) return [];
  try {
    return readOutsideRatings(await cached(tmdbId, releaseDate));
  } catch (error) {
    if (!(error instanceof Unsettled)) report("MDBList ratings", error);
    return [];
  }
}

export const getOutsideRatings = cache(outsideRatings);
