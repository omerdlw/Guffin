import type { z } from "zod";
import type {
  companyDetailsSchema,
  featuredMoviePageSchema,
  movieDetailsSchema,
  movieImagesSchema,
  movieSearchPageSchema,
  personDetailsSchema,
  personSearchPageSchema,
  seasonDetailsSchema,
  seriesDetailsSchema,
  seriesFactsSchema,
  seriesSearchPageSchema,
} from "@/server/tmdb/schemas";

interface TmdbLogo {
  aspect: number;
  mono: boolean;
  path: string;
}

const isVector = (path: string) => path.toLowerCase().endsWith(".svg");

export function pickLogo(
  logos: readonly {
    aspectRatio: number;
    filePath: string;
    language: string | null;
    voteAverage: number;
  }[],
): TmdbLogo | null {
  const best = logos
    .filter((logo) => logo.language === "en" || logo.language === null)
    .toSorted(
      (a, b) =>
        Number(b.language === "en") - Number(a.language === "en") ||
        b.voteAverage - a.voteAverage,
    )[0];
  return best
    ? {
        aspect: best.aspectRatio,
        mono: isVector(best.filePath),
        path: best.filePath,
      }
    : null;
}

export type LogoInk = "own" | "dark" | "plate";

export const TMDB_API_BASE_URL = "https://api.themoviedb.org/3";
export const TMDB_WEBSITE_URL = "https://www.themoviedb.org";
export const TMDB_IMAGE_BASE_URL = "https://image.tmdb.org/t/p";

export const TMDB_DEFAULT_LANGUAGE = "en-US";

export const TMDB_TIMEOUT_MS = 8_000;
export const TMDB_AWARDS_TIMEOUT_MS = 10_000;

export const TMDB_RETRY = Object.freeze({
  maxRetries: 2,
  baseDelayMs: 250,
  maxDelayMs: 2_000,
  maxRetryAfterMs: 5_000,
});

export const TMDB_REVALIDATE = Object.freeze({
  movie: 60 * 60 * 6,
  keywords: 60 * 60 * 24 * 7,
  person: 60 * 60 * 6,
  company: 60 * 60 * 24,
  awards: 60 * 60 * 24,
  search: 60 * 60,
  feed: 60 * 30,
});

export const TMDB_SEARCH_LIMITS = Object.freeze({
  maxQueryLength: 100,
  maxPage: 500,
});

export const GENRE = Object.freeze({
  action: 28,
  adventure: 12,
  animation: 16,
  comedy: 35,
  crime: 80,
  documentary: 99,
  drama: 18,
  family: 10751,
  fantasy: 14,
  horror: 27,
  mystery: 9648,
  romance: 10749,
  scienceFiction: 878,
  thriller: 53,
  tvMovie: 10770,
  war: 10752,
  western: 37,
  news: 10763,
  reality: 10764,
  soap: 10766,
  talk: 10767,
});

export const GENRE_NAMES: Record<number, string> = {
  12: "Adventure",
  14: "Fantasy",
  16: "Animation",
  18: "Drama",
  27: "Horror",
  28: "Action",
  35: "Comedy",
  36: "History",
  37: "Western",
  53: "Thriller",
  80: "Crime",
  99: "Documentary",
  878: "Science Fiction",
  9648: "Mystery",
  10402: "Music",
  10749: "Romance",
  10751: "Family",
  10752: "War",
  10770: "TV Movie",
};

export const TMDB_CACHE_TAG = "tmdb";

export const tmdbCacheTag = (...parts: (string | number)[]) =>
  [TMDB_CACHE_TAG, ...parts].join(":");

const TMDB_IMAGE_SIZES = {
  backdrop: ["w300", "w780", "w1280", "original"],
  logo: ["w45", "w92", "w154", "w185", "w300", "w500", "original"],
  poster: ["w92", "w154", "w185", "w342", "w500", "w780", "original"],
  profile: ["w45", "w185", "h632", "original"],
} as const;

type TmdbImageSizes = {
  [K in keyof typeof TMDB_IMAGE_SIZES]: (typeof TMDB_IMAGE_SIZES)[K][number];
};

export type TmdbImageKind = keyof TmdbImageSizes;

const ORIGINAL_WIDTH: Record<TmdbImageKind, number> = {
  backdrop: 3840,
  logo: 1000,
  poster: 2000,
  profile: 2000,
};

const HEIGHT_SIZE_WIDTH: Partial<Record<string, number>> = { h632: 421 };

