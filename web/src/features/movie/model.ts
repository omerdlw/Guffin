import type { ModalContainerProps } from "@omerdlw/base-framework/modal";
import { headlineClass } from "@/ui/tokens";
import type { KnownTitle } from "@/features/person/credits";
import {
  type MovieDetails,
  type MovieImage,
  type MovieImages,
  tmdbImageUrl,
} from "@/infrastructure/tmdb/model";
import { readable } from "@/motion/webgl/gl";

export interface PersonEntry {
  id: number;
  name: string;
  profilePath: string | null;
  subtitle: string;
}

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

export interface CastModalProps<T> {
  close: (result?: unknown) => void;
  data: T;
  header: ModalContainerProps["header"];
}

export type PeopleModalData = {
  cast: PersonEntry[];
  crew: PersonEntry[];
  initialTab: "cast" | "crew";
};

export type VideoModalData = {
  key: string;
  name: string;
};

export type PeopleTab = "cast" | "crew";

export type KnownForMap = Record<
  PeopleTab,
  Record<number, readonly KnownTitle[]>
>;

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

export const MOVIE_FEATURED_PEOPLE = 5;

export const CAST_SEATS = [
  { order: 2, x: 0 },
  { order: 1, x: -27 },
  { order: 3, x: 27 },
  { order: 0, x: -42 },
  { order: 4, x: 42 },
] as const;

const MOVIE_MONEY_FORMAT = new Intl.NumberFormat("en-US", {
  currency: "USD",
  maximumFractionDigits: 1,
  minimumFractionDigits: 0,
  notation: "compact",
  style: "currency",
});

export const COLLECTION_MARKS = {
  like: "text-liked",
  watched: "text-watched",
  watchlist: "text-listed",
} as const;

export const COLLECTION_ICONS = {
  like: { off: "solar:heart-linear", on: "solar:heart-bold" },
  watched: { off: "solar:eye-linear", on: "solar:eye-bold" },
  watchlist: { off: "solar:bookmark-linear", on: "solar:bookmark-bold" },
  diary: { off: "solar:notebook-linear", on: "solar:notebook-bold" },
  list: { off: "solar:list-plus-bold", on: "solar:list-check-bold" },
  providers: { off: "solar:tv-linear", on: "solar:tv-bold" },
  awards: { off: "solar:cup-star-linear", on: "solar:cup-star-bold" },
};

export const TITLE_LIMITS = [26, 37, 49] as const;

export const movieTitleClass = (title: string) =>
  headlineClass(title, TITLE_LIMITS);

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

export function uniqueById<T extends { id: number }>(items: readonly T[]): T[] {
  const seen = new Set<number>();
  return items.filter((item) => !seen.has(item.id) && !!seen.add(item.id));
}

export function getDirectors(movie: MovieDetails) {
  return uniqueById(movie.credits.crew.filter((c) => c.job === "Director"));
}

const byVotes = (a: MovieImage, b: MovieImage) =>
  b.voteAverage - a.voteAverage || b.voteCount - a.voteCount;

export function getGalleryImages(images: MovieImages) {
  const clean = images.backdrops.filter((image) => !image.language);
  const lettered = images.backdrops.filter((image) => image.language);
  return [...clean.sort(byVotes), ...lettered.sort(byVotes)];
}

export function pickEntryBackdrop(
  movie: Pick<MovieDetails, "backdropPath" | "images">,
): string | null {
  const pool = movie.images.backdrops.filter((image) => !image.language);
  if (pool.length === 0) return movie.backdropPath;
  return pool[Math.floor(Math.random() * pool.length)]!.filePath;
}

export function getPosterImages(images: MovieImages) {
  return [...images.posters].sort(byVotes);
}

export const pathsOf = (images: readonly MovieImage[]) =>
  images.map((image) => image.filePath);

export function getVideoTypes(movie: Pick<MovieDetails, "videos">): string[] {
  return [
    ...new Set(
      movie.videos.filter((v) => v.site === "YouTube").map((v) => v.type),
    ),
  ];
}

export function movieSwatch(
  backdropPath: string | null,
  posterPath: string | null,
): string | null {
  return (
    tmdbImageUrl("backdrop", backdropPath, "w300") ??
    tmdbImageUrl("poster", posterPath, "w185")
  );
}

export const readableUrl = (src: string | null) => (src ? readable(src) : null);

export function hasFilmStats(stats: FilmStats | null): stats is FilmStats {
  return stats !== null && stats.watched + stats.listed + stats.liked > 0;
}

export function peopleTabs(
  cast: readonly PersonEntry[],
  crew: readonly PersonEntry[],
): { key: PeopleTab; label: string }[] {
  return [
    ...(cast.length ? [{ key: "cast" as const, label: "Cast" }] : []),
    ...(crew.length ? [{ key: "crew" as const, label: "Crew" }] : []),
  ];
}

export const CAST = {
  section: "relative z-11 flex w-full flex-col",
  stack: "cast-stack relative isolate z-1 flex w-full @container",
  seat: "cast-seat relative min-w-0 px-[0.5cqi] first:ps-0 last:pe-0",
  holder: "relative size-full",
  foot: "cast-foot",
  roll: "col-start-2 flex min-w-0 flex-wrap items-baseline justify-center gap-x-2.5 gap-y-1 text-center uppercase",
} as const;
