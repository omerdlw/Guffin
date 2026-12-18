import { NextResponse } from "next/server";
import { UserError } from "@omerdlw/base-framework/utils";
import { z } from "zod";
import { route } from "@/server/route";
import { ID } from "@/server/action";
import { viewer } from "@/server/db/client";
import { isUuid } from "@/lib/http";
import { BAD_REQUEST } from "@/lib/result";
import {
  answerFollowRequest,
  countFollowRequests,
  getFollowPage,
  getFollowRequests,
  getFollowStatus,
} from "@/social/follows/queries";

function cursorTime(value: string | undefined): string | null {
  if (!value) return null;
  const time = Date.parse(value);
  return Number.isFinite(time) ? new Date(time).toISOString() : null;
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

    if (resource === "inbox-count") {
      return { count: user ? await countFollowRequests(session, user.id) : 0 };
    }

    if (resource === "requests" || resource === "inbox") {
      return { data: user ? await getFollowRequests(session, user.id) : [] };
    }

    if (resource === "followers" || resource === "following") {
      if (!targetUserId || !isUuid(targetUserId)) {
        return { data: [], next: null, total: 0 };
      }
      const page = await getFollowPage(session, {
        accountId: targetUserId,
        before,
        beforeId,
        direction: resource,
      });
      if (page) return page;
      return NextResponse.json(
        { error: "This account is private" },
        { status: 403 },
      );
    }

    if (!user || !followingId) return { status: null };
    return { status: await getFollowStatus(session, user.id, followingId) };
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
    const accept = body.action === "accept";
    const { requesterId } = body;
    await answerFollowRequest(viewer(user.id), user.id, requesterId, accept);
    return { status: accept ? "accepted" : null, success: true };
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
    await answerFollowRequest(viewer(user.id), user.id, followerId, false);
    return { status: null, success: true };
  },
);
