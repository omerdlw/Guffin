"use server";
import "server-only";
import { z } from "zod";
import {
  getViewerSession,
  ID,
  OFFSET,
  oneOf,
  pageLoader,
} from "@/features/auth/server";
import { loadProfile, TITLE_FILTERS } from "../queries";
import { ENTRY_SORTS, LIST_SORTS } from "./model";
import { getListEntries, getListsPage } from "./queries";

export const loadListsPage = pageLoader(
  z.object({
    offset: OFFSET,
    query: TITLE_FILTERS.query,
    sort: oneOf(LIST_SORTS, "updated"),
    username: z.string(),
  }),
  async ({ offset, query, sort, username }) => {
    const { account, session } = await loadProfile(username);
    return getListsPage({
      accountId: account.id,
      offset,
      query,
      session,
      sort,
    });
  },
);

export const loadListEntries = pageLoader(
  z.object({
    filters: z.object({
      ...TITLE_FILTERS,
      sort: oneOf(ENTRY_SORTS, "position"),
    }),
    listId: ID,
    offset: OFFSET,
  }),
  async ({ filters, listId, offset }) =>
    getListEntries({
      filters,
      listId,
      offset,
      session: await getViewerSession(),
    }),
);
