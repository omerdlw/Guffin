import { err, type Result } from "@omerdlw/base-framework/result";
import {
  type SeriesSearchPage,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  seriesAiringSchema,
  seriesSearchPageSchema,
  titleVideosSchema,
} from "./schemas";
import {
  checkLanguage,
  checkPage,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "./transport";
import type { z } from "zod";

const SERIES_LISTS = [
  "airing_today",
  "on_the_air",
  "popular",
  "top_rated",
] as const;
const ISO_DAY = /^\d{4}-\d{2}-\d{2}$/;

export type SeriesList = (typeof SERIES_LISTS)[number];

export type SeriesAiring = z.output<typeof seriesAiringSchema>;
export type TitleVideo = z.output<typeof titleVideosSchema>[number];

interface FeedOptions {
  page?: number;
  signal?: AbortSignal;
}

/** Talk shows, news and soaps air every day and would crowd out the rest. */
const DAILY_GENRES = "10767,10763,10766";

export interface SeriesAiredOptions extends FeedOptions {
  from: string;
  to: string;
}

export interface FeedApi {
  seriesAired(
    options: SeriesAiredOptions,
  ): Promise<Result<SeriesSearchPage, TmdbError>>;
  seriesAiring(id: number): Promise<Result<SeriesAiring, TmdbError>>;
  seriesList(
    list: SeriesList,
    options?: FeedOptions,
  ): Promise<Result<SeriesSearchPage, TmdbError>>;
  seriesTrending(
    options?: FeedOptions,
  ): Promise<Result<SeriesSearchPage, TmdbError>>;
  videos(
    media: "movie" | "series",
    id: number,
  ): Promise<Result<TitleVideo[], TmdbError>>;
}

/** Series shelves and trailers for the home page. */
export function createFeedApi(transport: TmdbTransport): FeedApi {
  const language = TMDB_DEFAULT_LANGUAGE;
  return {
    async seriesAired({ from, to, page = 1, signal }) {
      const invalid = checkLanguage(language) ?? checkPage(page);
      if (invalid) return err(invalid);
      if (!ISO_DAY.test(from) || !ISO_DAY.test(to)) {
        return err(tmdbErrors.invalidRequest("Dates must be YYYY-MM-DD"));
      }
      return transport.request({
        path: "/discover/tv",
        query: {
          language,
          page,
          include_adult: false,
          sort_by: "popularity.desc",
          "air_date.gte": from,
          "air_date.lte": to,
          without_genres: DAILY_GENRES,
        },
        schema: seriesSearchPageSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

    async seriesAiring(id) {
      if (!isTmdbId(id)) {
        return err(tmdbErrors.invalidRequest("Series id must be positive"));
      }
      return transport.request({
        path: `/tv/${id}`,
        query: { language },
        schema: seriesAiringSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("series", id)],
      });
    },

    async seriesList(list, { page = 1, signal } = {}) {
      const invalid = checkLanguage(language) ?? checkPage(page);
      if (invalid) return err(invalid);
      if (!SERIES_LISTS.includes(list)) {
        return err(tmdbErrors.invalidRequest(`Unknown list "${list}"`));
      }
      return transport.request({
        path: `/tv/${list}`,
        query: { language, page },
        schema: seriesSearchPageSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

    async seriesTrending({ page = 1, signal } = {}) {
      const invalid = checkLanguage(language) ?? checkPage(page);
      if (invalid) return err(invalid);
      return transport.request({
        path: "/trending/tv/week",
        query: { language, page },
        schema: seriesSearchPageSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag("discover")],
        signal,
      });
    },

    async videos(media, id) {
      if (!isTmdbId(id)) {
        return err(tmdbErrors.invalidRequest("Title id must be positive"));
      }
      return transport.request({
        path: `/${media === "series" ? "tv" : "movie"}/${id}/videos`,
        query: { language: "en-US" },
        schema: titleVideosSchema,
        revalidate: TMDB_REVALIDATE.feed,
        tags: [tmdbCacheTag(media === "series" ? "series" : "movie", id)],
      });
    },
  };
}
