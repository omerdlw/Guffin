"use server";

import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  OFFSET,
  oneOf,
  pageLoader,
  TMDB_ID,
  writeAction,
} from "@/server/action";
import { pgErrorCode } from "@/server/db/client";
import { accountFavorites } from "@/server/db/schema";
import { type ActionResult, fail, ok } from "@/lib/result";
import {
  ACTIVITY_GROUPS,
  type CurrentAccount,
  FAVORITES_MAX,
  LIBRARY_SORTS,
} from "@/social/account/model";
import {
  getActivityPage,
  getLibraryPage,
  loadAccountPage,
  revalidateAccount,
  TITLE_FILTERS,
  updateAccount,
} from "@/social/account/queries";
import { revalidatePath } from "next/cache";

const ACCOUNT_SAVE_FAILED = "Couldn't save your profile. Please try again";

const FAVORITES_FULL = `You can pin up to ${FAVORITES_MAX} favorites. Unpin one first`;

const OPTIONAL_TEXT = z.string().nullable().optional();

export const updateAccountAction = writeAction(
  {
    fallback: ACCOUNT_SAVE_FAILED,
    input: [
      z.object({
        avatarUrl: OPTIONAL_TEXT,
        backgroundUrl: OPTIONAL_TEXT,
        bio: OPTIONAL_TEXT,
        displayName: z.string().optional(),
        isPrivate: z.union([z.boolean(), z.string()]).optional(),
        username: z.string().optional(),
      }),
    ],
    name: "Account update",
  },
  async (
    [input],
    { session, userId },
  ): Promise<ActionResult<{ account: CurrentAccount }>> => {
    const { account } = await updateAccount({ input, session, userId });
    if (!account) return fail(ACCOUNT_SAVE_FAILED);

    revalidateAccount(account.username);
    return ok({ account });
  },
);

export const setFavoriteAction = writeAction(
  {
    fallback: "Couldn't update your favorites. Please try again",
    input: [TMDB_ID, z.boolean()],
    name: "Favorite write",
  },
  async ([tmdbId, pinned], { session, userId }): Promise<ActionResult> => {
    const mine = eq(accountFavorites.accountId, userId);
    if (!pinned) {
      await session.db
        .delete(accountFavorites)
        .where(and(mine, eq(accountFavorites.tmdbId, tmdbId)));
      return ok();
    }

    const rows = await session.db
      .select({
        position: accountFavorites.position,
        tmdbId: accountFavorites.tmdbId,
      })
      .from(accountFavorites)
      .where(mine);
    if (rows.some((row) => row.tmdbId === tmdbId)) return ok();
    if (rows.length >= FAVORITES_MAX) {
      return fail(FAVORITES_FULL);
    }

    const used = new Set(rows.map((row) => row.position));
    const position = Array.from(
      { length: FAVORITES_MAX },
      (_, index) => index + 1,
    ).find((slot) => !used.has(slot));
    if (!position) return fail(FAVORITES_FULL);

    try {
      await session.db.insert(accountFavorites).values({
        accountId: userId,
        position,
        tmdbId,
      });
    } catch (error) {
      if (pgErrorCode(error) === "23503") {
        return fail("Like this movie to pin it");
      }
      throw error;
    }
    return ok();
  },
);

export const loadActivityPage = pageLoader(
  z.object({
    group: oneOf(ACTIVITY_GROUPS, "all"),
    offset: OFFSET,
    username: z.string(),
  }),
  async ({ group, offset, username }) => {
    const { account, session } = await loadAccountPage(username);
    return getActivityPage({ account, group, offset, session });
  },
);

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

export async function resetRouterCache(): Promise<void> {
  revalidatePath("/", "layout");
}
