import {
  discoverMovies,
  discoverSeries,
  getSeasonCounts,
  getTmdbTransport,
} from "@/server/tmdb/client";
import type { SeriesDiscoverOptions } from "@/server/tmdb/series";
import {
  COMPANY_DEFAULT_SORT,
  companyFilmOf,
  type CompanyPage,
  type CompanyScope,
  companySeriesOf,
  type CompanyShelf,
  type CompanyShelfKey,
  type CompanyShelves,
  type CompanySort,
} from "@/screen/company/model";
import { cache } from "react";
import { err } from "@omerdlw/base-framework/result";
import { TMDB_REVALIDATE, tmdbCacheTag } from "@/lib/tmdb";
import {
  companyDetailsSchema,
  networkDetailsSchema,
} from "@/server/tmdb/schemas";
import { isTmdbId, tmdbErrors } from "@/server/tmdb/transport";

export const COMPANY_MAX_PAGE = 500;

const SHELF_MIN_FILMS = 4;
const CLASSIC_AGE = 30;

const SERIES_SORT: Record<CompanySort, SeriesDiscoverOptions["sort"]> = {
  "popularity.desc": "popularity.desc",
  "primary_release_date.asc": "first_air_date.asc",
  "primary_release_date.desc": "first_air_date.desc",
};

const owner = (scope: CompanyScope, id: number) =>
  scope === "network" ? { network: id } : { company: id };

async function readSeriesPage(
  options: SeriesDiscoverOptions,
): Promise<CompanyPage | null> {
  const result = await discoverSeries(options);
  if (!result.success) return null;
  const seasons = await getSeasonCounts(
    result.data.results.map((show) => show.id),
  );
  return {
    films: result.data.results.map((show) =>
      companySeriesOf(show, seasons[show.id] ?? null),
    ),
    page: result.data.page,
    totalPages: Math.min(result.data.totalPages, COMPANY_MAX_PAGE),
    totalResults: result.data.totalResults,
  };
}

export async function readCompanyFilms(
  company: number,
  page: number,
  sort: CompanySort,
  scope: CompanyScope = "films",
): Promise<CompanyPage | null> {
  if (scope !== "films") {
    return readSeriesPage({
      ...owner(scope, company),
      page,
      sort: SERIES_SORT[sort],
    });
  }
  const result = await discoverMovies({ company, page, sort });
  if (!result.success) return null;
  return {
    films: result.data.results.map(companyFilmOf),
    page: result.data.page,
    totalPages: Math.min(result.data.totalPages, COMPANY_MAX_PAGE),
    totalResults: result.data.totalResults,
  };
}

const EMPTY: CompanyPage = {
  films: [],
  page: 1,
  totalPages: 0,
  totalResults: 0,
};

type DiscoverOptions = NonNullable<Parameters<typeof discoverMovies>[0]>;

const day = (date: Date) => date.toISOString().slice(0, 10);

type FilmShelfKey = Exclude<CompanyShelfKey, "series">;

function shelfQueries(): Record<
  FilmShelfKey,
  { options: DiscoverOptions; title: string }
> {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  return {
    popular: {
      options: { minVotes: 300, sort: "popularity.desc" },
      title: "Most popular",
    },
    rated: {
      options: { minVotes: 300, sort: "vote_average.desc" },
      title: "Highest rated",
    },
    upcoming: {
      options: { from: day(tomorrow), minVotes: 0, sort: "popularity.desc" },
      title: "Coming soon",
    },
    classics: {
      options: {
        minVotes: 50,
        sort: "vote_count.desc",
        to: `${today.getUTCFullYear() - CLASSIC_AGE}-12-31`,
      },
      title: "Classics",
    },
  };
}

const SHELF_ORDER: readonly FilmShelfKey[] = [
  "popular",
  "upcoming",
  "rated",
  "classics",
];

function seriesShelfQueries(): Record<
  FilmShelfKey,
  { options: SeriesDiscoverOptions; title: string }
> {
  const today = new Date();
  const tomorrow = new Date(today.getTime() + 86_400_000);
  return {
    popular: {
      options: { minVotes: 100, sort: "popularity.desc" },
      title: "Most popular",
    },
    rated: {
      options: { minVotes: 300, sort: "vote_average.desc" },
      title: "Highest rated",
    },
    upcoming: {
      options: { from: day(tomorrow), minVotes: 0, sort: "popularity.desc" },
      title: "Coming soon",
    },
    classics: {
      options: {
        minVotes: 50,
        sort: "vote_count.desc",
        to: `${today.getUTCFullYear() - CLASSIC_AGE}-12-31`,
      },
      title: "Classics",
    },
  };
}

