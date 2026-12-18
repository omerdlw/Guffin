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
import { getTmdbConfig } from "@/server/env";
import { AMBIENT_ANALYSIS } from "@/lib/site";
import { type AwardsApi, createAwardsApi } from "./awards";
import { createFeedApi, type FeedApi, type SeriesList } from "./feed";
import {
  createDiscoverApi,
  type DiscoverApi,
  type DiscoverOptions,
  type ListOptions,
  type MovieList,
  type TrendingWindow,
} from "./discover";
import {
  type LogoInk,
  pickLogo,
  TMDB_IMAGE_BASE_URL,
  tmdbImageUrl,
} from "@/lib/tmdb";
import {
  createMoviesApi,
  type MovieDetailsOptions,
  type MoviesApi,
  type MovieSearchOptions,
} from "./movies";
import {
  createSeriesApi,
  type SeriesApi,
  type SeriesDiscoverOptions,
  type SeriesSearchOptions,
} from "./series";
import {
  createTmdbTransport,
  type TmdbTransport,
  type TmdbTransportOptions,
} from "./transport";

interface TmdbClient {
  awards: AwardsApi;
  discover: DiscoverApi;
  feed: FeedApi;
  movies: MoviesApi;
  series: SeriesApi;
}

const transportOptions: TmdbTransportOptions = {
  config: getTmdbConfig,
  onError: (error, path) => report(`TMDB ${path}`, error),
};

let transport: TmdbTransport | undefined;

export function getTmdbTransport(): TmdbTransport {
  transport ??= createTmdbTransport(transportOptions);
  return transport;
}

function createTmdbClient(): TmdbClient {
  const transport = getTmdbTransport();
  return {
    awards: createAwardsApi(transportOptions.onError),
    discover: createDiscoverApi(transport),
    feed: createFeedApi(transport),
    movies: createMoviesApi(transport),
    series: createSeriesApi(transport),
  };
}

let client: TmdbClient | undefined;

function getTmdb(): TmdbClient {
  client ??= createTmdbClient();
  return client;
}

export const getMovieDetails = cache(
  (id: number, language?: MovieDetailsOptions["language"]) =>
    getTmdb().movies.getDetails(id, { language }),
);

export const getSeriesDetails = cache((id: number) =>
  getTmdb().series.getDetails(id),
);

export const getSeasonDetails = cache((id: number, number: number) =>
  getTmdb().series.getSeason(id, number),
);

export const getSeriesImages = cache((id: number) =>
  getTmdb().series.getImages(id),
);

export const getSeriesFacts = cache((id: number) =>
  getTmdb().series.getFacts(id),
);

export function discoverSeries(options?: SeriesDiscoverOptions) {
  return getTmdb().series.discover(options);
}

const SEASON_COUNT_LIMIT = 24;

export async function getSeasonCounts(
  ids: readonly number[],
  limit = SEASON_COUNT_LIMIT,
): Promise<Record<number, number>> {
  const found = await Promise.all(
    [...new Set(ids)].slice(0, limit).map(async (id) => {
      const result = await getSeriesFacts(id).catch(() => null);
      return result?.success && result.data.seasons > 0
        ? ([id, result.data.seasons] as const)
        : null;
    }),
  );
  return Object.fromEntries(found.filter((entry) => entry !== null));
}

const FILM_LOGO_LIMIT = 40;

export async function getFilmLogos(
  ids: readonly number[],
  limit = FILM_LOGO_LIMIT,
): Promise<Record<number, NonNullable<ReturnType<typeof pickLogo>>>> {
  const found = await Promise.all(
    [...new Set(ids)].slice(0, limit).map(async (id) => {
      const result = await getMovieImages(id).catch(() => null);
      const logo = result?.success ? pickLogo(result.data.logos) : null;
      return logo ? ([id, logo] as const) : null;
    }),
  );
  return Object.fromEntries(found.filter((entry) => entry !== null));
}

export function searchSeries(query: string, options?: SeriesSearchOptions) {
  return getTmdb().series.search(query, options);
}

export const getMovieImages = cache((id: number) =>
  getTmdb().movies.getImages(id),
);

export const getMovieKeywords = cache((id: number) =>
  getTmdb().movies.getKeywords(id),
);

export function searchMovies(query: string, options?: MovieSearchOptions) {
  return getTmdb().movies.search(query, options);
}

export const getPersonAwards = cache((id: number) =>
  getTmdb().awards.forPerson(id),
);

export const getSeriesAwards = cache((id: number) =>
  getTmdb().awards.forSeries(id),
);

export const getMovieAwards = cache((id: number) =>
  getTmdb().awards.forMovie(id),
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

export const getWatchProviders = cache(
  (media: "movie" | "tv", region: string) =>
    getTmdb().discover.watchProviders(media, region),
);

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

export function getSeriesList(list: SeriesList, options?: { page?: number }) {
  return getTmdb().feed.seriesList(list, options);
}

export function getTrendingSeries(options?: { page?: number }) {
  return getTmdb().feed.seriesTrending(options);
}

export function getSeriesAired(options: {
  from: string;
  page?: number;
  to: string;
}) {
  return getTmdb().feed.seriesAired(options);
}

export const getSeriesAiring = cache((id: number) =>
  getTmdb().feed.seriesAiring(id),
);

export const getTitleVideos = cache((media: "movie" | "series", id: number) =>
  getTmdb().feed.videos(media, id),
);
