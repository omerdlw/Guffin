"use server";

import "server-only";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import {
  OFFSET,
  pageLoader,
  readAction,
  TMDB_ID,
  writeAction,
} from "@/server/action";
import { pgErrorCode, type Session } from "@/server/db/client";
import {
  accountFavorites,
  accountSeriesFavorites,
  accountSettings,
} from "@/server/db/schema";
import { type ActionResult, fail, ok } from "@/lib/result";
import {
  ALERT_SETTINGS,
  type AlertSettings,
  type CurrentAccount,
  DEFAULT_ALERT_SETTINGS,
  FAVORITES_MAX,
} from "@/social/account/model";
import {
  getActivityPage,
  loadAccountPage,
  revalidateAccount,
  updateAccount,
} from "@/social/account/queries";
import { LINKS_MAX } from "@/social/account/links";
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
        links: z.array(z.string()).max(LINKS_MAX).optional(),
        location: OPTIONAL_TEXT,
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

type FavoriteTable = typeof accountFavorites | typeof accountSeriesFavorites;

async function writeFavorite({
  noun,
  pinned,
  session,
  table,
  tmdbId,
  userId,
}: {
  noun: string;
  pinned: boolean;
  session: Session;
  table: FavoriteTable;
  tmdbId: number;
  userId: string;
}): Promise<ActionResult> {
  const mine = eq(table.accountId, userId);
  if (!pinned) {
    await session.db.delete(table).where(and(mine, eq(table.tmdbId, tmdbId)));
    return ok();
  }

  const rows = await session.db
    .select({ position: table.position, tmdbId: table.tmdbId })
    .from(table)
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
    await session.db
      .insert(table)
      .values({ accountId: userId, position, tmdbId });
  } catch (error) {
    if (pgErrorCode(error) === "23503") {
      return fail(`Like this ${noun} to pin it`);
    }
    throw error;
  }
  return ok();
}

export const setFavoriteAction = writeAction(
  {
    fallback: "Couldn't update your favorites. Please try again",
    input: [TMDB_ID, z.boolean()],
    name: "Favorite write",
  },
  ([tmdbId, pinned], { session, userId }): Promise<ActionResult> =>
    writeFavorite({
      noun: "movie",
      pinned,
      session,
      table: accountFavorites,
      tmdbId,
      userId,
    }),
);

export const setSeriesFavoriteAction = writeAction(
  {
    fallback: "Couldn't update your favorites. Please try again",
    input: [TMDB_ID, z.boolean()],
    name: "Series favorite write",
  },
  ([tmdbId, pinned], { session, userId }): Promise<ActionResult> =>
    writeFavorite({
      noun: "series",
      pinned,
      session,
      table: accountSeriesFavorites,
      tmdbId,
      userId,
    }),
);

export const loadActivityPage = pageLoader(
  z.object({
    group: z.string().catch("all"),
    media: z.enum(["movies", "series"]).catch("movies"),
    offset: OFFSET,
    username: z.string(),
  }),
  async ({ group, media, offset, username }) => {
    const { account, session } = await loadAccountPage(username);
    return getActivityPage({ account, group, media, offset, session });
  },
);

export async function resetRouterCache(): Promise<void> {
  revalidatePath("/", "layout");
}

export const getAlertSettingsAction = readAction(
  {
    fallback: "Couldn't load your notification settings. Please try again",
    input: [],
    name: "Alert settings read",
  },
  async (
    _,
    { session, userId },
  ): Promise<ActionResult<{ settings: AlertSettings }>> => {
    if (!userId) return ok({ settings: DEFAULT_ALERT_SETTINGS });
    const [row] = await session.db
      .select({
        episodeAlerts: accountSettings.episodeAlerts,
        releaseAlerts: accountSettings.releaseAlerts,
        weeklyDigest: accountSettings.weeklyDigest,
      })
      .from(accountSettings)
      .where(eq(accountSettings.accountId, userId))
      .limit(1);
    return ok({ settings: row ?? DEFAULT_ALERT_SETTINGS });
  },
);

export const setAlertSettingAction = writeAction(
  {
    fallback: "Couldn't save that setting. Please try again",
    input: [
      z.enum(Object.keys(ALERT_SETTINGS) as [keyof typeof ALERT_SETTINGS]),
      z.boolean(),
    ],
    name: "Alert setting change",
  },
  async (
    [setting, on],
    { session, userId },
  ): Promise<ActionResult<{ on: boolean }>> => {
    const change: Partial<AlertSettings> & { updatedAt: string } = {
      updatedAt: new Date().toISOString(),
    };
    change[setting] = on;
    await session.db
      .insert(accountSettings)
      .values({ accountId: userId, ...change })
      .onConflictDoUpdate({ set: change, target: accountSettings.accountId });
    return ok({ on });
  },
);
