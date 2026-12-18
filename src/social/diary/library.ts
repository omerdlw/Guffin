import "server-only";
import { and, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import { type Session } from "@/server/db/client";
import {
  accountDiary,
  accountLikes,
  accountWatched,
  accountWatchlist,
  reviews,
} from "@/server/db/schema";
import type { MovieDetails } from "@/lib/tmdb";
import { movieSnapshot } from "@/server/tmdb/client";
import { type ActionResult } from "@/lib/result";
import { getReviewValidationError } from "@/social/reviews/model";
import {
  DIARY_TAGS,
  DIARY_WITH,
  EMPTY_MOVIE_LIBRARY,
  MOVIE_LIBRARY_KINDS,
  type MovieLibraryKind,
  type MovieLibraryState,
  type MovieLog,
  parseDiaryList,
} from "./model";

export type MovieLibraryResult = ActionResult<{ state: MovieLibraryState }>;

export type MovieLogResult = ActionResult<{ log: MovieLog }>;

export type LibraryMarksResult = ActionResult<{
  watched: number[];
  watchlist: number[];
}>;

export const LIBRARY_TABLES = {
  liked: accountLikes,
  watched: accountWatched,
  watchlist: accountWatchlist,
} as const;

const ISO_DAY_PATTERN = /^(\d{4})-(\d{2})-(\d{2})$/;

export const LIBRARY_MARKS_MAX = 100;

export const DIARY_INSERT_ERRORS: Record<string, string> = {
  DIARY_DATE_BEFORE_LATEST_ENTRY: "This movie is already logged on a later day",
  DIARY_DATE_IN_FUTURE: "You can't log a movie in the future",
};

export const NOT_OUT_YET = "This movie is not out yet";

export function latestToday(): string {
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

export async function readLibraryState(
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

export async function readMarkedIds(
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

export async function libraryConflict(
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

export async function writeLibraryEntry(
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

export async function readMovieLog(
  session: Session,
  accountId: string,
  tmdbId: number,
): Promise<MovieLog> {
  const [library, [review], watches] = await Promise.all([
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
      .select({
        id: accountDiary.id,
        isRewatch: accountDiary.isRewatch,
        watchedOn: accountDiary.watchedOn,
      })
      .from(accountDiary)
      .where(
        and(
          eq(accountDiary.accountId, accountId),
          eq(accountDiary.tmdbId, tmdbId),
        ),
      )
      .orderBy(desc(accountDiary.watchedOn), desc(accountDiary.watchedAt)),
  ]);
  return {
    lastWatchedOn: watches[0]?.watchedOn ?? null,
    library,
    review: review
      ? {
          content: review.content ?? "",
          isSpoiler: review.isSpoiler,
          rating: review.rating === null ? null : Number(review.rating),
        }
      : null,
    watches,
  };
}

export const MOVIE_LOG = z
  .object({
    liked: z.boolean().default(false),
    review: z.object({
      content: z.string().trim().default(""),
      isSpoiler: z.boolean().default(false),
      rating: z.number().nullable().default(null),
    }),
    tags: z
      .string()
      .max(400)
      .default("")
      .transform((text) => parseDiaryList(text, DIARY_TAGS, "tags")),
    watchedOn: z
      .string()
      .refine(isDiaryDate, "Pick a valid date")
      .nullable()
      .default(null),
    watchedWith: z
      .string()
      .max(500)
      .default("")
      .transform((text) => parseDiaryList(text, DIARY_WITH, "names")),
  })
  .superRefine(({ review: { content, rating } }, context) => {
    if (!content && rating === null) return;
    const problem = getReviewValidationError({ content, rating });
    if (problem) context.addIssue({ code: "custom", message: problem });
  });

export const LOG_WRITE = { perMinute: 60, scope: "review-change" } as const;
