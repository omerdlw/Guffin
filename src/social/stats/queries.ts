import "server-only";
import { unstable_rethrow } from "next/navigation";
import {
  and,
  asc,
  eq,
  gte,
  inArray,
  isNotNull,
  isNull,
  lt,
  min,
  ne,
  sql,
} from "drizzle-orm";
import { report } from "@omerdlw/base-framework/utils";
import { admin, type Session } from "@/server/db/client";
import {
  accountDiary,
  accountSeriesDiary,
  accountSeriesReviews,
  accountWatched,
  filmCatalog,
  reviews,
} from "@/server/db/schema";
import { getMovieDetails } from "@/server/tmdb/client";
import {
  genreLabel,
  MONTHS,
  RATING_STEPS,
  ratingStep,
  type RatedTitle,
  type StatsTitle,
  topTallies,
  weekdayOf,
  type YearStats,
} from "./model";

/** A year of diary rows is read whole up to this many entries. */
const YEAR_LIMIT = 5_000;

/** Films with no catalogued runtime are looked up on TMDB, this many at most. */
const RUNTIME_LOOKUPS = 40;

const LOOKUP_BATCH = 4;

const SHELF = 6;

const TALLY = 6;

interface FilmFacts {
  genres: number[];
  minutes: number | null;
}

function yearBounds(year: number) {
  return { end: `${year + 1}-01-01`, start: `${year}-01-01` };
}

function genreIds(payload: unknown): number[] {
  const ids = (payload as { genre_ids?: unknown } | null)?.genre_ids;
  return Array.isArray(ids)
    ? ids.filter((id): id is number => Number.isInteger(id))
    : [];
}

/** The first year this account logged anything, or the year it joined. */
export async function getFirstStatsYear({
  accountId,
  joined,
  session,
}: {
  accountId: string;
  joined: string;
  session: Session;
}): Promise<number> {
  const [[films], [episodes]] = await Promise.all([
    session.db
      .select({ first: min(accountDiary.watchedOn) })
      .from(accountDiary)
      .where(eq(accountDiary.accountId, accountId)),
    session.db
      .select({ first: min(accountSeriesDiary.watchedOn) })
      .from(accountSeriesDiary)
      .where(eq(accountSeriesDiary.accountId, accountId)),
  ]);
  const years = [films?.first, episodes?.first, joined]
    .filter((value): value is string => Boolean(value))
    .map((value) => Number(value.slice(0, 4)))
    .filter(Number.isInteger);
  return Math.min(...years);
}

async function lookUpRuntimes(
  ids: readonly number[],
): Promise<Map<number, FilmFacts>> {
  const found = new Map<number, FilmFacts>();
  const wanted = ids.slice(0, RUNTIME_LOOKUPS);
  for (let at = 0; at < wanted.length; at += LOOKUP_BATCH) {
    const batch = wanted.slice(at, at + LOOKUP_BATCH);
    const results = await Promise.all(
      batch.map((id) =>
        getMovieDetails(id).catch((error: unknown) => {
          unstable_rethrow(error);
          return null;
        }),
      ),
    );
    results.forEach((result, index) => {
      if (!result?.success) return;
      found.set(batch[index] as number, {
        genres: result.data.genres.map((genre) => genre.id),
        minutes: result.data.runtimeMinutes,
      });
    });
  }
  return found;
}

