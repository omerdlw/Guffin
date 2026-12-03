"use server";
import "server-only";
import { and, count, eq, inArray, max, sql } from "drizzle-orm";
import { z } from "zod";
import { ID, readAction, TMDB_ID, writeAction } from "@/features/auth/server";
import { getReviewValidationError } from "@/features/reviews/model";
import { pgError, pgErrorCode, type Session } from "@/infrastructure/db/client";
import {
  accountDiary,
  accountFavorites,
  accountLikes,
  accountWatched,
  accountWatchlist,
  reviews,
} from "@/infrastructure/db/schema";
import type { MovieDetails } from "@/infrastructure/tmdb/model";
import { getMovieDetails, movieSnapshot } from "@/infrastructure/tmdb/server";
import { type ActionResult, fail, ok } from "@/shared/result";
import {
  type CurrentAccount,
  EMPTY_MOVIE_LIBRARY,
  EMPTY_MOVIE_LOG,
  FAVORITES_MAX,
  isReleased,
  MOVIE_LIBRARY_KINDS,
  type MovieLibraryKind,
  type MovieLibraryState,
  type MovieLog,
} from "./model";
import {
  rememberWatchedPayload,
  revalidateAccount,
  updateAccount,
} from "./queries";

type MovieLibraryResult = ActionResult<{ state: MovieLibraryState }>;

type MovieLogResult = ActionResult<{ log: MovieLog }>;

type LibraryMarksResult = ActionResult<{
  watched: number[];
  watchlist: number[];
}>;

const LIBRARY_TABLES = {
  liked: accountLikes,
  watched: accountWatched,
  watchlist: accountWatchlist,
} as const;

const ISO_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

const LIBRARY_MARKS_MAX = 100;

const DIARY_INSERT_ERRORS: Record<string, string> = {
  DIARY_DATE_BEFORE_LATEST_ENTRY: "This movie is already logged on a later day",
  DIARY_DATE_IN_FUTURE: "You can't log a movie in the future",
};

const NOT_OUT_YET = "This movie is not out yet";

const ACCOUNT_SAVE_FAILED = "Couldn't save your profile. Please try again";

const FAVORITES_FULL = `You can pin up to ${FAVORITES_MAX} favorites. Unpin one first`;

function latestToday(): string {
  return new Date(Date.now() + 14 * 60 * 60 * 1000).toISOString().slice(0, 10);
}

function isDiaryDate(value: unknown): value is string {
  if (typeof value !== "string") return false;
  const match = ISO_DAY_PATTERN.exec(value);
  if (!match) return false;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year &&
    date.getUTCMonth() === month - 1 &&
    date.getUTCDate() === day
  );
}

const OPTIONAL_TEXT = z.string().nullable().optional();

export const updateAccountAction = writeAction(
  {
    fallback: ACCOUNT_SAVE_FAILED,
    input: [
      z.object({
        avatarUrl: OPTIONAL_TEXT,
        backgroundUrl: OPTIONAL_TEXT,
        bio: OPTIONAL_TEXT,
        displayName: z.string().optional(),
        isPrivate: z.union([z.boolean(), z.string()]).optional(),
        username: z.string().optional(),
      }),
    ],
    name: "Account update",
  },
  async (
    [input],
    { session, userId },
  ): Promise<ActionResult<{ account: CurrentAccount }>> => {
    const { account } = await updateAccount({ input, session, userId });
    if (!account) return fail(ACCOUNT_SAVE_FAILED);

    revalidateAccount(account.username);
    return ok({ account });
  },
);

async function readLibraryState(
  session: Session,
  accountId: string,
  tmdbId: number,
): Promise<MovieLibraryState> {
  const results = await Promise.all(
    MOVIE_LIBRARY_KINDS.map((kind) => {
      const table = LIBRARY_TABLES[kind];
      return session.db
        .select({ tmdbId: table.tmdbId })
        .from(table)
        .where(and(eq(table.accountId, accountId), eq(table.tmdbId, tmdbId)))
        .limit(1);
    }),
  );

  const state = { ...EMPTY_MOVIE_LIBRARY };
  MOVIE_LIBRARY_KINDS.forEach((kind, index) => {
    state[kind] = results[index]!.length > 0;
  });
  return state;
}

async function readMarkedIds(
  session: Session,
  table: typeof LIBRARY_TABLES.watched | typeof LIBRARY_TABLES.watchlist,
  accountId: string,
  tmdbIds: number[],
): Promise<number[]> {
  const rows = await session.db
    .select({ tmdbId: table.tmdbId })
    .from(table)
    .where(and(eq(table.accountId, accountId), inArray(table.tmdbId, tmdbIds)));
  return rows.map((row) => row.tmdbId);
}

