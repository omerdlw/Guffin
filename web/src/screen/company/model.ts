import type { FeaturedMovie, SeriesSearchPage } from "@/lib/tmdb";

export const COMPANY_ICON = "solar:buildings-2-bold";

export const COMPANY_SORTS = [
  { key: "primary_release_date.desc", label: "Newest" },
  { key: "popularity.desc", label: "Popular" },
  { key: "primary_release_date.asc", label: "Oldest" },
] as const;

export const COMPANY_DEFAULT_SORT: CompanySort = "primary_release_date.desc";

export const COMPANY_SCOPES = ["films", "series", "network"] as const;

export type CompanyScope = (typeof COMPANY_SCOPES)[number];

export const SCOPE_NOUNS: Record<
  CompanyScope,
  { many: string; one: string; title: string }
> = {
  films: { many: "Films", one: "Film", title: "All films" },
  network: { many: "Series", one: "Series", title: "All series" },
  series: { many: "Series", one: "Series", title: "All series" },
};

export type CompanySort = (typeof COMPANY_SORTS)[number]["key"];

export type CompanyShelfKey =
  "popular" | "rated" | "upcoming" | "classics" | "series";

export interface CompanyShelf {
  films: CompanyFilm[];
  key: CompanyShelfKey;
  title: string;
}

export interface CompanyShelves {
  backdrop: string | null;
  catalogue: CompanyPage;
  scopes: CompanyScope[];
  seriesTotal: number;
  shelves: CompanyShelf[];
  since: number | null;
}

export interface CompanyFilm {
  backdropPath: string | null;
  id: number;
  kind?: "movie" | "series";
  overview: string | null;
  posterPath: string | null;
  releaseYear: number | null;
  seasons?: number | null;
  title: string;
}

export const companyFilmOf = (movie: FeaturedMovie): CompanyFilm => ({
  backdropPath: movie.backdropPath,
  id: movie.id,
  overview: movie.overview,
  posterPath: movie.posterPath,
  releaseYear: movie.releaseYear,
  title: movie.title,
});

export const companySeriesOf = (
  series: SeriesSearchPage["results"][number],
  seasons: number | null = null,
): CompanyFilm => ({
  backdropPath: series.backdropPath,
  id: series.id,
  kind: "series",
  overview: series.overview,
  posterPath: series.posterPath,
  releaseYear: series.firstAirYear,
  seasons,
  title: series.title,
});

export interface CompanyPage {
  films: CompanyFilm[];
  page: number;
  totalPages: number;
  totalResults: number;
}

export function parseCompanyId(raw: string): number | null {
  return /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null;
}