async function filmFacts(
  session: Session,
  accountId: string,
  ids: readonly number[],
): Promise<Map<number, FilmFacts>> {
  const facts = new Map<number, FilmFacts>();
  if (ids.length === 0) return facts;
  const [watched, catalog] = await Promise.all([
    session.db
      .select({
        payload: accountWatched.payload,
        tmdbId: accountWatched.tmdbId,
      })
      .from(accountWatched)
      .where(
        and(
          eq(accountWatched.accountId, accountId),
          inArray(accountWatched.tmdbId, [...ids]),
        ),
      ),
    admin()
      .db.select({
        genres: filmCatalog.genreIds,
        minutes: filmCatalog.runtimeMinutes,
        tmdbId: filmCatalog.tmdbId,
      })
      .from(filmCatalog)
      .where(inArray(filmCatalog.tmdbId, [...ids])),
  ]);
  for (const row of catalog) {
    facts.set(row.tmdbId, { genres: row.genres, minutes: row.minutes });
  }
  for (const row of watched) {
    const genres = genreIds(row.payload);
    const kept = facts.get(row.tmdbId);
    if (!kept) facts.set(row.tmdbId, { genres, minutes: null });
    else if (kept.genres.length === 0) kept.genres = genres;
  }

  const missing = ids.filter((id) => !facts.get(id)?.minutes);
  if (missing.length > 0) {
    try {
      for (const [id, found] of await lookUpRuntimes(missing)) {
        const kept = facts.get(id);
        facts.set(id, {
          genres: kept?.genres.length ? kept.genres : found.genres,
          minutes: found.minutes,
        });
      }
    } catch (error) {
      unstable_rethrow(error);
      report("Stats runtimes", error, "warn");
    }
  }
  return facts;
}

