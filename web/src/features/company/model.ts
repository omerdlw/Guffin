import type { FeaturedMovie } from "@/infrastructure/tmdb/model";

export const COMPANY_ICON = "solar:buildings-2-bold";

export const COMPANY_SORTS = [
  { key: "primary_release_date.desc", label: "Newest" },
  { key: "popularity.desc", label: "Popular" },
  { key: "primary_release_date.asc", label: "Oldest" },
] as const;

export const COMPANY_DEFAULT_SORT: CompanySort = "primary_release_date.desc";

export type CompanySort = (typeof COMPANY_SORTS)[number]["key"];

export type CompanyShelfKey = "popular" | "rated" | "upcoming" | "classics";

export interface CompanyShelf {
  films: CompanyFilm[];
  key: CompanyShelfKey;
  title: string;
}

export interface CompanyShelves {
  backdrop: string | null;
  catalogue: CompanyPage;
  shelves: CompanyShelf[];
  since: number | null;
}

export interface CompanyFilm {
  backdropPath: string | null;
  id: number;
  overview: string | null;
  posterPath: string | null;
  releaseYear: number | null;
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

export interface CompanyPage {
  films: CompanyFilm[];
  page: number;
  totalPages: number;
  totalResults: number;
}

export function parseCompanyId(raw: string): number | null {
  return /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null;
}
