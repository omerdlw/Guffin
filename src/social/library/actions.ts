"use server";

import "server-only";
import { z } from "zod";
import { OFFSET, oneOf, pageLoader } from "@/server/action";
import { loadAccountPage } from "@/social/account/queries";
import { LIBRARY_SORTS } from "./model";
import { getLibraryPage, TITLE_FILTERS } from "./queries";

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
    const { account, session } = await loadAccountPage(username);
    return getLibraryPage({
      accountId: account.id,
      filters,
      kind,
      offset,
      session,
    });
  },
);
