import { discoverMovies, getTmdbTransport } from "@/server/tmdb/client";
import {
  COMPANY_DEFAULT_SORT,
  companyFilmOf,
  type CompanyPage,
  type CompanyShelf,
  type CompanyShelfKey,
  type CompanyShelves,
  type CompanySort,
} from "@/screen/company/model";
import { cache } from "react";
import { err } from "@omerdlw/base-framework/result";
import { TMDB_REVALIDATE, tmdbCacheTag } from "@/lib/tmdb";
import { companyDetailsSchema } from "@/server/tmdb/schemas";
import { isTmdbId, tmdbErrors } from "@/server/tmdb/transport";

export const COMPANY_MAX_PAGE = 500;

const SHELF_MIN_FILMS = 4;
const CLASSIC_AGE = 30;

export async function readCompanyFilms(
  company: number,
  page: number,
  sort: CompanySort,
): Promise<CompanyPage | null> {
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

function shelfQueries(): Record<
  CompanyShelfKey,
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

const SHELF_ORDER: readonly CompanyShelfKey[] = [
  "popular",
  "upcoming",
  "rated",
  "classics",
];

export async function readCompanyShelves(
  company: number,
): Promise<CompanyShelves> {
  const queries = shelfQueries();
  const [rows, catalogue, oldest] = await Promise.all([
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
  ]);
  const shelves = rows.filter((row): row is CompanyShelf => row !== null);
  const lead = shelves
    .find((row) => row.key === "popular")
    ?.films.find((film) => film.backdropPath);

  return {
    backdrop: lead?.backdropPath ?? null,
    catalogue: catalogue ?? EMPTY,
    shelves,
    since: oldest.success
      ? (oldest.data.results.find((film) => film.releaseYear !== null)
          ?.releaseYear ?? null)
      : null,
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
