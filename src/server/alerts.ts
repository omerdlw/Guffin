import "server-only";
import { report } from "@omerdlw/base-framework/utils";
import { sql } from "drizzle-orm";
import { admin } from "@/server/db/client";
import { type Digest, sendEmail, weeklyDigestEmail } from "@/server/email";
import { getSeriesAiring } from "@/server/tmdb/client";
import { SITE } from "@/lib/site";

/** Series looked up on TMDB per run, which keeps each run's requests small. */
export const SERIES_PER_RUN = 40;
/** Weekly emails sent per run. Hourly runs stay under 100 emails a day. */
export const DIGESTS_PER_RUN = 4;
/** An episode older than this when first seen is old news, not an alert. */
export const EPISODE_FRESH_DAYS = 3;

const DAY_MS = 86_400_000;

type SeriesToCheck = {
  checked: boolean;
  last_episode: number | null;
  last_season: number | null;
  tmdb_id: number;
};

type DueDigest = {
  account_id: string;
  digest: Digest;
  email: string;
  name: string;
};

export function daysSince(day: string, now: Date): number {
  const then = Date.parse(`${day}T00:00:00Z`);
  const today = Date.parse(`${now.toISOString().slice(0, 10)}T00:00:00Z`);
  return Math.round((today - then) / DAY_MS);
}

/** The words of a new episode alert, or null when nothing new aired. */
export function episodeMessage(
  previous: { episode: number | null; season: number | null },
  last: { airDate: string | null; episode: number; season: number } | null,
  now: Date,
): string | null {
  if (!last || last.season < 1 || last.episode < 1 || !last.airDate) {
    return null;
  }
  if (previous.season === last.season && previous.episode === last.episode) {
    return null;
  }
  const age = daysSince(last.airDate, now);
  if (age < 0 || age > EPISODE_FRESH_DAYS) return null;
  return last.episode === 1
    ? `Season ${last.season} has started`
    : `Season ${last.season}, episode ${last.episode} is out`;
}

/** The ISO week a date falls in, as 2026-W51. */
export function isoWeek(now: Date): string {
  const day = new Date(
    Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()),
  );
  const weekday = day.getUTCDay() || 7;
  day.setUTCDate(day.getUTCDate() + 4 - weekday);
  const yearStart = Date.UTC(day.getUTCFullYear(), 0, 1);
  const week = Math.ceil(((day.getTime() - yearStart) / DAY_MS + 1) / 7);
  return `${day.getUTCFullYear()}-W${String(week).padStart(2, "0")}`;
}

export async function notifyReleases(): Promise<number> {
  const result = await admin().db.execute<{ notified: number }>(
    sql`select private.notify_releases() as notified`,
  );
  return Number(result.rows[0]?.notified ?? 0);
}

export async function notifyEpisodes(now = new Date()): Promise<{
  checked: number;
  notified: number;
}> {
  const { db } = admin();
  const due = await db.execute<SeriesToCheck>(
    sql`select * from private.series_to_check(${SERIES_PER_RUN})`,
  );
  let notified = 0;
  for (const row of due.rows) {
    const airing = await getSeriesAiring(row.tmdb_id);
    const previous = { episode: row.last_episode, season: row.last_season };
    const last = airing.success ? airing.data.last : null;
    const message =
      airing.success && row.checked ? episodeMessage(previous, last, now) : null;
    const season = airing.success ? (last?.season ?? null) : row.last_season;
    const episode = airing.success
      ? (last?.episode ?? null)
      : row.last_episode;
    const airDate = airing.success ? (last?.airDate ?? null) : null;
    const result = await db.execute<{ notified: number }>(
      sql`select private.record_airing(
        ${row.tmdb_id}::integer,
        ${season}::integer,
        ${episode}::integer,
        ${airDate}::date,
        ${airing.success ? airing.data.title : null}::text,
        ${airing.success ? airing.data.posterPath : null}::text,
        ${message}::text
      ) as notified`,
    );
    notified += Number(result.rows[0]?.notified ?? 0);
  }
  return { checked: due.rows.length, notified };
}

export async function sendWeeklyDigests(now = new Date()): Promise<{
  sent: number;
  skipped: number;
}> {
  const { db } = admin();
  const due = await db.execute<DueDigest>(
    sql`select * from private.weekly_digests(${DIGESTS_PER_RUN})`,
  );
  const week = isoWeek(now);
  let sent = 0;
  let skipped = 0;
  for (const row of due.rows) {
    const message = weeklyDigestEmail(
      row.email,
      row.name,
      SITE.url,
      week,
      row.digest,
    );
    if (message) {
      try {
        await sendEmail(message);
        sent += 1;
      } catch (error) {
        report("Weekly email", error);
        continue;
      }
    } else {
      skipped += 1;
    }
    await db.execute(
      sql`insert into public.account_settings (account_id, digest_sent_at)
          values (${row.account_id}::uuid, now())
          on conflict (account_id) do update set digest_sent_at = excluded.digest_sent_at`,
    );
  }
  return { sent, skipped };
}
