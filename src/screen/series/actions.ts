"use server";
import "server-only";
import { and, eq, isNull } from "drizzle-orm";
import { z } from "zod";
import { readAction, TMDB_ID, writeAction } from "@/server/action";
import { pgError, type Session } from "@/server/db/client";
import {
  accountSeries,
  accountSeriesDiary,
  accountSeriesLikes,
  accountSeriesRatings,
  accountSeriesReviews,
  accountSeriesWatchlist,
} from "@/server/db/schema";
import { getSeriesDetails } from "@/server/tmdb/client";
import {
  type AiredSeason,
  getAiredEpisodes,
  getAiredSeasons,
  seriesSnapshot,
} from "@/server/tmdb/series-log";
import { type ActionResult, fail, ok } from "@/lib/result";
import { getReviewValidationError } from "@/social/reviews/model";
import { latestToday, LOG_WRITE } from "@/social/diary/library";
import {
  EMPTY_SERIES_LOG,
  markedLabel,
  PROGRESS_SCOPE,
  RATING_SCOPE,
  type SeriesLog,
} from "./log-model";
import {
  ratingCursor,
  readSeriesLog,
  SERIES_DIARY_ERRORS,
  SERIES_LOG,
  type Snapshot,
  targetCursor,
  writeCursor,
} from "./log";
import { type Aired, type Cursor, cursorFor } from "./progress";

type LogResult = ActionResult<{ log: SeriesLog }>;
type MarkResult = ActionResult<{
  diaryId: string | null;
  log: SeriesLog;
  marked: string | null;
}>;

const LOAD_FAILED = "Couldn't load this series. Please try again";
const NOTHING_AIRED = "This series has no aired episodes yet";

const CURSOR = z
  .object({ episode: z.int().min(1), season: z.int().min(1) })
  .nullable();

async function load(tmdbId: number) {
  const [details, aired] = await Promise.all([
    getSeriesDetails(tmdbId),
    getAiredEpisodes(tmdbId),
  ]);
  if (!details.success || !aired) return null;
  const { payload, ...snapshot } = seriesSnapshot(details.data);
  return { aired, snapshot: { ...snapshot, payload } as Snapshot };
}

const rated = (rating: number | null) =>
  rating === null ? null : getReviewValidationError({ content: "", rating });

async function writeDiary(
  session: Session,
  accountId: string,
  tmdbId: number,
  snapshot: Snapshot,
  aired: readonly Aired[],
  anchor: NonNullable<Cursor>,
  watchedOn: string,
  isRewatch: boolean,
): Promise<{ id: string } | { error: string }> {
  if (watchedOn > latestToday())
    return { error: SERIES_DIARY_ERRORS.DIARY_DATE_IN_FUTURE! };
  const episode = aired.find(
    (a) => a.season === anchor.season && a.episode === anchor.episode,
  );
  if (episode && watchedOn < episode.airDate) {
    return { error: "This episode wasn't out yet on that day" };
  }
  const { payload: _payload, ...fields } = snapshot;
  try {
    const [row] = await session.db
      .insert(accountSeriesDiary)
      .values({
        ...fields,
        accountId,
        episodeNumber: anchor.episode,
        isRewatch,
        seasonNumber: anchor.season,
        tmdbId,
        watchedOn,
      })
      .returning({ id: accountSeriesDiary.id });
    return { id: row!.id };
  } catch (error) {
    const message = pgError(error)?.message ?? "";
    const known = Object.keys(SERIES_DIARY_ERRORS).find((code) =>
      message.includes(code),
    );
    if (known) return { error: SERIES_DIARY_ERRORS[known]! };
    throw error;
  }
}

export const getSeriesLogAction = readAction(
  {
    fallback: "Couldn't load your log. Please try again",
    input: [TMDB_ID],
    name: "SeriesLog read",
  },
  async ([tmdbId], { session, userId }): Promise<LogResult> => {
    if (!userId) return ok({ log: EMPTY_SERIES_LOG });
    return ok({
      log: await readSeriesLog(
        session,
        userId,
        tmdbId,
        await getAiredEpisodes(tmdbId),
      ),
    });
  },
);