const IMAGE_PATH = /^\/[A-Za-z0-9_-]+\.(?:jpe?g|png|webp|svg)$/;

const IMAGE_URL = new RegExp(
  `^${TMDB_IMAGE_BASE_URL.replaceAll(".", "\\.")}/[a-z0-9]+(/[A-Za-z0-9_-]+\\.(?:jpe?g|png|webp|svg))$`,
);

export function isTmdbImagePath(value: unknown): value is string {
  return typeof value === "string" && IMAGE_PATH.test(value);
}

export function tmdbImageUrl<K extends TmdbImageKind>(
  _kind: K,
  path: string | null | undefined,
  size: TmdbImageSizes[K],
): string | null {
  if (!path || !IMAGE_PATH.test(path)) return null;
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}

function sizeWidth(kind: TmdbImageKind, size: string): number | null {
  const match = /^w(\d+)$/.exec(size);
  if (match) return Number(match[1]);
  if (size === "original") return ORIGINAL_WIDTH[kind];
  return HEIGHT_SIZE_WIDTH[size] ?? null;
}

export function tmdbImageSrcSet<K extends TmdbImageKind>(
  kind: K,
  path: string | null | undefined,
  sizes: readonly TmdbImageSizes[K][],
): string | null {
  const entries: string[] = [];
  for (const size of sizes) {
    const width = sizeWidth(kind, size);
    const url = tmdbImageUrl(kind, path, size);
    if (width && url) entries.push(`${url} ${width}w`);
  }
  return entries.length > 0 ? entries.join(", ") : null;
}

export function tmdbImagePathOf(url: string): string | null {
  return IMAGE_URL.exec(url)?.[1] ?? null;
}

export function tmdbFit(
  kind: TmdbImageKind,
  url: string,
  pixels: number,
): string {
  const path = tmdbImagePathOf(url);
  if (!path) return url;
  const size =
    TMDB_IMAGE_SIZES[kind].find(
      (candidate) => (sizeWidth(kind, candidate) ?? 0) >= pixels,
    ) ?? "original";
  return `${TMDB_IMAGE_BASE_URL}/${size}${path}`;
}

export function tmdbUrlSrcSet<K extends TmdbImageKind>(
  kind: K,
  url: string,
  sizes: readonly TmdbImageSizes[K][],
): string | null {
  return tmdbImageSrcSet(kind, tmdbImagePathOf(url), sizes);
}

export type MovieDetails = z.output<typeof movieDetailsSchema>;
export type SeasonDetails = z.output<typeof seasonDetailsSchema>;
export type SeriesDetails = z.output<typeof seriesDetailsSchema>;
export type SeriesSearchPage = z.output<typeof seriesSearchPageSchema>;
export type SeriesFacts = z.output<typeof seriesFactsSchema>;
export type MovieSearchPage = z.output<typeof movieSearchPageSchema>;

export type FeaturedMoviePage = z.output<typeof featuredMoviePageSchema>;
export type FeaturedMovie = FeaturedMoviePage["results"][number];

export type CompanyDetails = z.output<typeof companyDetailsSchema>;

export type PersonSearchPage = z.output<typeof personSearchPageSchema>;

export type PersonDetails = z.output<typeof personDetailsSchema>;
export type PersonCastCredit = PersonDetails["credits"]["cast"][number];
export type PersonCrewCredit = PersonDetails["credits"]["crew"][number];
export type PersonSeriesCastCredit =
  PersonDetails["seriesCredits"]["cast"][number];
export type PersonSeriesCrewCredit =
  PersonDetails["seriesCredits"]["crew"][number];
export type PersonImage = PersonDetails["images"]["profiles"][number];
export type PersonExternalIds = PersonDetails["externalIds"];

export type MovieImage = MovieDetails["images"]["posters"][number];
export type MovieImages = z.output<typeof movieImagesSchema>;
export type MovieVideo = MovieDetails["videos"][number];
export type MovieKeyword = MovieDetails["keywords"][number];

export interface AwardRecipient {
  id: number;
  name: string;
  profilePath: string | null;
}

export interface Award {
  category: string;
  ceremony: string;
  posterPath: string | null;
  project: string | null;
  projectId: number | null;
  recipients: AwardRecipient[];
  won: boolean;
  year: string | null;
}

export interface AwardOrganization {
  awards: Award[];
  id: string;
  logoPath: string | null;
  title: string;
}

export interface Awards {
  nominations: number;
  organizations: AwardOrganization[];
  wins: number;
}
