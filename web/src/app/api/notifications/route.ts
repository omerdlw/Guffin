import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { z } from "zod";
import { route } from "@/features/auth/route";
import { ID } from "@/features/auth/server";
import { viewer } from "@/infrastructure/db/client";
import { pickAll } from "@/infrastructure/db/pick";
import { accounts, notifications } from "@/infrastructure/db/schema";

const DONE = { success: true };

const LIMIT = z.coerce
  .number()
  .catch(50)
  .transform((limit) => Math.min(Math.max(1, limit || 50), 100));

const mine = (userId: string, where?: SQL) =>
  and(eq(notifications.userId, userId), where);

export const GET = route(
  {
    caller: "user",
    query: z.object({
      limitCount: LIMIT,
      resource: z.string().optional(),
    }),
  },
  async ({ query, user }) => {
    const { db } = viewer(user.id);

    if (query.resource === "unread-count") {
      const [row] = await db
        .select({ unread: count() })
        .from(notifications)
        .where(mine(user.id, eq(notifications.read, false)));
      return { data: row?.unread ?? 0 };
    }

    const data = await db
      .select({
        ...pickAll(notifications),
        actor: {
          id: accounts.id,
          avatar_url: accounts.avatarUrl,
          display_name: accounts.displayName,
          username: accounts.username,
        },
      })
      .from(notifications)
      .leftJoin(accounts, eq(accounts.id, notifications.actorId))
      .where(mine(user.id))
      .orderBy(desc(notifications.createdAt))
      .limit(query.limitCount);
    return { data };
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
    await viewer(user.id)
      .db.update(notifications)
      .set({ read: true, readAt: new Date().toISOString() })
      .where(
        mine(
          user.id,
          body.action === "mark-read"
            ? eq(notifications.id, body.notificationId)
            : eq(notifications.read, false),
        ),
      );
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
    await viewer(user.id)
      .db.delete(notifications)
      .where(
        mine(
          user.id,
          query.action === "delete"
            ? eq(notifications.id, query.notificationId)
            : undefined,
        ),
      );
    return DONE;
  },
);
