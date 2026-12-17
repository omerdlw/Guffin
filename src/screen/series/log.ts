import "server-only";
import { and, eq, max } from "drizzle-orm";
import { z } from "zod";
import { type Session } from "@/server/db/client";
import {
  accountSeries,
  accountSeriesDiary,
  accountSeriesLikes,
  accountSeriesRatings,
  accountSeriesReviews,
  accountSeriesWatchlist,
} from "@/server/db/schema";
import { seriesSnapshot } from "@/server/tmdb/series-log";
import { getReviewValidationError } from "@/social/reviews/model";
import {
  type Aired,
  type Cursor,
  cursorBefore,
  cursorFor,
  isWatched,
  reconcile,
  watchedCount,
} from "./progress";
import {
  EMPTY_SERIES_LOG,
  episodeKey,
  PROGRESS_SCOPE,
  type ProgressRequest,
  type RatingScope,
  type SeriesLog,
} from "./log-model";

export type Snapshot = ReturnType<typeof seriesSnapshot>;

export const SERIES_DIARY_ERRORS: Record<string, string> = {
  DIARY_DATE_IN_FUTURE: "You can't log a series in the future",
};

export const SERIES_LOG = z
  .object({
    liked: z.boolean().default(false),
    review: z.object({
      content: z.string().trim().default(""),
      isSpoiler: z.boolean().default(false),
      rating: z.number().nullable().default(null),
    }),
    // "watched through here"; null leaves progress alone
    progress: PROGRESS_SCOPE.nullable().default(null),
    watchedOn: z.iso.date().nullable().default(null),
  })
  .superRefine(({ review: { content, rating } }, context) => {
    if (!content && rating === null) return;
    const problem = getReviewValidationError({ content, rating });
    if (problem) context.addIssue({ code: "custom", message: problem });
  });

const own = <T extends { accountId: unknown; tmdbId: unknown }>(
  table: T,
  accountId: string,
  tmdbId: number,
) =>
  and(
    eq(table.accountId as never, accountId),
    eq(table.tmdbId as never, tmdbId),
  );

const cursorOf = (row: {
  cursorEpisode: number | null;
  cursorSeason: number | null;
}): Cursor =>
  row.cursorSeason === null || row.cursorEpisode === null
    ? null
    : { episode: row.cursorEpisode, season: row.cursorSeason };

export async function readSeriesLog(
  session: Session,
  accountId: string,
  tmdbId: number,
  aired: readonly Aired[] | null,
): Promise<SeriesLog> {
  const db = session.db;
  const [[row], ratings, [review], [like], [shelf], [diary]] =
    await Promise.all([
      db
        .select()
        .from(accountSeries)
        .where(own(accountSeries, accountId, tmdbId))
        .limit(1),
      db
        .select()
        .from(accountSeriesRatings)
        .where(own(accountSeriesRatings, accountId, tmdbId)),
      db
        .select()
        .from(accountSeriesReviews)
        .where(own(accountSeriesReviews, accountId, tmdbId))
        .limit(1),
      db
        .select({ id: accountSeriesLikes.tmdbId })
        .from(accountSeriesLikes)
        .where(own(accountSeriesLikes, accountId, tmdbId))
        .limit(1),
      db
        .select({ id: accountSeriesWatchlist.tmdbId })
        .from(accountSeriesWatchlist)
        .where(own(accountSeriesWatchlist, accountId, tmdbId))
        .limit(1),
      db
        .select({ last: max(accountSeriesDiary.watchedOn) })
        .from(accountSeriesDiary)
        .where(own(accountSeriesDiary, accountId, tmdbId)),
    ]);

  const log: SeriesLog = {
    ...EMPTY_SERIES_LOG,
    liked: Boolean(like),
    ratings: { episode: {}, season: {} },
    review: review
      ? {
          content: review.content,
          isSpoiler: review.isSpoiler,
          rating: review.rating === null ? null : Number(review.rating),
        }
      : null,
    watchlist: Boolean(shelf),
  };
  for (const entry of ratings) {
    if (entry.episodeNumber === null) {
      log.ratings.season[entry.seasonNumber] = Number(entry.rating);
    } else {
      log.ratings.episode[episodeKey(entry.seasonNumber, entry.episodeNumber)] =
        Number(entry.rating);
    }
  }
  if (!row) return log;

  const cursor = cursorOf(row);
  let {
    airedTotal,
    completedAt,
    watchedCount: count,
  } = {
    airedTotal: row.airedTotal,
    completedAt: row.completedAt,
    watchedCount: row.watchedCount,
  };
  if (aired) {
    const next = reconcile(
      cursor,
      row.completedAt,
      aired,
      new Date().toISOString(),
    );
    const changed =
      next.airedTotal !== row.airedTotal ||
      next.watchedCount !== row.watchedCount ||
      Boolean(next.completedAt) !== Boolean(row.completedAt);
    ({ airedTotal, completedAt, watchedCount: count } = next);
    if (changed) {
      await db
        .update(accountSeries)
        .set({ airedTotal, completedAt, watchedCount: count })
        .where(own(accountSeries, accountId, tmdbId));
    }
  }
  return {
    ...log,
    airedTotal,
    completed: completedAt !== null,
    cursor,
    lastWatchedOn: diary?.last ?? null,
    rewatchCount: row.rewatchCount,
    watchedCount: count,
  };
}

