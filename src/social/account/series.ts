import "server-only";
import { and, asc, count, desc, eq, gte, isNotNull, sql } from "drizzle-orm";
import type { Session } from "@/server/db/client";
import {
  accountSeries,
  accountSeriesDiary,
  accountSeriesFavorites,
  accountSeriesLikes,
  accountSeriesReviews,
  accountSeriesWatchlist,
} from "@/server/db/schema";
import type { AccountList } from "@/social/lists/model";
import { getListsPage } from "@/social/lists/queries";
import { getSeriesProgress } from "@/social/library/queries";
import type { ReviewSummary } from "@/social/reviews/model";
import {
  activityStart,
  FAVORITES_MAX,
  type ActivityDays,
  foldActivityDays,
} from "@/social/account/model";

const RECENT = 6;
const RECENT_SCAN = 80;
const WATCHLIST = 9;
const REVIEWS = 3;
const LISTS = 3;

export interface SeriesEpisode {
  episode: number;
  isRewatch: boolean;
  posterPath: string | null;
  season: number;
  title: string;
  tmdbId: number;
}

export interface SeriesTitle {
  posterPath: string | null;
  title: string;
  tmdbId: number;
}

export interface SeriesStats {
  completed: number;
  episodes: number;
  episodesThisYear: number;
  started: number;
  watchlist: number;
}

export interface SeriesReviewRow {
  content: string;
  firstAirDate: string | null;
  isSpoiler: boolean;
  posterPath: string | null;
  rating: number | null;
  title: string;
  tmdbId: number;
  updatedAt: string;
}

export interface SeriesOverview {
  activity: ActivityDays;
  favorites: SeriesTitle[];
  continuing: Awaited<ReturnType<typeof getSeriesProgress>>;
  lists: AccountList[];
  recent: SeriesEpisode[];
  reviews: SeriesReviewRow[];
  stats: SeriesStats;
  top: SeriesReviewRow[];
  summary: ReviewSummary;
  watchlist: SeriesTitle[];
}

async function recentEpisodes(
  session: Session,
  accountId: string,
): Promise<SeriesEpisode[]> {
  const rows = await session.db
    .select({
      episode: accountSeriesDiary.episodeNumber,
      isRewatch: accountSeriesDiary.isRewatch,
      posterPath: accountSeriesDiary.posterPath,
      season: accountSeriesDiary.seasonNumber,
      title: accountSeriesDiary.title,
      tmdbId: accountSeriesDiary.tmdbId,
    })
    .from(accountSeriesDiary)
    .where(eq(accountSeriesDiary.accountId, accountId))
    .orderBy(
      desc(accountSeriesDiary.watchedAt),
      desc(accountSeriesDiary.createdAt),
    )
    .limit(RECENT_SCAN);

  const seen = new Set<number>();
  const shows: SeriesEpisode[] = [];
  for (const row of rows) {
    if (seen.has(row.tmdbId)) continue;
    seen.add(row.tmdbId);
    shows.push(row);
    if (shows.length === RECENT) break;
  }
  return shows;
}

async function seriesActivity(
  session: Session,
  accountId: string,
): Promise<ActivityDays> {
  const total = sql<number>`count(*)::int`;
  const day = sql<string>`${accountSeriesDiary.watchedOn}::text`;
  const rows = await session.db
    .select({ day, total })
    .from(accountSeriesDiary)
    .where(
      and(
        eq(accountSeriesDiary.accountId, accountId),
        gte(
          accountSeriesDiary.watchedOn,
          new Date(activityStart()).toISOString().slice(0, 10),
        ),
      ),
    )
    .groupBy(accountSeriesDiary.watchedOn);
  return foldActivityDays(rows).days;
}

async function seriesStats(
  session: Session,
  accountId: string,
): Promise<SeriesStats> {
  const year = `${new Date().getUTCFullYear()}-01-01`;
  const [[shows], [thisYear], [queued]] = await Promise.all([
    session.db
      .select({
        completed: sql<number>`count(${accountSeries.completedAt})::int`,
        episodes: sql<number>`coalesce(sum(${accountSeries.watchedCount}), 0)::int`,
        started: count(),
      })
      .from(accountSeries)
      .where(
        and(
          eq(accountSeries.accountId, accountId),
          isNotNull(accountSeries.cursorSeason),
        ),
      ),
    session.db
      .select({ total: count() })
      .from(accountSeriesDiary)
      .where(
        and(
          eq(accountSeriesDiary.accountId, accountId),
          gte(accountSeriesDiary.watchedOn, year),
        ),
      ),
    session.db
      .select({ total: count() })
      .from(accountSeriesWatchlist)
      .where(eq(accountSeriesWatchlist.accountId, accountId)),
  ]);
  return {
    completed: shows?.completed ?? 0,
    episodes: shows?.episodes ?? 0,
    episodesThisYear: thisYear?.total ?? 0,
    started: shows?.started ?? 0,
    watchlist: queued?.total ?? 0,
  };
}

