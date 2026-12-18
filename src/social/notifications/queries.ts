import "server-only";
import { and, count, desc, eq, type SQL } from "drizzle-orm";
import { pickAll, type Session } from "@/server/db/client";
import { accounts, notifications } from "@/server/db/schema";

const mine = (userId: string, where?: SQL) =>
  and(eq(notifications.userId, userId), where);

export async function countUnread(
  session: Session,
  userId: string,
): Promise<number> {
  const [row] = await session.db
    .select({ unread: count() })
    .from(notifications)
    .where(mine(userId, eq(notifications.read, false)));
  return row?.unread ?? 0;
}

export function getNotifications(
  session: Session,
  userId: string,
  limit: number,
) {
  return session.db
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
    .where(mine(userId))
    .orderBy(desc(notifications.createdAt))
    .limit(limit);
}

export async function markNotificationsRead(
  session: Session,
  userId: string,
  notificationId: string | null,
): Promise<void> {
  await session.db
    .update(notifications)
    .set({ read: true, readAt: new Date().toISOString() })
    .where(
      mine(
        userId,
        notificationId
          ? eq(notifications.id, notificationId)
          : eq(notifications.read, false),
      ),
    );
}

export async function deleteNotifications(
  session: Session,
  userId: string,
  notificationId: string | null,
): Promise<void> {
  await session.db
    .delete(notifications)
    .where(
      mine(
        userId,
        notificationId ? eq(notifications.id, notificationId) : undefined,
      ),
    );
}