export const setSeriesProgressAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't update your progress. Please try again",
    input: [TMDB_ID, PROGRESS_SCOPE, z.iso.date().nullable().default(null)],
    name: "SeriesProgress write",
  },
  async (
    [tmdbId, request, watchedOn],
    { session, userId },
  ): Promise<MarkResult> => {
    const media = await load(tmdbId);
    if (!media) return fail(LOAD_FAILED);
    const { aired, snapshot } = media;
    if (aired.length === 0) return fail(NOTHING_AIRED);

    const before = await readSeriesLog(session, userId, tmdbId, aired);
    let target: ReturnType<typeof targetCursor>;
    try {
      target = targetCursor(aired, before.cursor, request);
    } catch {
      return fail("That episode hasn't aired yet");
    }
    if (!target) return ok({ diaryId: null, log: before, marked: null });

    let diaryId: string | null = null;
    if (target.direction === "forward" && watchedOn && target.cursor) {
      const entry = await writeDiary(
        session,
        userId,
        tmdbId,
        snapshot,
        aired,
        target.cursor,
        watchedOn,
        before.rewatchCount > 0,
      );
      if ("error" in entry) return fail(entry.error);
      diaryId = entry.id;
    }

    await writeCursor(
      session,
      userId,
      tmdbId,
      snapshot,
      aired,
      target.cursor,
      before,
    );
    const log = await readSeriesLog(session, userId, tmdbId, aired);
    return ok({
      diaryId,
      log,
      marked:
        target.direction === "forward" && target.cursor
          ? markedLabel(target.cursor.season, target.cursor.episode)
          : null,
    });
  },
);

export const undoSeriesProgressAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't undo that. Please try again",
    input: [TMDB_ID, CURSOR, z.uuid().nullable().default(null)],
    name: "SeriesProgress undo",
  },
  async (
    [tmdbId, cursor, diaryId],
    { session, userId },
  ): Promise<LogResult> => {
    const media = await load(tmdbId);
    if (!media) return fail(LOAD_FAILED);
    const { aired, snapshot } = media;
    if (
      cursor &&
      !aired.some(
        (a) => a.season === cursor.season && a.episode === cursor.episode,
      )
    ) {
      return fail("That episode hasn't aired yet");
    }
    if (diaryId) {
      await session.db
        .delete(accountSeriesDiary)
        .where(
          and(
            eq(accountSeriesDiary.id, diaryId),
            eq(accountSeriesDiary.accountId, userId),
          ),
        );
    }
    const before = await readSeriesLog(session, userId, tmdbId, aired);
    await writeCursor(session, userId, tmdbId, snapshot, aired, cursor, before);
    return ok({ log: await readSeriesLog(session, userId, tmdbId, aired) });
  },
);