/** The cursor a request asks for, or null when it changes nothing. */
export function targetCursor(
  aired: readonly Aired[],
  current: Cursor,
  request: ProgressRequest,
): { cursor: Cursor; direction: "back" | "forward" } | null {
  if (request.kind === "unmark") {
    if (!isWatched(current, request.season, request.episode)) return null;
    return {
      cursor: cursorBefore(aired, request.season, request.episode),
      direction: "back",
    };
  }
  const cursor = cursorFor(aired, request);
  if (!cursor || isWatched(current, cursor.season, cursor.episode)) return null;
  return { cursor, direction: "forward" };
}

/** Where a rating moves the cursor: only ever forward. */
export function ratingCursor(
  aired: readonly Aired[],
  current: Cursor,
  scope: RatingScope,
): Cursor {
  return targetCursor(aired, current, scope)?.cursor ?? current;
}

export async function writeCursor(
  session: Session,
  accountId: string,
  tmdbId: number,
  snapshot: Snapshot,
  aired: readonly Aired[],
  cursor: Cursor,
  current: SeriesLog,
  options: { restart?: boolean } = {},
): Promise<void> {
  const db = session.db;
  const now = new Date().toISOString();
  const rewatchCount = current.rewatchCount + (options.restart ? 1 : 0);

  if (cursor === null && rewatchCount === 0) {
    await db.delete(accountSeries).where(own(accountSeries, accountId, tmdbId));
    await db
      .delete(accountSeriesLikes)
      .where(own(accountSeriesLikes, accountId, tmdbId));
    return;
  }

  const state = reconcile(cursor, null, aired, now);
  const { payload, ...fields } = snapshot;
  const values = {
    ...fields,
    airedTotal: state.airedTotal,
    completedAt: state.completedAt,
    cursorEpisode: cursor?.episode ?? null,
    cursorSeason: cursor?.season ?? null,
    lastWatchedAt: cursor ? now : null,
    payload,
    rewatchCount,
    startedAt: cursor ? (current.watchedCount > 0 ? undefined : now) : null,
    watchedCount: watchedCount(aired, cursor),
  };
  await db
    .insert(accountSeries)
    .values({
      accountId,
      tmdbId,
      ...values,
      startedAt: values.startedAt ?? now,
    })
    .onConflictDoUpdate({
      set: Object.fromEntries(
        Object.entries(values).filter(([, value]) => value !== undefined),
      ),
      target: [accountSeries.accountId, accountSeries.tmdbId],
    });

  if (cursor) {
    await db
      .delete(accountSeriesWatchlist)
      .where(own(accountSeriesWatchlist, accountId, tmdbId));
  }
}
