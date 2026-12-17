import { err, type Result } from "@omerdlw/base-framework/result";
import {
  type MovieDetails,
  type MovieImages,
  type MovieKeyword,
  type MovieSearchPage,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  movieDetailsSchema,
  movieImagesSchema,
  movieKeywordsSchema,
  movieSearchPageSchema,
} from "./schemas";
import {
  checkLanguage,
  checkSearchInput,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "./transport";

export interface MovieDetailsOptions {
  language?: string;
  signal?: AbortSignal;
}

export interface MovieSearchOptions extends MovieDetailsOptions {
  page?: number;
  year?: number;
}

const APPENDED_RESOURCES = [
  "credits",
  "images",
  "videos",
  "release_dates",
  "recommendations",
  "watch/providers",
  "external_ids",
  "keywords",
].join(",");

export interface MoviesApi {
  getDetails(
    id: number,
    options?: MovieDetailsOptions,
  ): Promise<Result<MovieDetails, TmdbError>>;
  getImages(
    id: number,
    options?: Pick<MovieDetailsOptions, "signal">,
  ): Promise<Result<MovieImages, TmdbError>>;
  getKeywords(
    id: number,
    options?: Pick<MovieDetailsOptions, "signal">,
  ): Promise<Result<MovieKeyword[], TmdbError>>;
  search(
    query: string,
    options?: MovieSearchOptions,
  ): Promise<Result<MovieSearchPage, TmdbError>>;
}

export function createMoviesApi(transport: TmdbTransport): MoviesApi {
  return {
    async getDetails(id, { language = TMDB_DEFAULT_LANGUAGE, signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Movie id must be a positive integer"),
        );
      }
      const languageError = checkLanguage(language);
      if (languageError) return err(languageError);

      return transport.request({
        path: `/movie/${id}`,
        query: {
          language,
          append_to_response: APPENDED_RESOURCES,
          include_image_language: `${language.slice(0, 2)},null`,
          include_video_language: `${language.slice(0, 2)},en,null`,
        },
        schema: movieDetailsSchema,
        revalidate: TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("movie", id)],
        signal,
      });
    },

    async getImages(id, { signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Movie id must be a positive integer"),
        );
      }
      return transport.request({
        path: `/movie/${id}/images`,
        schema: movieImagesSchema,
        revalidate: TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("movie", id)],
        signal,
      });
    },

    async getKeywords(id, { signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Movie id must be a positive integer"),
        );
      }
      return transport.request({
        path: `/movie/${id}/keywords`,
        schema: movieKeywordsSchema,
        revalidate: TMDB_REVALIDATE.keywords,
        tags: [tmdbCacheTag("movie", id)],
        signal,
      });
    },

    async search(
      query,
      { language = TMDB_DEFAULT_LANGUAGE, page = 1, signal, year } = {},
    ) {
      const checked = checkSearchInput(query, page, language);
      if ("error" in checked) return err(checked.error);

      return transport.request({
        path: "/search/movie",
        query: {
          query: checked.query,
          language,
          page,
          include_adult: false,
          ...(year ? { primary_release_year: year } : {}),
        },
        schema: movieSearchPageSchema,
        revalidate: TMDB_REVALIDATE.search,
        signal,
      });
    },
  };
}
