import "server-only";
import type { SeriesSearchPage } from "@/lib/tmdb";
import {
  getSeriesAired,
  getSeriesAiring,
  getSeriesList,
  getTrendingSeries,
} from "@/server/tmdb/client";
import type { FreshEpisode, HomeTitle, ReturningShow } from "./model";

type Summary = SeriesSearchPage["results"][number];

const DAY_MS = 86_400_000;

const FRESH_DAYS = 7;
const FRESH_LOOKUPS = 30;
const FRESH_LIMIT = 20;

const RETURNING_DAYS = 150;
const RETURNING_LOOKUPS = 48;
const RETURNING_LIMIT = 20;
const HIATUS_DAYS = 28;

const SHELF_LIMIT = 20;

const PAGES = [1, 2, 3] as const;

/** Talk shows, news and soaps air all the time and say little. */
const DAILY_GENRES: ReadonlySet<number> = new Set([10767, 10763, 10766]);

export interface SeriesShelves {
  fresh: FreshEpisode[];
  returning: ReturningShow[];
  top: HomeTitle[];
  trending: HomeTitle[];
}

const resultsOf = (
  outcome: { success: true; data: SeriesSearchPage } | { success: false },
): Summary[] => (outcome.success ? outcome.data.results : []);

const toTitle = (series: Summary): HomeTitle => ({
  backdropPath: series.backdropPath,
  id: series.id,
  media: "series",
  posterPath: series.posterPath,
  title: series.title,
  year: series.firstAirYear,
});

const unique = (series: readonly Summary[]): Summary[] => {
  const seen = new Set<number>();
  return series.filter((item) => {
    if (
      seen.has(item.id) ||
      !item.posterPath ||
      item.genreIds.some((genre) => DAILY_GENRES.has(genre))
    ) {
      return false;
    }
    seen.add(item.id);
    return true;
  });
};

const daysBetween = (from: string, to: string) =>
  Math.round((Date.parse(to) - Date.parse(from)) / DAY_MS);

const shiftDay = (day: string, days: number) =>
  new Date(Date.parse(day) + days * DAY_MS).toISOString().slice(0, 10);

const inPages = async (
  load: (
    page: number,
  ) => Promise<{ success: true; data: SeriesSearchPage } | { success: false }>,
): Promise<Summary[]> =>
  (await Promise.all(PAGES.map(load))).flatMap(resultsOf);

/**
 * Everything the series half of home is made of: what aired this week, what
 * is coming back, what is trending and what has aged best.
 */
export async function getSeriesShelves(
  following: ReadonlySet<number>,
): Promise<SeriesShelves> {
  const now = new Date().toISOString().slice(0, 10);
  const [trending, today, week, onAir, upcoming, popular, topRated] =
    await Promise.all([
      inPages((page) => getTrendingSeries({ page })),
      inPages((page) => getSeriesList("airing_today", { page })),
      inPages((page) =>
        getSeriesAired({ from: shiftDay(now, -FRESH_DAYS), page, to: now }),
      ),
      inPages((page) => getSeriesList("on_the_air", { page })),
      inPages((page) =>
        getSeriesAired({
          from: shiftDay(now, 1),
          page,
          to: shiftDay(now, RETURNING_DAYS),
        }),
      ),
      inPages((page) => getSeriesList("popular", { page })),
      inPages((page) => getSeriesList("top_rated", { page })),
    ]);

  const byPopularity = (a: Summary, b: Summary) => b.popularity - a.popularity;
  const freshCandidates = unique([...today, ...week])
    .sort(byPopularity)
    .slice(0, FRESH_LOOKUPS);
  const returningCandidates = unique([
    ...upcoming.sort(byPopularity).slice(0, RETURNING_LOOKUPS),
    ...onAir,
    ...popular,
    ...trending,
  ]).slice(0, RETURNING_LOOKUPS);

  const lookups = await Promise.all(
    unique([...freshCandidates, ...returningCandidates]).map(
      async (series) => ({
        airing: await getSeriesAiring(series.id),
        series,
      }),
    ),
  );
  const airing = new Map(
    lookups.flatMap(({ airing, series }) =>
      airing.success ? [[series.id, { series, ...airing.data }] as const] : [],
    ),
  );

  const fresh: FreshEpisode[] = freshCandidates.flatMap((series) => {
    const info = airing.get(series.id)?.last;
    if (!info?.airDate) return [];
    const age = daysBetween(info.airDate, now);
    if (age < 0 || age > FRESH_DAYS) return [];
    return [
      {
        ...toTitle(series),
        airDate: info.airDate,
        episode: info.episode,
        following: following.has(series.id),
        name: info.name,
        season: info.season,
      },
    ];
  });
  fresh.sort(
    (a, b) =>
      Number(b.following) - Number(a.following) ||
      b.airDate.localeCompare(a.airDate),
  );

  const returning: ReturningShow[] = returningCandidates.flatMap((series) => {
    const info = airing.get(series.id);
    const next = info?.next;
    if (!info || !next?.airDate || next.airDate <= now) return [];
    if (info.status === "Ended" || info.status === "Canceled") return [];
    const gap = info.last?.airDate
      ? daysBetween(info.last.airDate, next.airDate)
      : Infinity;
    const kind: ReturningShow["kind"] | null =
      next.episode <= 1
        ? next.season <= 1
          ? "premiere"
          : "season"
        : gap >= HIATUS_DAYS
          ? "return"
          : null;
    if (!kind) return [];
    return [
      {
        ...toTitle(series),
        airDate: next.airDate,
        episode: next.episode,
        kind,
        season: next.season,
      },
    ];
  });
  returning.sort((a, b) => a.airDate.localeCompare(b.airDate));

  return {
    fresh: fresh.slice(0, FRESH_LIMIT),
    returning: returning.slice(0, RETURNING_LIMIT),
    top: unique(topRated).slice(0, SHELF_LIMIT).map(toTitle),
    trending: unique(trending).slice(0, SHELF_LIMIT).map(toTitle),
  };
}