export const setSeriesRatingAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't save your rating. Please try again",
    input: [TMDB_ID, RATING_SCOPE, z.number().nullable()],
    name: "SeriesRating write",
  },
  async ([tmdbId, scope, rating], { session, userId }): Promise<LogResult> => {
    const problem = rated(rating);
    if (problem) return fail(problem);
    const media = await load(tmdbId);
    if (!media) return fail(LOAD_FAILED);
    const { aired, snapshot } = media;
    const before = await readSeriesLog(session, userId, tmdbId, aired);

    if (scope.kind === "series") {
      const { payload: _payload, ...fields } = snapshot;
      const existing = before.review;
      if (rating === null) {
        if (existing?.content) {
          await session.db
            .update(accountSeriesReviews)
            .set({ rating: null })
            .where(
              and(
                eq(accountSeriesReviews.accountId, userId),
                eq(accountSeriesReviews.tmdbId, tmdbId),
              ),
            );
        } else {
          await session.db
            .delete(accountSeriesReviews)
            .where(
              and(
                eq(accountSeriesReviews.accountId, userId),
                eq(accountSeriesReviews.tmdbId, tmdbId),
              ),
            );
        }
      } else {
        await session.db
          .insert(accountSeriesReviews)
          .values({ ...fields, accountId: userId, rating, tmdbId })
          .onConflictDoUpdate({
            set: { rating },
            target: [
              accountSeriesReviews.accountId,
              accountSeriesReviews.tmdbId,
            ],
          });
      }
    } else {
      if (rating !== null) {
        try {
          cursorFor(aired, scope);
        } catch {
          return fail("That episode hasn't aired yet");
        }
      }
      const episode = scope.kind === "episode" ? scope.episode : null;
      const key = and(
        eq(accountSeriesRatings.accountId, userId),
        eq(accountSeriesRatings.tmdbId, tmdbId),
        eq(accountSeriesRatings.seasonNumber, scope.season),
        episode === null
          ? isNull(accountSeriesRatings.episodeNumber)
          : eq(accountSeriesRatings.episodeNumber, episode),
      );
      if (rating === null) {
        await session.db.delete(accountSeriesRatings).where(key);
      } else {
        const updated = await session.db
          .update(accountSeriesRatings)
          .set({ rating })
          .where(key)
          .returning({ season: accountSeriesRatings.seasonNumber });
        if (updated.length === 0) {
          await session.db.insert(accountSeriesRatings).values({
            accountId: userId,
            episodeNumber: episode,
            rating,
            seasonNumber: scope.season,
            tmdbId,
          });
        }
      }
    }

    if (rating !== null && scope.kind !== "series") {
      const cursor = ratingCursor(aired, before.cursor, scope);
      if (cursor !== before.cursor) {
        await writeCursor(
          session,
          userId,
          tmdbId,
          snapshot,
          aired,
          cursor,
          before,
        );
      }
    }
    return ok({ log: await readSeriesLog(session, userId, tmdbId, aired) });
  },
);

const reviewKey = (accountId: string, tmdbId: number) =>
  and(
    eq(accountSeriesReviews.accountId, accountId),
    eq(accountSeriesReviews.tmdbId, tmdbId),
  );

export const saveSeriesLogAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't save your log. Please try again",
    input: [TMDB_ID, SERIES_LOG],
    name: "SeriesLog save",
  },
  async ([tmdbId, input], { session, userId }): Promise<LogResult> => {
    const media = await load(tmdbId);
    if (!media) return fail(LOAD_FAILED);
    const { aired, snapshot } = media;
    const { payload, ...fields } = snapshot;
    const before = await readSeriesLog(session, userId, tmdbId, aired);
    const { content, rating } = input.review;

    // progress only moves when you choose "watched through"; a score never
    // marks anything, the log only offers one once the series is finished
    const request = input.progress;
    if (request && aired.length > 0) {
      let target: ReturnType<typeof targetCursor>;
      try {
        target = targetCursor(aired, before.cursor, request);
      } catch {
        return fail("That episode hasn't aired yet");
      }
      if (target) {
        if (
          target.direction === "forward" &&
          target.cursor &&
          input.watchedOn
        ) {
          const entry = await writeDiary(
            session,
            userId,
            tmdbId,
            snapshot,
            aired,
            target.cursor,
            input.watchedOn,
            before.rewatchCount > 0,
          );
          if ("error" in entry) return fail(entry.error);
        }
        await writeCursor(
          session,
          userId,
          tmdbId,
          snapshot,
          aired,
          target.cursor,
          before,
        );
      }
    }

    if (input.liked) {
      await session.db
        .insert(accountSeriesLikes)
        .values({ ...fields, accountId: userId, payload, tmdbId })
        .onConflictDoNothing();
    } else {
      await session.db
        .delete(accountSeriesLikes)
        .where(
          and(
            eq(accountSeriesLikes.accountId, userId),
            eq(accountSeriesLikes.tmdbId, tmdbId),
          ),
        );
    }

    if (content || rating !== null) {
      const values = {
        content,
        isSpoiler: input.review.isSpoiler && content.length > 0,
        rating,
      };
      await session.db
        .insert(accountSeriesReviews)
        .values({ ...fields, ...values, accountId: userId, tmdbId })
        .onConflictDoUpdate({
          set: { ...fields, ...values },
          target: [accountSeriesReviews.accountId, accountSeriesReviews.tmdbId],
        });
    } else {
      await session.db
        .delete(accountSeriesReviews)
        .where(reviewKey(userId, tmdbId));
    }
    return ok({ log: await readSeriesLog(session, userId, tmdbId, aired) });
  },
);

