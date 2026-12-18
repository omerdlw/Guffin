import { err, type Result } from "@omerdlw/base-framework/result";
import {
  type MovieImages,
  type SeasonDetails,
  type SeriesDetails,
  type SeriesFacts,
  type SeriesSearchPage,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  seasonDetailsSchema,
  seriesDetailsSchema,
  seriesImagesSchema,
  seriesSearchPageSchema,
  seriesFactsSchema,
} from "./schemas";
import {
  checkLanguage,
  checkPage,
  checkSearchInput,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "./transport";
import { checkWatchFilters, watchQuery } from "./discover";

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
  "watch/providers",
].join(",");

const DISCOVER_SORTS = [
  "popularity.desc",
  "vote_count.desc",
  "first_air_date.desc",
  "first_air_date.asc",
  "vote_average.desc",
] as const;

export type SeriesDiscoverSort = (typeof DISCOVER_SORTS)[number];

export interface SeriesDiscoverOptions extends SeriesDetailsOptions {
  company?: number | null;
  from?: string | null;
  genre?: number | null;
  minRating?: number | null;
  minVotes?: number | null;
  network?: number | null;
  page?: number;
  provider?: number | null;
  region?: string | null;
  sort?: SeriesDiscoverSort;
  to?: string | null;
}

const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

const OWNER_MIN_VOTES = 5;

export interface SeriesApi {
  getImages(
    id: number,
    options?: Pick<SeriesDetailsOptions, "signal">,
  ): Promise<Result<MovieImages, TmdbError>>;
  getFacts(
    id: number,
    options?: Pick<SeriesDetailsOptions, "signal">,
  ): Promise<Result<SeriesFacts, TmdbError>>;
  discover(
    options?: SeriesDiscoverOptions,
  ): Promise<Result<SeriesSearchPage, TmdbError>>;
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
    async getImages(id, { signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Series id must be a positive integer"),
        );
      }
      return transport.request({
        path: `/tv/${id}/images`,
        schema: seriesImagesSchema,
        revalidate: TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("series", id)],
        signal,
      });
    },

    async getFacts(id, { signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Series id must be a positive integer"),
        );
      }
      return transport.request({
        path: `/tv/${id}`,
        schema: seriesFactsSchema,
        revalidate: TMDB_REVALIDATE.company,
        tags: [tmdbCacheTag("series", id)],
        signal,
      });
    },

    async discover({
      company = null,
      from = null,
      genre = null,
      language = TMDB_DEFAULT_LANGUAGE,
      minRating = null,
      minVotes = null,
      network = null,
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
      if (genre !== null && !Number.isSafeInteger(genre)) {
        return err(tmdbErrors.invalidRequest("Genre must be an integer"));
      }
      if (!DISCOVER_SORTS.includes(sort)) {
        return err(tmdbErrors.invalidRequest(`Unknown sort "${sort}"`));
      }
      if (company !== null && !isTmdbId(company)) {
        return err(tmdbErrors.invalidRequest("Company must be a TMDB id"));
      }
      if (network !== null && !isTmdbId(network)) {
        return err(tmdbErrors.invalidRequest("Network must be a TMDB id"));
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
        path: "/discover/tv",
        query: {
          language,
          page,
          include_adult: false,
          sort_by: sort,
          with_companies: company ?? undefined,
          with_genres: genre ?? undefined,
          with_networks: network ?? undefined,
          "first_air_date.gte": from ?? undefined,
          "first_air_date.lte":
            to ??
            (sort === "first_air_date.desc"
              ? new Date().toISOString().slice(0, 10)
              : undefined),
          "vote_count.gte": minVotes ?? OWNER_MIN_VOTES,
          ...watchQuery({ minRating, provider, region }),
        },
        schema: seriesSearchPageSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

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
          include_video_language: `${language.slice(0, 2)},en,null`,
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