async function libraryConflict(
  session: Session,
  accountId: string,
  tmdbId: number,
  { active, kind }: { active: boolean; kind: MovieLibraryKind },
): Promise<string | null> {
  if (kind === "watched" && !active) {
    const [review] = await session.db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.accountId, accountId), eq(reviews.tmdbId, tmdbId)))
      .limit(1);
    return review
      ? "Delete your review before unmarking this as watched"
      : null;
  }
  if (kind === "watchlist" && active) {
    const [watched] = await session.db
      .select({ tmdbId: accountWatched.tmdbId })
      .from(accountWatched)
      .where(
        and(
          eq(accountWatched.accountId, accountId),
          eq(accountWatched.tmdbId, tmdbId),
        ),
      )
      .limit(1);
    return watched ? "You've already watched this" : null;
  }
  return null;
}

async function writeLibraryEntry(
  session: Session,
  accountId: string,
  tmdbId: number,
  kind: MovieLibraryKind,
  media: MovieDetails | null,
): Promise<void> {
  const table = LIBRARY_TABLES[kind];
  if (!media) {
    await session.db
      .delete(table)
      .where(and(eq(table.accountId, accountId), eq(table.tmdbId, tmdbId)));
    return;
  }
  await session.db
    .insert(table)
    .values({ accountId, tmdbId, ...movieSnapshot(media) })
    .onConflictDoNothing({ target: [table.accountId, table.tmdbId] });
}

export const getLibraryMarksAction = readAction(
  {
    fallback: "Couldn't load your library. Please try again",
    input: [z.array(TMDB_ID).max(LIBRARY_MARKS_MAX)],
    name: "MovieLibrary marks",
  },
  async ([tmdbIds], { session, userId }): Promise<LibraryMarksResult> => {
    if (!userId || tmdbIds.length === 0) {
      return ok({ watched: [], watchlist: [] });
    }
    const [watched, watchlist] = await Promise.all([
      readMarkedIds(session, LIBRARY_TABLES.watched, userId, tmdbIds),
      readMarkedIds(session, LIBRARY_TABLES.watchlist, userId, tmdbIds),
    ]);
    return ok({ watched, watchlist });
  },
);

export const setMovieLibraryAction = writeAction(
  {
    fallback: "Couldn't update your library. Please try again",
    input: [TMDB_ID, z.enum(MOVIE_LIBRARY_KINDS), z.boolean()],
    name: "MovieLibrary write",
    scope: "library",
  },
  async (
    [tmdbId, kind, active],
    { session, userId },
  ): Promise<MovieLibraryResult> => {
    const problem = await libraryConflict(session, userId, tmdbId, {
      active,
      kind,
    });
    if (problem) return fail(problem);

    let media: MovieDetails | null = null;
    if (active) {
      const result = await getMovieDetails(tmdbId);
      if (!result.success)
        return fail("Couldn't load this movie. Please try again");
      media = result.data;
      if (
        kind !== "watchlist" &&
        !isReleased(media.releaseDate, latestToday())
      ) {
        return fail(NOT_OUT_YET);
      }
    }

    await writeLibraryEntry(session, userId, tmdbId, kind, media);

    return ok({ state: await readLibraryState(session, userId, tmdbId) });
  },
);

export const setFavoriteAction = writeAction(
  {
    fallback: "Couldn't update your favorites. Please try again",
    input: [TMDB_ID, z.boolean()],
    name: "Favorite write",
  },
  async ([tmdbId, pinned], { session, userId }): Promise<ActionResult> => {
    const mine = eq(accountFavorites.accountId, userId);
    if (!pinned) {
      await session.db
        .delete(accountFavorites)
        .where(and(mine, eq(accountFavorites.tmdbId, tmdbId)));
      return ok();
    }

    const rows = await session.db
      .select({
        position: accountFavorites.position,
        tmdbId: accountFavorites.tmdbId,
      })
      .from(accountFavorites)
      .where(mine);
    if (rows.some((row) => row.tmdbId === tmdbId)) return ok();
    if (rows.length >= FAVORITES_MAX) {
      return fail(FAVORITES_FULL);
    }

    const used = new Set(rows.map((row) => row.position));
    const position = Array.from(
      { length: FAVORITES_MAX },
      (_, index) => index + 1,
    ).find((slot) => !used.has(slot));
    if (!position) return fail(FAVORITES_FULL);

    try {
      await session.db.insert(accountFavorites).values({
        accountId: userId,
        position,
        tmdbId,
      });
    } catch (error) {
      if (pgErrorCode(error) === "23503") {
        return fail("Like this movie to pin it");
      }
      throw error;
    }
    return ok();
  },
);

export const deleteDiaryEntryAction = writeAction(
  {
    fallback: "Couldn't remove this diary entry. Please try again",
    input: [ID],
    name: "Diary delete",
  },
  async ([id], { session, userId }): Promise<ActionResult> => {
    await session.db
      .delete(accountDiary)
      .where(and(eq(accountDiary.id, id), eq(accountDiary.accountId, userId)));
    return ok();
  },
);