export const restartSeriesAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't restart this series. Please try again",
    input: [TMDB_ID],
    name: "SeriesLog restart",
  },
  async ([tmdbId], { session, userId }): Promise<LogResult> => {
    const media = await load(tmdbId);
    if (!media) return fail(LOAD_FAILED);
    const { aired, snapshot } = media;
    const before = await readSeriesLog(session, userId, tmdbId, aired);
    if (!before.completed)
      return fail("Finish this series before watching it again");
    await writeCursor(session, userId, tmdbId, snapshot, aired, null, before, {
      restart: true,
    });
    return ok({ log: await readSeriesLog(session, userId, tmdbId, aired) });
  },
);

export const removeSeriesLogAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't remove this series. Please try again",
    input: [TMDB_ID],
    name: "SeriesLog remove",
  },
  async ([tmdbId], { session, userId }): Promise<LogResult> => {
    const db = session.db;
    await db
      .delete(accountSeriesDiary)
      .where(
        and(
          eq(accountSeriesDiary.accountId, userId),
          eq(accountSeriesDiary.tmdbId, tmdbId),
        ),
      );
    await db
      .delete(accountSeriesRatings)
      .where(
        and(
          eq(accountSeriesRatings.accountId, userId),
          eq(accountSeriesRatings.tmdbId, tmdbId),
        ),
      );
    await db.delete(accountSeriesReviews).where(reviewKey(userId, tmdbId));
    await db
      .delete(accountSeriesLikes)
      .where(
        and(
          eq(accountSeriesLikes.accountId, userId),
          eq(accountSeriesLikes.tmdbId, tmdbId),
        ),
      );
    await db
      .delete(accountSeries)
      .where(
        and(
          eq(accountSeries.accountId, userId),
          eq(accountSeries.tmdbId, tmdbId),
        ),
      );
    return ok({ log: EMPTY_SERIES_LOG });
  },
);

export const setSeriesLibraryAction = writeAction(
  {
    fallback: "Couldn't update your library. Please try again",
    input: [TMDB_ID, z.enum(["liked", "watchlist"]), z.boolean()],
    name: "SeriesLibrary write",
    scope: "library",
  },
  async ([tmdbId, kind, active], { session, userId }): Promise<LogResult> => {
    const table =
      kind === "liked" ? accountSeriesLikes : accountSeriesWatchlist;
    if (!active) {
      await session.db
        .delete(table)
        .where(and(eq(table.accountId, userId), eq(table.tmdbId, tmdbId)));
    } else {
      if (kind === "watchlist") {
        const current = await readSeriesLog(session, userId, tmdbId, null);
        if (current.cursor) return fail("You've already started this");
      }
      const details = await getSeriesDetails(tmdbId);
      if (!details.success) return fail(LOAD_FAILED);
      const { payload, ...fields } = seriesSnapshot(details.data);
      await session.db
        .insert(table)
        .values({ ...fields, accountId: userId, payload, tmdbId })
        .onConflictDoNothing();
    }
    return ok({ log: await readSeriesLog(session, userId, tmdbId, null) });
  },
);

export const getAiredSeasonsAction = readAction(
  {
    fallback: "Couldn't load the episodes. Please try again",
    input: [TMDB_ID],
    name: "SeriesEpisodes read",
  },
  async ([tmdbId]): Promise<ActionResult<{ seasons: AiredSeason[] }>> => {
    const seasons = await getAiredSeasons(tmdbId);
    return seasons ? ok({ seasons }) : fail(LOAD_FAILED);
  },
);
