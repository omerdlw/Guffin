import { NextResponse } from "next/server";
import { UserError } from "@omerdlw/base-framework/utils";
import { and, count, desc, eq } from "drizzle-orm";
import { z } from "zod";
import { route } from "@/features/auth/route";
import { ID } from "@/features/auth/server";
import { pgErrorCode, viewer } from "@/infrastructure/db/client";
import { accountFollows, accounts } from "@/infrastructure/db/schema";
import { isUuid } from "@/shared/http";
import { BAD_REQUEST } from "@/shared/result";

const FOLLOW_PAGE_SIZE = 50;
const REQUESTS_LIMIT = 100;

function cursorTime(value: string | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
}

interface ProfileRow {
  avatar_url: string | null;
  display_name: string | null;
  username: string | null;
}

function toSocialUser(
  id: string,
  profile: ProfileRow | null | undefined,
  createdAt: string,
) {
  return {
    avatarUrl: profile?.avatar_url || null,
    createdAt,
    displayName: profile?.display_name || profile?.username || "Anonymous User",
    id,
    username: profile?.username || null,
  };
}

const MAYBE_ID = ID.optional().catch(undefined);

export const GET = route(
  {
    caller: "viewer",
    query: z.object({
      before: z.string().optional().transform(cursorTime),
      beforeId: MAYBE_ID,
      followingId: MAYBE_ID,
      resource: z.string().optional(),
      userId: z.string().optional(),
    }),
  },
  async ({ query, user }) => {
    const { before, beforeId, followingId, resource } = query;
    const targetUserId = query.userId || user?.id;
    const session = viewer(user?.id ?? null);
    const pendingForMe = user
      ? and(
          eq(accountFollows.followingId, user.id),
          eq(accountFollows.status, "pending"),
        )
      : undefined;

    if (resource === "inbox-count") {
      if (!user) return { count: 0 };
      const [row] = await session.db
        .select({ pending: count() })
        .from(accountFollows)
        .where(pendingForMe);
      return { count: row?.pending ?? 0 };
    }

    if (resource === "requests" || resource === "inbox") {
      if (!user) return { data: [] };
      const rows = await session.db
        .select({
          created_at: accountFollows.createdAt,
          follower: {
            id: accounts.id,
            avatar_url: accounts.avatarUrl,
            display_name: accounts.displayName,
            username: accounts.username,
          },
          follower_id: accountFollows.followerId,
        })
        .from(accountFollows)
        .leftJoin(accounts, eq(accounts.id, accountFollows.followerId))
        .where(pendingForMe)
        .orderBy(desc(accountFollows.createdAt))
        .limit(REQUESTS_LIMIT);

      return {
        data: rows.map((row) =>
          toSocialUser(row.follower_id, row.follower, row.created_at),
        ),
      };
    }

    if (resource === "followers" || resource === "following") {
      if (!targetUserId || !isUuid(targetUserId)) {
        return { data: [], next: null, total: 0 };
      }

      let rows;
      let counts;
      try {
        [rows, counts] = await Promise.all([
          session.call("get_account_follows", {
            p_account_id: targetUserId,
            p_before: before,
            p_before_id: beforeId ?? null,
            p_direction: resource,
            p_limit: FOLLOW_PAGE_SIZE,
          }),
          before
            ? null
            : session.call("get_account_follow_counts", {
                p_account_id: targetUserId,
              }),
        ]);
      } catch (error) {
        if (pgErrorCode(error) === "42501") {
          return NextResponse.json(
            { error: "This account is private" },
            { status: 403 },
          );
        }
        throw error;
      }

      const last =
        rows.length === FOLLOW_PAGE_SIZE ? rows[rows.length - 1] : null;
      const totals = counts?.[0];

      return {
        data: rows.map((row) => ({
          ...toSocialUser(row.account_id, row, row.followed_at),
          viewerStatus: row.viewer_status,
        })),
        next: last
          ? { before: last.followed_at, beforeId: last.follow_id }
          : null,
        total: totals
          ? resource === "followers"
            ? totals.followers_count
            : totals.following_count
          : null,
      };
    }

    if (!user || !followingId) return { status: null };
    const [data] = await session.db
      .select({ status: accountFollows.status })
      .from(accountFollows)
      .where(
        and(
          eq(accountFollows.followerId, user.id),
          eq(accountFollows.followingId, followingId),
        ),
      )
      .limit(1);
    return { status: data?.status || null };
  },
);

export const PATCH = route(
  {
    body: z.object({
      action: z.enum(["accept", "reject"]),
      requesterId: ID,
    }),
    caller: "user",
    limit: { perMinute: 60, scope: "social:follows:patch" },
  },
  async ({ body, user }) => {
    const { db } = viewer(user.id);
    const pendingRequest = and(
      eq(accountFollows.followingId, user.id),
      eq(accountFollows.followerId, body.requesterId),
    );
    if (body.action === "accept") {
      await db
        .update(accountFollows)
        .set({ status: "accepted" })
        .where(pendingRequest);
      return { status: "accepted", success: true };
    }
    await db.delete(accountFollows).where(pendingRequest);
    return { status: null, success: true };
  },
);

export const DELETE = route(
  {
    body: z.object({ followerId: ID }),
    caller: "user",
    limit: { perMinute: 45, scope: "social:follows:mutate" },
  },
  async ({ body: { followerId }, user }) => {
    if (followerId === user.id) throw new UserError(BAD_REQUEST, 400);
    await viewer(user.id)
      .db.delete(accountFollows)
      .where(
        and(
          eq(accountFollows.followingId, user.id),
          eq(accountFollows.followerId, followerId),
        ),
      );
    return { status: null, success: true };
  },
);
