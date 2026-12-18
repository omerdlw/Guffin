import { err, ok, type Result } from "@omerdlw/base-framework/result";
import type { z } from "zod";
import {
  type FeaturedMovie,
  type FeaturedMoviePage,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  featuredMoviePageSchema,
  foundMoviesSchema,
  watchProviderListSchema,
} from "./schemas";
import {
  checkLanguage,
  checkPage,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "./transport";

const MOVIE_LISTS = [
  "now_playing",
  "popular",
  "top_rated",
  "upcoming",
] as const;
export type MovieList = (typeof MOVIE_LISTS)[number];

const TRENDING_WINDOWS = ["day", "week"] as const;
export type TrendingWindow = (typeof TRENDING_WINDOWS)[number];

const DISCOVER_SORTS = [
  "popularity.desc",
  "vote_count.desc",
  "primary_release_date.desc",
  "primary_release_date.asc",
  "vote_average.desc",
] as const;
type DiscoverSort = (typeof DISCOVER_SORTS)[number];

const MIN_VOTES: Record<DiscoverSort, number> = {
  "popularity.desc": 150,
  "vote_count.desc": 0,
  "primary_release_date.desc": 40,
  "primary_release_date.asc": 300,
  "vote_average.desc": 1000,
};

const COMPANY_MIN_VOTES = 5;

const KEYWORD_MIN_VOTES = 40;

export interface ListOptions {
  language?: string;
  page?: number;
  signal?: AbortSignal;
}

export interface DiscoverOptions extends ListOptions {
  company?: number | null;
  genre?: number | null;
  keyword?: number | null;
  decade?: number | null;
  from?: string | null;
  to?: string | null;
  minRating?: number | null;
  minVotes?: number | null;
  provider?: number | null;
  region?: string | null;
  sort?: DiscoverSort;
}

export type WatchProviderList = z.output<typeof watchProviderListSchema>;

/** Streaming, free and ad-supported: where a title can be watched now. */
export const STREAMING_TYPES = "flatrate|free|ads";

const REGION = /^[A-Z]{2}$/;

/** Checks the filters both film and series discovery take. */
export function checkWatchFilters({
  minRating,
  provider,
  region,
}: {
  minRating: number | null;
  provider: number | null;
  region: string | null;
}): TmdbError | null {
  if (minRating !== null && !(minRating >= 0 && minRating <= 10)) {
    return tmdbErrors.invalidRequest("Rating must be between 0 and 10");
  }
  if (provider !== null && !isTmdbId(provider)) {
    return tmdbErrors.invalidRequest("Provider must be a TMDB id");
  }
  if (region !== null && !REGION.test(region)) {
    return tmdbErrors.invalidRequest("Region must be a country code");
  }
  if (provider !== null && region === null) {
    return tmdbErrors.invalidRequest("A provider needs a region");
  }
  return null;
}

/** The query a watch-provider and rating filter adds to a discover request. */
export function watchQuery({
  minRating,
  provider,
  region,
}: {
  minRating: number | null;
  provider: number | null;
  region: string | null;
}) {
  return {
    "vote_average.gte": minRating ?? undefined,
    watch_region: provider !== null ? (region ?? undefined) : undefined,
    with_watch_monetization_types:
      provider !== null ? STREAMING_TYPES : undefined,
    with_watch_providers: provider ?? undefined,
  };
}

export interface DiscoverApi {
  trending(
    window: TrendingWindow,
    options?: ListOptions,
  ): Promise<Result<FeaturedMoviePage, TmdbError>>;
  list(
    list: MovieList,
    options?: ListOptions,
  ): Promise<Result<FeaturedMoviePage, TmdbError>>;
  discover(
    options?: DiscoverOptions,
  ): Promise<Result<FeaturedMoviePage, TmdbError>>;
  findByImdb(
    imdbId: string,
    options?: ListOptions,
  ): Promise<Result<FeaturedMovie | null, TmdbError>>;
  watchProviders(
    media: "movie" | "tv",
    region: string,
    options?: ListOptions,
  ): Promise<Result<WatchProviderList, TmdbError>>;
}

const IMDB_ID = /^tt\d{7,9}$/;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export function createDiscoverApi(transport: TmdbTransport): DiscoverApi {
  return {
    async trending(
      window,
      { language = TMDB_DEFAULT_LANGUAGE, page = 1, signal } = {},
    ) {
      const invalid = checkLanguage(language) ?? checkPage(page);
      if (invalid) return err(invalid);
      if (!TRENDING_WINDOWS.includes(window)) {
        return err(tmdbErrors.invalidRequest(`Unknown window "${window}"`));
      }

      return transport.request({
        path: `/trending/movie/${window}`,
        query: { language, page },
        schema: featuredMoviePageSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

    async list(
      list,
      { language = TMDB_DEFAULT_LANGUAGE, page = 1, signal } = {},
    ) {
      const invalid = checkLanguage(language) ?? checkPage(page);
      if (invalid) return err(invalid);
      if (!MOVIE_LISTS.includes(list)) {
        return err(tmdbErrors.invalidRequest(`Unknown list "${list}"`));
      }

      return transport.request({
        path: `/movie/${list}`,
        query: { language, page, region: "US" },
        schema: featuredMoviePageSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

    async discover({
      company = null,
      decade = null,
      from = null,
      genre = null,
      keyword = null,
      language = TMDB_DEFAULT_LANGUAGE,
      minRating = null,
      minVotes = null,
      page = 1,
      provider = null,
      region = null,
      signal,
      sort = "popularity.desc",
      to = null,
    } = {}) {
      const invalid =
        checkLanguage(language) ??
        checkPage(page) ??
        checkWatchFilters({ minRating, provider, region });
      if (invalid) return err(invalid);
      if (!DISCOVER_SORTS.includes(sort)) {
        return err(tmdbErrors.invalidRequest(`Unknown sort "${sort}"`));
      }
      if (genre !== null && !Number.isSafeInteger(genre)) {
        return err(tmdbErrors.invalidRequest("Genre must be an integer"));
      }
      if (company !== null && !isTmdbId(company)) {
        return err(tmdbErrors.invalidRequest("Company must be a TMDB id"));
      }
      if (keyword !== null && !isTmdbId(keyword)) {
        return err(tmdbErrors.invalidRequest("Keyword must be a TMDB id"));
      }
      if (decade !== null && !Number.isSafeInteger(decade)) {
        return err(tmdbErrors.invalidRequest("Decade must be an integer"));
      }
      if (
        (from !== null && !ISO_DAY.test(from)) ||
        (to !== null && !ISO_DAY.test(to))
      ) {
        return err(tmdbErrors.invalidRequest("Dates must be YYYY-MM-DD"));
      }
      if (
        minVotes !== null &&
        !(Number.isSafeInteger(minVotes) && minVotes >= 0)
      ) {
        return err(tmdbErrors.invalidRequest("Votes must be a whole number"));
      }

      return transport.request({
        path: "/discover/movie",
        query: {
          language,
          page,
          include_adult: false,
          include_video: false,
          sort_by: sort,
          with_companies: company ?? undefined,
          with_genres: genre ?? undefined,
          with_keywords: keyword ?? undefined,
          "primary_release_date.gte":
            decade === null ? (from ?? undefined) : `${decade}-01-01`,
          "primary_release_date.lte":
            decade !== null
              ? `${decade + 9}-12-31`
              : (to ??
                (sort === "primary_release_date.desc"
                  ? new Date().toISOString().slice(0, 10)
                  : undefined)),
          "vote_count.gte":
            minVotes ??
            (company !== null
              ? COMPANY_MIN_VOTES
              : keyword !== null
                ? KEYWORD_MIN_VOTES
                : MIN_VOTES[sort]),
          ...watchQuery({ minRating, provider, region }),
        },
        schema: featuredMoviePageSchema,
        revalidate:
          keyword === null ? TMDB_REVALIDATE.feed : TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

    async findByImdb(
      imdbId,
      { language = TMDB_DEFAULT_LANGUAGE, signal } = {},
    ) {
      const invalid = checkLanguage(language);
      if (invalid) return err(invalid);
      if (!IMDB_ID.test(imdbId)) {
        return err(tmdbErrors.invalidRequest(`Not an IMDb id: "${imdbId}"`));
      }

      const found = await transport.request({
        path: `/find/${imdbId}`,
        query: { external_source: "imdb_id", language },
        schema: foundMoviesSchema,
        revalidate: TMDB_REVALIDATE.movie,
        signal,
      });
      return found.success ? ok(found.data[0] ?? null) : found;
    },

    async watchProviders(
      media,
      region,
      { language = TMDB_DEFAULT_LANGUAGE, signal } = {},
    ) {
      const invalid = checkLanguage(language);
      if (invalid) return err(invalid);
      if (media !== "movie" && media !== "tv") {
        return err(tmdbErrors.invalidRequest(`Unknown media "${media}"`));
      }
      if (!REGION.test(region)) {
        return err(tmdbErrors.invalidRequest("Region must be a country code"));
      }
      return transport.request({
        path: `/watch/providers/${media}`,
        query: { language, watch_region: region },
        schema: watchProviderListSchema,
        revalidate: TMDB_REVALIDATE.company,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },
  };
}