async function readSeriesShelves(
  scope: CompanyScope,
  id: number,
): Promise<CompanyShelf[]> {
  const queries = seriesShelfQueries();
  const rows = await Promise.all(
    SHELF_ORDER.map(async (key): Promise<CompanyShelf | null> => {
      const { options, title } = queries[key];
      const result = await discoverSeries({ ...options, ...owner(scope, id) });
      if (!result.success) return null;
      const seasons = await getSeasonCounts(
        result.data.results.map((show) => show.id),
      );
      const films = result.data.results.map((show) =>
        companySeriesOf(show, seasons[show.id] ?? null),
      );
      return films.length >= SHELF_MIN_FILMS ? { films, key, title } : null;
    }),
  );
  return rows.filter((row): row is CompanyShelf => row !== null);
}

async function readNetworkShelves(network: number): Promise<CompanyShelves> {
  const [shelves, catalogue, oldest] = await Promise.all([
    readSeriesShelves("network", network),
    readSeriesPage({
      network,
      sort: SERIES_SORT[COMPANY_DEFAULT_SORT],
    }),
    discoverSeries({ network, sort: "first_air_date.asc" }),
  ]);
  const lead = shelves
    .find((row) => row.key === "popular")
    ?.films.find((film) => film.backdropPath);

  return {
    backdrop: lead?.backdropPath ?? null,
    catalogue: catalogue ?? EMPTY,
    scopes: ["network"],
    seriesTotal: catalogue?.totalResults ?? 0,
    shelves,
    since: oldest.success
      ? (oldest.data.results.find((show) => show.firstAirYear !== null)
          ?.firstAirYear ?? null)
      : null,
  };
}

export async function readCompanyShelves(
  company: number,
  owner: "company" | "network" = "company",
): Promise<CompanyShelves> {
  if (owner === "network") return readNetworkShelves(company);
  const queries = shelfQueries();
  const [rows, catalogue, oldest, seriesShelves, seriesFirst, seriesOldest] =
    await Promise.all([
      Promise.all(
        SHELF_ORDER.map(async (key): Promise<CompanyShelf | null> => {
          const { options, title } = queries[key];
          const result = await discoverMovies({ ...options, company });
          if (!result.success) return null;
          const films = result.data.results.map(companyFilmOf);
          return films.length >= SHELF_MIN_FILMS ? { films, key, title } : null;
        }),
      ),
      readCompanyFilms(company, 1, COMPANY_DEFAULT_SORT),
      discoverMovies({ company, sort: "primary_release_date.asc" }),
      readSeriesShelves("series", company),
      readSeriesPage({
        company,
        sort: SERIES_SORT[COMPANY_DEFAULT_SORT],
      }),
      discoverSeries({ company, sort: "first_air_date.asc" }),
    ]);
  const shelves = rows.filter((row): row is CompanyShelf => row !== null);
  const popularSeries = seriesShelves.find((row) => row.key === "popular");
  const lead = shelves
    .find((row) => row.key === "popular")
    ?.films.find((film) => film.backdropPath);
  const filmCount = catalogue?.totalResults ?? 0;
  const seriesTotal = seriesFirst?.totalResults ?? 0;
  const scopes: CompanyScope[] = [
    ...(filmCount > 0 || seriesTotal === 0 ? (["films"] as const) : []),
    ...(seriesTotal > 0 ? (["series"] as const) : []),
  ];
  const startsWithSeries = scopes[0] === "series";
  const sinceFilm = oldest.success
    ? (oldest.data.results.find((film) => film.releaseYear !== null)
        ?.releaseYear ?? null)
    : null;
  const sinceSeries = seriesOldest.success
    ? (seriesOldest.data.results.find((show) => show.firstAirYear !== null)
        ?.firstAirYear ?? null)
    : null;
  const years = [sinceFilm, sinceSeries].filter(
    (year): year is number => year !== null,
  );

  return {
    backdrop:
      lead?.backdropPath ??
      popularSeries?.films.find((film) => film.backdropPath)?.backdropPath ??
      null,
    catalogue: (startsWithSeries ? seriesFirst : catalogue) ?? EMPTY,
    scopes,
    seriesTotal,
    shelves: [
      ...shelves,
      ...(popularSeries
        ? [{ ...popularSeries, key: "series" as const, title: "Series" }]
        : []),
    ],
    since: years.length > 0 ? Math.min(...years) : null,
  };
}

export const getCompany = cache(async (id: number) => {
  if (!isTmdbId(id)) {
    return err(
      tmdbErrors.invalidRequest("Company id must be a positive integer"),
    );
  }
  return getTmdbTransport().request({
    path: `/company/${id}`,
    schema: companyDetailsSchema,
    revalidate: TMDB_REVALIDATE.company,
    tags: [tmdbCacheTag("company", id)],
  });
});

export const getNetwork = cache(async (id: number) => {
  if (!isTmdbId(id)) {
    return err(
      tmdbErrors.invalidRequest("Network id must be a positive integer"),
    );
  }
  return getTmdbTransport().request({
    path: `/network/${id}`,
    schema: networkDetailsSchema,
    revalidate: TMDB_REVALIDATE.company,
    tags: [tmdbCacheTag("network", id)],
  });
});
