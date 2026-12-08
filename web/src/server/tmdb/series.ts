import { err, type Result } from "@omerdlw/base-framework/result";
import {
  type SeasonDetails,
  type SeriesDetails,
  type SeriesSearchPage,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  seasonDetailsSchema,
  seriesDetailsSchema,
  seriesSearchPageSchema,
} from "./schemas";
import {
  checkLanguage,
  checkSearchInput,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "./transport";

interface SeriesDetailsOptions {
  language?: string;
  signal?: AbortSignal;
}

export interface SeriesSearchOptions extends SeriesDetailsOptions {
  page?: number;
  year?: number;
}

const APPENDED_RESOURCES = [
  "credits",
  "images",
  "videos",
  "content_ratings",
  "recommendations",
].join(",");

export interface SeriesApi {
  getDetails(
    id: number,
    options?: SeriesDetailsOptions,
  ): Promise<Result<SeriesDetails, TmdbError>>;
  getSeason(
    id: number,
    number: number,
    options?: SeriesDetailsOptions,
  ): Promise<Result<SeasonDetails, TmdbError>>;
  search(
    query: string,
    options?: SeriesSearchOptions,
  ): Promise<Result<SeriesSearchPage, TmdbError>>;
}

export function createSeriesApi(transport: TmdbTransport): SeriesApi {
  return {
    async getDetails(id, { language = TMDB_DEFAULT_LANGUAGE, signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Series id must be a positive integer"),
        );
      }
      const languageError = checkLanguage(language);
      if (languageError) return err(languageError);

      return transport.request({
        path: `/tv/${id}`,
        query: {
          language,
          append_to_response: APPENDED_RESOURCES,
          include_image_language: `${language.slice(0, 2)},null`,
        },
        schema: seriesDetailsSchema,
        revalidate: TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("series", id)],
        signal,
      });
    },

    async getSeason(
      id,
      number,
      { language = TMDB_DEFAULT_LANGUAGE, signal } = {},
    ) {
      if (!isTmdbId(id) || !Number.isInteger(number) || number < 0) {
        return err(
          tmdbErrors.invalidRequest("Series or season number is invalid"),
        );
      }
      const languageError = checkLanguage(language);
      if (languageError) return err(languageError);

      return transport.request({
        path: `/tv/${id}/season/${number}`,
        query: { language, append_to_response: "credits" },
        schema: seasonDetailsSchema,
        revalidate: TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("series", id)],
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
        path: "/search/tv",
        query: {
          query: checked.query,
          language,
          page,
          include_adult: false,
          ...(year ? { first_air_date_year: year } : {}),
        },
        schema: seriesSearchPageSchema,
        revalidate: TMDB_REVALIDATE.search,
        signal,
      });
    },
  };
}