/** A member's year in film and series, read from their own diary. */
export async function getYearStats({
  accountId,
  firstYear,
  session,
  year,
}: {
  accountId: string;
  firstYear: number;
  session: Session;
  year: number;
}): Promise<YearStats> {
  const { end, start } = yearBounds(year);

  const [diary, episodes, ratedRows, [movieReviews], [seriesReviews]] =
    await Promise.all([
      session.db
        .select({
          isRewatch: accountDiary.isRewatch,
          posterPath: accountDiary.posterPath,
          releaseDate: accountDiary.releaseDate,
          title: accountDiary.title,
          tmdbId: accountDiary.tmdbId,
          watchedOn: accountDiary.watchedOn,
        })
        .from(accountDiary)
        .where(
          and(
            eq(accountDiary.accountId, accountId),
            gte(accountDiary.watchedOn, start),
            lt(accountDiary.watchedOn, end),
          ),
        )
        .orderBy(asc(accountDiary.watchedOn), asc(accountDiary.watchedAt))
        .limit(YEAR_LIMIT),
      session.db
        .select({
          firstAirDate: accountSeriesDiary.firstAirDate,
          posterPath: accountSeriesDiary.posterPath,
          title: accountSeriesDiary.title,
          tmdbId: accountSeriesDiary.tmdbId,
          watchedOn: accountSeriesDiary.watchedOn,
        })
        .from(accountSeriesDiary)
        .where(
          and(
            eq(accountSeriesDiary.accountId, accountId),
            gte(accountSeriesDiary.watchedOn, start),
            lt(accountSeriesDiary.watchedOn, end),
          ),
        )
        .limit(YEAR_LIMIT),
      session.db
        .select({ rating: reviews.rating, tmdbId: reviews.tmdbId })
        .from(reviews)
        .where(
          and(
            eq(reviews.accountId, accountId),
            isNotNull(reviews.tmdbId),
            isNull(reviews.listId),
            isNotNull(reviews.rating),
          ),
        ),
      session.db
        .select({ total: sql<number>`count(*)::int` })
        .from(reviews)
        .where(
          and(
            eq(reviews.accountId, accountId),
            isNull(reviews.listId),
            ne(reviews.content, ""),
            gte(reviews.createdAt, start),
            lt(reviews.createdAt, end),
          ),
        ),
      session.db
        .select({ total: sql<number>`count(*)::int` })
        .from(accountSeriesReviews)
        .where(
          and(
            eq(accountSeriesReviews.accountId, accountId),
            ne(accountSeriesReviews.content, ""),
            gte(accountSeriesReviews.createdAt, start),
            lt(accountSeriesReviews.createdAt, end),
          ),
        ),
    ]);

  const filmIds = [...new Set(diary.map((row) => row.tmdbId))];
  const facts = await filmFacts(session, accountId, filmIds);

  const months = MONTHS.map(() => ({ episodes: 0, films: 0 }));
  const weekdays = [0, 0, 0, 0, 0, 0, 0];
  const days = new Map<string, number>();
  const minutes = { known: 0, total: 0 };
  const titles = new Map<number, StatsTitle>();

  for (const row of diary) {
    const month = months[Number(row.watchedOn.slice(5, 7)) - 1];
    if (month) month.films += 1;
    weekdays[weekdayOf(row.watchedOn)] += 1;
    days.set(row.watchedOn, (days.get(row.watchedOn) ?? 0) + 1);
    const runtime = facts.get(row.tmdbId)?.minutes;
    if (runtime) {
      minutes.known += 1;
      minutes.total += runtime;
    }
    const kept = titles.get(row.tmdbId);
    if (kept) kept.count += 1;
    else
      titles.set(row.tmdbId, {
        count: 1,
        posterPath: row.posterPath,
        title: row.title,
        tmdbId: row.tmdbId,
        year: row.releaseDate?.slice(0, 4) ?? null,
      });
  }

  const genres = new Map<string, number>();
  const decades = new Map<string, number>();
  for (const title of titles.values()) {
    for (const id of facts.get(title.tmdbId)?.genres ?? []) {
      const label = genreLabel(id);
      if (label) genres.set(label, (genres.get(label) ?? 0) + 1);
    }
    if (title.year) {
      const decade = `${title.year.slice(0, 3)}0s`;
      decades.set(decade, (decades.get(decade) ?? 0) + 1);
    }
  }

  const shows = new Map<number, StatsTitle>();
  for (const row of episodes) {
    const month = months[Number(row.watchedOn.slice(5, 7)) - 1];
    if (month) month.episodes += 1;
    const kept = shows.get(row.tmdbId);
    if (kept) kept.count += 1;
    else
      shows.set(row.tmdbId, {
        count: 1,
        posterPath: row.posterPath,
        title: row.title,
        tmdbId: row.tmdbId,
        year: row.firstAirDate?.slice(0, 4) ?? null,
      });
  }

  const ratings: number[] = RATING_STEPS.map(() => 0);
  const rated: RatedTitle[] = [];
  for (const row of ratedRows) {
    if (row.tmdbId === null || row.rating === null) continue;
    const title = titles.get(row.tmdbId);
    if (!title) continue;
    const rating = Number(row.rating);
    ratings[ratingStep(rating)] += 1;
    rated.push({ ...title, rating });
  }
  const ratingAverage = rated.length
    ? rated.reduce((sum, title) => sum + title.rating, 0) / rated.length
    : null;

  let busiestDay: YearStats["busiestDay"] = null;
  for (const [date, count] of days) {
    if (!busiestDay || count > busiestDay.count) busiestDay = { count, date };
  }

  const first = diary[0];
  const last = diary.at(-1);

  return {
    busiestDay: busiestDay && busiestDay.count > 1 ? busiestDay : null,
    decades: topTallies(decades, 3),
    episodes: episodes.length,
    films: diary.length,
    firstFilm: first ? (titles.get(first.tmdbId) ?? null) : null,
    firstYear,
    genres: topTallies(genres, TALLY),
    lastFilm:
      last && diary.length > 1 ? (titles.get(last.tmdbId) ?? null) : null,
    minutes,
    months,
    ratingAverage,
    ratings,
    reviews: (movieReviews?.total ?? 0) + (seriesReviews?.total ?? 0),
    rewatches: diary.filter((row) => row.isRewatch).length,
    series: shows.size,
    topRated: rated
      .sort((a, b) => b.rating - a.rating || b.count - a.count)
      .slice(0, SHELF),
    topSeries: [...shows.values()]
      .sort((a, b) => b.count - a.count || a.title.localeCompare(b.title))
      .slice(0, SHELF),
    uniqueFilms: titles.size,
    weekdays,
    year,
  };
}