async function readMovieLog(
  session: Session,
  accountId: string,
  tmdbId: number,
): Promise<MovieLog> {
  const [library, [review], [diary]] = await Promise.all([
    readLibraryState(session, accountId, tmdbId),
    session.db
      .select({
        content: reviews.content,
        isSpoiler: reviews.isSpoiler,
        rating: reviews.rating,
      })
      .from(reviews)
      .where(and(eq(reviews.accountId, accountId), eq(reviews.tmdbId, tmdbId)))
      .limit(1),
    session.db
      .select({ days: count(), last: max(accountDiary.watchedOn) })
      .from(accountDiary)
      .where(
        and(
          eq(accountDiary.accountId, accountId),
          eq(accountDiary.tmdbId, tmdbId),
        ),
      ),
  ]);
  return {
    diaryCount: diary?.days ?? 0,
    lastWatchedOn: diary?.last ?? null,
    library,
    review: review
      ? {
          content: review.content ?? "",
          isSpoiler: review.isSpoiler,
          rating: review.rating === null ? null : Number(review.rating),
        }
      : null,
  };
}

export const getMovieLogAction = readAction(
  {
    fallback: "Couldn't load your log. Please try again",
    input: [TMDB_ID],
    name: "MovieLog read",
  },
  async ([tmdbId], { session, userId }): Promise<MovieLogResult> =>
    ok({
      log: userId
        ? await readMovieLog(session, userId, tmdbId)
        : EMPTY_MOVIE_LOG,
    }),
);

const MOVIE_LOG = z
  .object({
    liked: z.boolean().default(false),
    review: z.object({
      content: z.string().trim().default(""),
      isSpoiler: z.boolean().default(false),
      rating: z.number().nullable().default(null),
    }),
    watchedOn: z
      .string()
      .refine(isDiaryDate, "Pick a valid date")
      .nullable()
      .default(null),
  })
  .superRefine(({ review: { content, rating } }, context) => {
    if (!content && rating === null) return;
    const problem = getReviewValidationError({ content, rating });
    if (problem) context.addIssue({ code: "custom", message: problem });
  });

const LOG_WRITE = { perMinute: 60, scope: "review-change" } as const;

export const saveMovieLogAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't save your log. Please try again",
    input: [TMDB_ID, MOVIE_LOG],
    name: "MovieLog save",
  },
  async ([tmdbId, log], { session, userId }): Promise<MovieLogResult> => {
    const media = await getMovieDetails(tmdbId);
    if (!media.success)
      return fail("Couldn't load this movie. Please try again");
    const { payload, ...snapshot } = movieSnapshot(media.data);
    if (!isReleased(snapshot.releaseDate, latestToday())) {
      return fail(NOT_OUT_YET);
    }
    if (
      log.watchedOn &&
      snapshot.releaseDate &&
      log.watchedOn < snapshot.releaseDate
    ) {
      return fail("This movie wasn't out yet on that day");
    }

    if (log.watchedOn) {
      try {
        await session.db.insert(accountDiary).values({
          accountId: userId,
          ...snapshot,
          tmdbId,
          watchedOn: log.watchedOn,
        });
      } catch (error) {
        const message = pgError(error)?.message ?? "";
        const known = Object.keys(DIARY_INSERT_ERRORS).find((code) =>
          message.includes(code),
        );
        if (known) return fail(DIARY_INSERT_ERRORS[known]);
        throw error;
      }
    } else {
      await writeLibraryEntry(session, userId, tmdbId, "watched", media.data);
    }

    await writeLibraryEntry(
      session,
      userId,
      tmdbId,
      "liked",
      log.liked ? media.data : null,
    );

    const { content, rating } = log.review;
    const isSpoiler = log.review.isSpoiler && content.length > 0;
    if (content || rating !== null) {
      const fields = { ...snapshot, content, isSpoiler, rating };
      await session.db
        .insert(reviews)
        .values({ ...fields, accountId: userId, tmdbId })
        .onConflictDoUpdate({
          set: fields,
          target: [reviews.accountId, reviews.tmdbId],
          targetWhere: sql`${reviews.tmdbId} is not null`,
        });
    } else {
      await session.db
        .delete(reviews)
        .where(and(eq(reviews.accountId, userId), eq(reviews.tmdbId, tmdbId)));
    }

    await rememberWatchedPayload(session, userId, tmdbId, payload);
    return ok({ log: await readMovieLog(session, userId, tmdbId) });
  },
);

export const removeMovieLogAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't remove this movie. Please try again",
    input: [TMDB_ID],
    name: "MovieLog remove",
  },
  async ([tmdbId], { session, userId }): Promise<MovieLogResult> => {
    await session.db
      .delete(reviews)
      .where(and(eq(reviews.accountId, userId), eq(reviews.tmdbId, tmdbId)));
    await writeLibraryEntry(session, userId, tmdbId, "watched", null);
    return ok({ log: await readMovieLog(session, userId, tmdbId) });
  },
);
