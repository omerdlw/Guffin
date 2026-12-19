"use server";

import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  ID,
  OFFSET,
  oneOf,
  pageLoader,
  TMDB_ID,
  writeAction,
} from "@/server/action";
import { accountSeriesReviewLikes } from "@/server/db/schema";
import { type ActionResult, ok } from "@/lib/result";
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

export const setSeriesReviewLikeAction = writeAction(
  {
    fallback: "Couldn't update your like. Please try again",
    input: [ID, TMDB_ID, z.boolean()],
    name: "Series review like",
    perMinute: 60,
    scope: "review-change",
  },
  async (
    [authorId, tmdbId, liked],
    { session, userId },
  ): Promise<ActionResult> => {
    const likes = accountSeriesReviewLikes;
    if (liked) {
      await session.db
        .insert(likes)
        .values({ accountId: userId, authorId, tmdbId })
        .onConflictDoNothing();
    } else {
      await session.db
        .delete(likes)
        .where(
          and(
            eq(likes.authorId, authorId),
            eq(likes.tmdbId, tmdbId),
            eq(likes.accountId, userId),
          ),
        );
    }
    return ok();
  },
);
