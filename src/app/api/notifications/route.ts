import { z } from "zod";
import { route } from "@/server/route";
import { ID } from "@/server/action";
import { viewer } from "@/server/db/client";
import {
  countUnread,
  deleteNotifications,
  getNotifications,
  markNotificationsRead,
} from "@/social/notifications/queries";

const DONE = { success: true };

const LIMIT = z.coerce
  .number()
  .catch(50)
  .transform((limit) => Math.min(Math.max(1, limit || 50), 100));

export const GET = route(
  {
    caller: "user",
    query: z.object({
      limitCount: LIMIT,
      resource: z.string().optional(),
    }),
  },
  async ({ query, user }) => {
    const session = viewer(user.id);
    if (query.resource === "unread-count") {
      return { data: await countUnread(session, user.id) };
    }
    return { data: await getNotifications(session, user.id, query.limitCount) };
  },
);

export const PATCH = route(
  {
    body: z.discriminatedUnion("action", [
      z.object({ action: z.literal("mark-read"), notificationId: ID }),
      z.object({ action: z.literal("mark-all-read") }),
    ]),
    caller: "user",
    limit: { perMinute: 60, scope: "notifications:patch" },
  },
  async ({ body, user }) => {
    const id = body.action === "mark-read" ? body.notificationId : null;
    await markNotificationsRead(viewer(user.id), user.id, id);
    return DONE;
  },
);

export const DELETE = route(
  {
    caller: "user",
    limit: { perMinute: 60, scope: "notifications:delete" },
    query: z.discriminatedUnion("action", [
      z.object({ action: z.literal("delete"), notificationId: ID }),
      z.object({ action: z.literal("delete-all") }),
    ]),
  },
  async ({ query, user }) => {
    const id = query.action === "delete" ? query.notificationId : null;
    await deleteNotifications(viewer(user.id), user.id, id);
    return DONE;
  },
);
