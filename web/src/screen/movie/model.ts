import type { MovieDetails } from "@/lib/tmdb";
import { uniqueById } from "@/screen/detail/model";

export interface FilmStats {
  average: number | null;
  liked: number;
  listed: number;
  rated: number;
  ratings: number[];
  reviews: number;
  watched: number;
  watchlist: number;
}

export interface ProviderEntry {
  id: number;
  logoPath: string | null;
  name: string;
}

export interface RegionProviders {
  buy: ProviderEntry[];
  free: ProviderEntry[];
  link: string | null;
  rent: ProviderEntry[];
  stream: ProviderEntry[];
}

export type MovieArtwork = Pick<
  MovieDetails,
  "backdropPath" | "id" | "posterPath" | "title"
>;

export const artworkOf = ({
  backdropPath,
  id,
  posterPath,
  title,
}: MovieArtwork): MovieArtwork => ({ backdropPath, id, posterPath, title });

const MOVIE_MONEY_FORMAT = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  notation: "compact",
  style: "currency",
});

export const COLLECTION_ICONS = {
  like: { off: "solar:heart-linear", on: "solar:heart-bold" },
  watched: { off: "solar:eye-linear", on: "solar:eye-bold" },
  watchlist: { off: "solar:bookmark-linear", on: "solar:bookmark-bold" },
  diary: { off: "solar:notebook-linear", on: "solar:notebook-bold" },
  list: { off: "solar:list-plus-bold", on: "solar:list-check-bold" },
  providers: { off: "solar:tv-linear", on: "solar:tv-bold" },
  awards: { off: "solar:cup-star-linear", on: "solar:cup-star-bold" },
};

export const movieTitleWithYear = (movie: {
  releaseYear: number | null;
  title: string;
}): string =>
  movie.releaseYear ? `${movie.title} (${movie.releaseYear})` : movie.title;

export function parseMovieId(raw: string): number | null {
  return /^[1-9]\d{0,9}$/.test(raw) ? Number(raw) : null;
}

const MIN_REPORTED_MONEY = 10_000;

export function isReportedMoney(amount: number | null): amount is number {
  return amount !== null && amount >= MIN_REPORTED_MONEY;
}

export function formatMoney(amount: number | null): string | null {
  return amount ? MOVIE_MONEY_FORMAT.format(amount) : null;
}

export function getDirectors(movie: MovieDetails) {
  return uniqueById(movie.credits.crew.filter((c) => c.job === "Director"));
}

export function hasFilmStats(stats: FilmStats | null): stats is FilmStats {
  return stats !== null && stats.watched + stats.listed + stats.liked > 0;
}
