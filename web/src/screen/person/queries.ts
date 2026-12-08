import "server-only";
import { cache } from "react";
import { err, type Result } from "@omerdlw/base-framework/result";
import { getTmdbTransport } from "@/server/tmdb/client";
import {
  type PersonDetails,
  type PersonSearchPage,
  TMDB_DEFAULT_LANGUAGE,
  TMDB_REVALIDATE,
  tmdbCacheTag,
} from "@/lib/tmdb";
import {
  personDetailsSchema,
  personSearchPageSchema,
} from "@/server/tmdb/schemas";
import {
  checkLanguage,
  checkSearchInput,
  isTmdbId,
  type TmdbError,
  tmdbErrors,
  type TmdbTransport,
} from "@/server/tmdb/transport";

interface PersonDetailsOptions {
  language?: string;
  signal?: AbortSignal;
}

interface PersonSearchOptions extends PersonDetailsOptions {
  page?: number;
}

const APPENDED_RESOURCES = [
  "movie_credits",
  "tv_credits",
  "images",
  "external_ids",
].join(",");

interface PeopleApi {
  getDetails(
    id: number,
    options?: PersonDetailsOptions,
  ): Promise<Result<PersonDetails, TmdbError>>;
  search(
    query: string,
    options?: PersonSearchOptions,
  ): Promise<Result<PersonSearchPage, TmdbError>>;
}

function createPeopleApi(transport: TmdbTransport): PeopleApi {
  return {
    async getDetails(id, { language = TMDB_DEFAULT_LANGUAGE, signal } = {}) {
      if (!isTmdbId(id)) {
        return err(
          tmdbErrors.invalidRequest("Person id must be a positive integer"),
        );
      }
      const languageError = checkLanguage(language);
      if (languageError) return err(languageError);

      return transport.request({
        path: `/person/${id}`,
        query: { language, append_to_response: APPENDED_RESOURCES },
        schema: personDetailsSchema,
        revalidate: TMDB_REVALIDATE.person,
        tags: [tmdbCacheTag("person", id)],
        signal,
      });
    },

    async search(
      query,
      { language = TMDB_DEFAULT_LANGUAGE, page = 1, signal } = {},
    ) {
      const checked = checkSearchInput(query, page, language);
      if ("error" in checked) return err(checked.error);

      return transport.request({
        path: "/search/person",
        query: {
          query: checked.query,
          language,
          page,
          include_adult: false,
        },
        schema: personSearchPageSchema,
        revalidate: TMDB_REVALIDATE.search,
        signal,
      });
    },
  };
}

let api: PeopleApi | undefined;

const people = () => (api ??= createPeopleApi(getTmdbTransport()));

export const getPersonDetails = cache(
  (id: number, language?: PersonDetailsOptions["language"]) =>
    people().getDetails(id, { language }),
);

export function searchPeople(query: string, options?: PersonSearchOptions) {
  return people().search(query, options);
}
