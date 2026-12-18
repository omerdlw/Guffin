import "server-only";
import {
  discoverMovies,
  discoverSeries,
  getSeasonCounts,
  getWatchProviders,
} from "@/server/tmdb/client";
import type { SeriesDiscoverOptions } from "@/server/tmdb/series";
import { companyFilmOf, companySeriesOf } from "@/screen/company/model";
import type {
  ExploreFilters,
  ExploreKind,
  ExplorePage,
  ExploreSort,
  WatchPlatform,
} from "./model";

export const EXPLORE_MAX_PAGE = 500;

/** Platforms offered per region: the ones TMDB ranks first there. */
const PLATFORM_LIMIT = 24;

type FilmSort = NonNullable<Parameters<typeof discoverMovies>[0]>["sort"];

const FILM_SORTS: Record<ExploreSort, { minVotes: number; sort: FilmSort }> = {
  newest: { minVotes: 40, sort: "primary_release_date.desc" },
  popular: { minVotes: 100, sort: "popularity.desc" },
  rated: { minVotes: 300, sort: "vote_average.desc" },
};

const SERIES_SORTS: Record<
  ExploreSort,
  { minVotes: number; sort: NonNullable<SeriesDiscoverOptions["sort"]> }
> = {
  newest: { minVotes: 10, sort: "first_air_date.desc" },
  popular: { minVotes: 40, sort: "popularity.desc" },
  rated: { minVotes: 150, sort: "vote_average.desc" },
};

const EMPTY: ExplorePage = {
  films: [],
  page: 1,
  totalPages: 0,
  totalResults: 0,
};

const watch = ({ provider, rating, region }: ExploreFilters) => ({
  minRating: rating,
  provider: region ? provider : null,
  region: region && provider !== null ? region : null,
});

export async function readExplorePage(
  filters: ExploreFilters,
  page = 1,
): Promise<ExplorePage | null> {
  if (filters.kind === "series") {
    const { minVotes, sort } = SERIES_SORTS[filters.sort];
    const result = await discoverSeries({
      from: filters.decade === null ? null : `${filters.decade}-01-01`,
      genre: filters.genre,
      minVotes,
      page,
      sort,
      to:
        filters.decade === null ||
        filters.decade + 9 >= new Date().getUTCFullYear()
          ? null
          : `${filters.decade + 9}-12-31`,
      ...watch(filters),
    });
    if (!result.success) return null;
    const seasons = await getSeasonCounts(
      result.data.results.map((show) => show.id),
    );
    return {
      films: result.data.results.map((show) =>
        companySeriesOf(show, seasons[show.id] ?? null),
      ),
      page: result.data.page,
      totalPages: Math.min(result.data.totalPages, EXPLORE_MAX_PAGE),
      totalResults: result.data.totalResults,
    };
  }
  const { minVotes, sort } = FILM_SORTS[filters.sort];
  const result = await discoverMovies({
    decade: filters.decade,
    genre: filters.genre,
    minVotes,
    page,
    sort,
    ...watch(filters),
  });
  if (!result.success) return null;
  return {
    films: result.data.results.map(companyFilmOf),
    page: result.data.page,
    totalPages: Math.min(result.data.totalPages, EXPLORE_MAX_PAGE),
    totalResults: result.data.totalResults,
  };
}

export async function readFirstExplorePage(
  filters: ExploreFilters,
): Promise<ExplorePage> {
  return (await readExplorePage(filters)) ?? EMPTY;
}

export async function readWatchPlatforms(
  kind: ExploreKind,
  region: string,
): Promise<WatchPlatform[] | null> {
  const result = await getWatchProviders(
    kind === "series" ? "tv" : "movie",
    region,
  );
  if (!result.success) return null;
  return result.data.slice(0, PLATFORM_LIMIT).map((provider) => ({
    id: provider.providerId,
    logoPath: provider.logoPath,
    name: provider.name,
  }));
}
