"use server";
import "server-only";
import { z } from "zod";
import { OFFSET, oneOf, pageLoader } from "@/features/auth/server";
import { loadProfile, TITLE_FILTERS } from "../queries";
import { LIBRARY_SORTS } from "./model";
import { getLibraryPage } from "./queries";

export const loadLibraryPage = pageLoader(
  z.object({
    filters: z.object({
      ...TITLE_FILTERS,
      sort: oneOf(LIBRARY_SORTS, "added_desc"),
    }),
    kind: z.enum(["likes", "watched", "watchlist"]),
    offset: OFFSET,
    username: z.string(),
  }),
  async ({ filters, kind, offset, username }) => {
    const { account, session } = await loadProfile(username);
    return getLibraryPage({
      accountId: account.id,
      filters,
      kind,
      offset,
      session,
    });
  },
);
