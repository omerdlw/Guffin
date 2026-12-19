import "server-only";
import { and, asc, eq, isNotNull } from "drizzle-orm";
import type { Session } from "@/server/db/client";
import {
  accountDiary,
  accountWatched,
  accountWatchlist,
  reviews,
} from "@/server/db/schema";
import { toCsv } from "./csv";
import type { ExportList } from "./model";

const EXPORT_MAX = 20_000;

const FILM_HEADER = [
  "tmdbID",
  "Title",
  "Year",
  "WatchedDate",
  "Rating",
  "Rewatch",
  "Review",
] as const;

const WATCHLIST_HEADER = ["tmdbID", "Title", "Year"] as const;

const yearOf = (date: string | null) => date?.slice(0, 4) ?? null;

async function filmRows(session: Session, accountId: string) {
  const [watched, diary, rated] = await Promise.all([
    session.db
      .select({
        releaseDate: accountWatched.releaseDate,
        title: accountWatched.title,
        tmdbId: accountWatched.tmdbId,
      })
      .from(accountWatched)
      .where(eq(accountWatched.accountId, accountId))
      .orderBy(asc(accountWatched.firstWatchedAt))
      .limit(EXPORT_MAX),
    session.db
      .select({
        isRewatch: accountDiary.isRewatch,
        tmdbId: accountDiary.tmdbId,
        watchedOn: accountDiary.watchedOn,
      })
      .from(accountDiary)
      .where(eq(accountDiary.accountId, accountId))
      .orderBy(asc(accountDiary.watchedOn), asc(accountDiary.watchedAt))
      .limit(EXPORT_MAX),
    session.db
      .select({
        content: reviews.content,
        rating: reviews.rating,
        tmdbId: reviews.tmdbId,
      })
      .from(reviews)
      .where(and(eq(reviews.accountId, accountId), isNotNull(reviews.tmdbId)))
      .limit(EXPORT_MAX),
  ]);

  const watches = Map.groupBy(diary, (entry) => entry.tmdbId);
  const reviewOf = new Map(rated.map((review) => [review.tmdbId, review]));

  return watched.flatMap((film) => {
    const review = reviewOf.get(film.tmdbId);
    const rating = review?.rating ?? null;
    const content = review?.content.trim() || null;
    const base = [film.tmdbId, film.title, yearOf(film.releaseDate)];
    const entries = watches.get(film.tmdbId) ?? [];
    if (entries.length === 0) return [[...base, null, rating, null, content]];
    return entries.map((entry, index) => {
      const latest = index === entries.length - 1;
      return [
        ...base,
        entry.watchedOn,
        latest ? rating : null,
        entry.isRewatch ? "true" : "false",
        latest ? content : null,
      ];
    });
  });
}

async function watchlistRows(session: Session, accountId: string) {
  const rows = await session.db
    .select({
      releaseDate: accountWatchlist.releaseDate,
      title: accountWatchlist.title,
      tmdbId: accountWatchlist.tmdbId,
    })
    .from(accountWatchlist)
    .where(eq(accountWatchlist.accountId, accountId))
    .orderBy(asc(accountWatchlist.createdAt))
    .limit(EXPORT_MAX);
  return rows.map((film) => [
    film.tmdbId,
    film.title,
    yearOf(film.releaseDate),
  ]);
}

export async function letterboxdCsv(
  session: Session,
  accountId: string,
  list: ExportList,
): Promise<string> {
  return list === "films"
    ? toCsv([FILM_HEADER, ...(await filmRows(session, accountId))])
    : toCsv([WATCHLIST_HEADER, ...(await watchlistRows(session, accountId))]);
}
