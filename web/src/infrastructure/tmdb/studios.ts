import { err, type Result } from "@omerdlw/base-framework/result";
import {
  type CollectionDetails,
  type CompanyDetails,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "./model";
import { collectionDetailsSchema, companyDetailsSchema } from "./schemas";
import {
  checkLanguage,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "./transport";

interface StudioOptions {
  language?: string;
  signal?: AbortSignal;
}

export interface StudiosApi {
  getCompany(
    id: number,
    options?: Pick<StudioOptions, "signal">,
  ): Promise<Result<CompanyDetails, TmdbError>>;
  getCollection(
    id: number,
    options?: StudioOptions,
  ): Promise<Result<CollectionDetails, TmdbError>>;
}

export function createStudiosApi(transport: TmdbTransport): StudiosApi {
  return {
    async getCompany(id, { signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Company id must be a positive integer"),
        );
      }
      return transport.request({
        path: `/company/${id}`,
        schema: companyDetailsSchema,
        revalidate: TMDB_REVALIDATE.company,
        tags: [tmdbCacheTag("company", id)],
        signal,
      });
    },

    async getCollection(id, { language = TMDB_DEFAULT_LANGUAGE, signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Collection id must be a positive integer"),
        );
      }
      const languageError = checkLanguage(language);
      if (languageError) return err(languageError);
      return transport.request({
        path: `/collection/${id}`,
        query: { language },
        schema: collectionDetailsSchema,
        revalidate: TMDB_REVALIDATE.movie,
        tags: [tmdbCacheTag("collection", id)],
        signal,
      });
    },
  };
}
