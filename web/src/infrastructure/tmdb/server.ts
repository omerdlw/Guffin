import "server-only";
import { cache } from "react";
import { unstable_cache } from "next/cache";
import {
  AMBIENT_ANALYSIS_VERSION,
  AmbientDecoderMissingError,
  type AmbientPalette,
  extractAmbientPalette,
  sharpDecoder,
} from "@omerdlw/base-framework/ambient/server";
import { report } from "@omerdlw/base-framework/utils";
import { getTmdbConfig } from "@/infrastructure/env";
import { AMBIENT_ANALYSIS } from "@/shared/ambient";
import { type AwardsApi, createAwardsApi } from "./awards";
import {
  createDiscoverApi,
  type DiscoverApi,
  type DiscoverOptions,
  type ListOptions,
  type MovieList,
  type TrendingWindow,
} from "./discover";
import { type LogoInk, TMDB_IMAGE_BASE_URL, tmdbImageUrl } from "./model";
import {
  createMoviesApi,
  type MovieDetailsOptions,
  type MoviesApi,
  type MovieSearchOptions,
} from "./movies";
import {
  createPeopleApi,
  type PeopleApi,
  type PersonDetailsOptions,
  type PersonSearchOptions,
} from "./people";
import { createStudiosApi, type StudiosApi } from "./studios";
import { createTmdbTransport, type TmdbTransportOptions } from "./transport";

interface TmdbClient {
  awards: AwardsApi;
  discover: DiscoverApi;
  movies: MoviesApi;
  people: PeopleApi;
  studios: StudiosApi;
}

function createTmdbClient(options: TmdbTransportOptions): TmdbClient {
  const transport = createTmdbTransport(options);
  return {
    awards: createAwardsApi(options.onError),
    discover: createDiscoverApi(transport),
    movies: createMoviesApi(transport),
    people: createPeopleApi(transport),
    studios: createStudiosApi(transport),
  };
}

let client: TmdbClient | undefined;

function getTmdb(): TmdbClient {
  client ??= createTmdbClient({
    config: getTmdbConfig,
    onError: (error, path) => report(`TMDB ${path}`, error),
  });
  return client;
}

export const getMovieDetails = cache(
  (id: number, language?: MovieDetailsOptions["language"]) =>
    getTmdb().movies.getDetails(id, { language }),
);

export const getMovieImages = cache((id: number) =>
  getTmdb().movies.getImages(id),
);

export const getMovieKeywords = cache((id: number) =>
  getTmdb().movies.getKeywords(id),
);

export function searchMovies(query: string, options?: MovieSearchOptions) {
  return getTmdb().movies.search(query, options);
}

export const getPersonDetails = cache(
  (id: number, language?: PersonDetailsOptions["language"]) =>
    getTmdb().people.getDetails(id, { language }),
);

export const getPersonAwards = cache((id: number) =>
  getTmdb().awards.forPerson(id),
);

export const getMovieAwards = cache((id: number) =>
  getTmdb().awards.forMovie(id),
);

export function searchPeople(query: string, options?: PersonSearchOptions) {
  return getTmdb().people.search(query, options);
}

export const getCompany = cache((id: number) =>
  getTmdb().studios.getCompany(id),
);

export const getCollection = cache((id: number) =>
  getTmdb().studios.getCollection(id),
);

export function getTrendingMovies(
  window: TrendingWindow,
  options?: ListOptions,
) {
  return getTmdb().discover.trending(window, options);
}

export function getMovieList(list: MovieList, options?: ListOptions) {
  return getTmdb().discover.list(list, options);
}

export function discoverMovies(options?: DiscoverOptions) {
  return getTmdb().discover.discover(options);
}

export function findMovieByImdb(imdbId: string, options?: ListOptions) {
  return getTmdb().discover.findByImdb(imdbId, options);
}

const TMDB_PATH = /^\/[A-Za-z0-9._-]{1,200}$/;
const ISO_DATE = /^\d{4}-\d{2}-\d{2}$/;

export function movieSnapshot(movie: {
  backdropPath: string | null;
  genres: { id: number }[];
  originalTitle: string | null;
  posterPath: string | null;
  releaseDate: string | null;
  title: string;
  voteAverage?: number | null;
}) {
  const path = (value: string | null) =>
    value && TMDB_PATH.test(value) ? value : null;

  return {
    backdropPath: path(movie.backdropPath),
    payload: {
      genre_ids: movie.genres.map((genre) => genre.id),
      vote_average: movie.voteAverage ?? null,
    },
    posterPath: path(movie.posterPath),
    releaseDate:
      movie.releaseDate && ISO_DATE.test(movie.releaseDate)
        ? movie.releaseDate
        : null,
    title: (
      movie.title.trim() ||
      movie.originalTitle?.trim() ||
      "Untitled"
    ).slice(0, 300),
  };
}

const IMAGE_HOST = new URL(TMDB_IMAGE_BASE_URL).hostname;

const PALETTE_VERSION = `ambient-v${AMBIENT_ANALYSIS_VERSION}-${AMBIENT_ANALYSIS.ground}`;
const PALETTE_TIMEOUT_MS = 3_000;

class NoPalette extends Error {}

const paletteOf = unstable_cache(
  async (url: string): Promise<AmbientPalette> => {
    const palette = await extractAmbientPalette(url, {
      analysis: AMBIENT_ANALYSIS,
      allow: (target) =>
        target.protocol === "https:" && target.hostname === IMAGE_HOST,
      timeoutMs: PALETTE_TIMEOUT_MS,
    });
    if (!palette) throw new NoPalette(url);
    return palette;
  },
  [PALETTE_VERSION],
);

export async function getAmbientPalette(
  url: string | null,
): Promise<AmbientPalette | null> {
  if (!url) return null;
  try {
    return await paletteOf(url);
  } catch (error) {
    if (error instanceof AmbientDecoderMissingError) report("Ambient", error);
    return null;
  }
}

const LOGO_SAMPLE = 32;
const DARK_LUMA = 96;
const PLATE_COVER = 0.9;
const PLATE_LUMA = 160;

function inkOfPixels({ data }: { data: ArrayLike<number> }): LogoInk {
  let luma = 0;
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    if ((data[i + 3] ?? 0) < 128) continue;
    luma +=
      0.2126 * (data[i] ?? 0) +
      0.7152 * (data[i + 1] ?? 0) +
      0.0722 * (data[i + 2] ?? 0);
    count++;
  }
  if (count === 0) return "own";
  const mean = luma / count;
  const opaque = count / (data.length / 4) > PLATE_COVER;
  if (opaque && mean > PLATE_LUMA) return "plate";
  return mean < DARK_LUMA && !opaque ? "dark" : "own";
}

const logoInkOf = unstable_cache(
  async (path: string): Promise<LogoInk> => {
    const url = tmdbImageUrl("logo", path, "w92");
    if (!url) return "own";
    const response = await fetch(url, {
      signal: AbortSignal.timeout(PALETTE_TIMEOUT_MS),
    });
    if (!response.ok) return "own";
    const bytes = new Uint8Array(await response.arrayBuffer());
    return inkOfPixels(await sharpDecoder(bytes, LOGO_SAMPLE));
  },
  ["logo-ink-v2"],
);

export async function getLogoInk(path: string | null): Promise<LogoInk> {
  if (!path) return "own";
  try {
    return await logoInkOf(path);
  } catch (error) {
    if (error instanceof AmbientDecoderMissingError) report("LogoInk", error);
    return "own";
  }
}
