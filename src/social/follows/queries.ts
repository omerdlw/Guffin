import "server-only";
import { and, count, desc, eq } from "drizzle-orm";
import { pgErrorCode, type Session } from "@/server/db/client";
import { accountFollows, accounts } from "@/server/db/schema";

const FOLLOW_PAGE_SIZE = 50;

const REQUESTS_LIMIT = 100;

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

const pendingFor = (userId: string) =>
  and(
    eq(accountFollows.followingId, userId),
    eq(accountFollows.status, "pending"),
  );

export async function countFollowRequests(
  session: Session,
  userId: string,
): Promise<number> {
  const [row] = await session.db
    .select({ pending: count() })
    .from(accountFollows)
    .where(pendingFor(userId));
  return row?.pending ?? 0;
}

export async function getFollowRequests(session: Session, userId: string) {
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
    .where(pendingFor(userId))
    .orderBy(desc(accountFollows.createdAt))
    .limit(REQUESTS_LIMIT);
  return rows.map((row) =>
    toSocialUser(row.follower_id, row.follower, row.created_at),
  );
}

export async function getFollowPage(
  session: Session,
  {
    accountId,
    before,
    beforeId,
    direction,
  }: {
    accountId: string;
    before: string | null;
    beforeId: string | undefined;
    direction: "followers" | "following";
  },
) {
  let rows;
  let counts;
  try {
    [rows, counts] = await Promise.all([
      session.call("get_account_follows", {
        p_account_id: accountId,
        p_before: before,
        p_before_id: beforeId ?? null,
        p_direction: direction,
        p_limit: FOLLOW_PAGE_SIZE,
      }),
      before
        ? null
        : session.call("get_account_follow_counts", {
            p_account_id: accountId,
          }),
    ]);
  } catch (error) {
    if (pgErrorCode(error) === "42501") return null;
    throw error;
  }

  const last = rows.length === FOLLOW_PAGE_SIZE ? rows[rows.length - 1] : null;
  const totals = counts?.[0];

  return {
    data: rows.map((row) => ({
      ...toSocialUser(row.account_id, row, row.followed_at),
      viewerStatus: row.viewer_status,
    })),
    next: last ? { before: last.followed_at, beforeId: last.follow_id } : null,
    total: totals
      ? direction === "followers"
        ? totals.followers_count
        : totals.following_count
      : null,
  };
}

export async function getFollowStatus(
  session: Session,
  userId: string,
  followingId: string,
) {
  const [data] = await session.db
    .select({ status: accountFollows.status })
    .from(accountFollows)
    .where(
      and(
        eq(accountFollows.followerId, userId),
        eq(accountFollows.followingId, followingId),
      ),
    )
    .limit(1);
  return data?.status || null;
}

export async function answerFollowRequest(
  session: Session,
  userId: string,
  requesterId: string,
  accept: boolean,
): Promise<void> {
  const request = and(
    eq(accountFollows.followingId, userId),
    eq(accountFollows.followerId, requesterId),
  );
  if (accept) {
    await session.db
      .update(accountFollows)
      .set({ status: "accepted" })
      .where(request);
  } else {
    await session.db.delete(accountFollows).where(request);
  }
}