async function seriesRatings(
  session: Session,
  accountId: string,
): Promise<{
  reviews: SeriesReviewRow[];
  summary: ReviewSummary;
  top: SeriesReviewRow[];
}> {
  const rows = await session.db
    .select({
      content: accountSeriesReviews.content,
      firstAirDate: accountSeriesReviews.firstAirDate,
      isSpoiler: accountSeriesReviews.isSpoiler,
      posterPath: accountSeriesReviews.posterPath,
      rating: accountSeriesReviews.rating,
      title: accountSeriesReviews.title,
      tmdbId: accountSeriesReviews.tmdbId,
      updatedAt: accountSeriesReviews.updatedAt,
    })
    .from(accountSeriesReviews)
    .where(eq(accountSeriesReviews.accountId, accountId))
    .orderBy(desc(accountSeriesReviews.updatedAt));

  const distribution = new Array<number>(10).fill(0);
  let sum = 0;
  let rated = 0;
  let written = 0;
  for (const row of rows) {
    if (row.content.trim()) written += 1;
    const score = row.rating === null ? 0 : Number(row.rating);
    const step = Math.round(score * 2) - 1;
    if (step < 0 || step > 9) continue;
    distribution[step] += 1;
    rated += 1;
    sum += score;
  }
  const texts = rows
    .filter((row) => row.content.trim())
    .map((row) => ({
      ...row,
      rating: row.rating === null ? null : Number(row.rating),
    }));
  const latest = texts.slice(0, REVIEWS);
  const shown = new Set(latest.map((row) => row.tmdbId));
  const top = texts
    .filter((row) => row.rating !== null && !shown.has(row.tmdbId))
    .sort((a, b) => (b.rating ?? 0) - (a.rating ?? 0))
    .slice(0, REVIEWS);
  return {
    reviews: latest,
    top,
    summary: {
      average: rated > 0 ? sum / rated : null,
      distribution,
      rated,
      written,
    },
  };
}

export async function getSeriesOverview({
  accountId,
  session,
}: {
  accountId: string;
  session: Session;
}): Promise<SeriesOverview> {
  const [
    activity,
    continuing,
    favorites,
    lists,
    recent,
    ratings,
    stats,
    watchlist,
  ] = await Promise.all([
    seriesActivity(session, accountId),
    getSeriesProgress(session, accountId, "watching", RECENT),
    session.db
      .select({
        posterPath: accountSeriesLikes.posterPath,
        title: accountSeriesLikes.title,
        tmdbId: accountSeriesLikes.tmdbId,
      })
      .from(accountSeriesFavorites)
      .innerJoin(
        accountSeriesLikes,
        and(
          eq(accountSeriesLikes.accountId, accountSeriesFavorites.accountId),
          eq(accountSeriesLikes.tmdbId, accountSeriesFavorites.tmdbId),
        ),
      )
      .where(eq(accountSeriesFavorites.accountId, accountId))
      .orderBy(asc(accountSeriesFavorites.position))
      .limit(FAVORITES_MAX),
    getListsPage({ accountId, kind: "series", session, sort: "updated" }),
    recentEpisodes(session, accountId),
    seriesRatings(session, accountId),
    seriesStats(session, accountId),
    session.db
      .select({
        posterPath: accountSeriesWatchlist.posterPath,
        title: accountSeriesWatchlist.title,
        tmdbId: accountSeriesWatchlist.tmdbId,
      })
      .from(accountSeriesWatchlist)
      .where(eq(accountSeriesWatchlist.accountId, accountId))
      .orderBy(desc(accountSeriesWatchlist.createdAt))
      .limit(WATCHLIST),
  ]);

  return {
    activity,
    continuing,
    favorites,
    lists: lists.items.slice(0, LISTS),
    recent,
    reviews: ratings.reviews,
    stats,
    summary: ratings.summary,
    top: ratings.top,
    watchlist,
  };
}
