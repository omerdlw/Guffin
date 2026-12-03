import { and, desc, eq, gt } from "drizzle-orm";
import { route } from "@/features/auth/route";
import { admin } from "@/infrastructure/db/client";
import { authSessions } from "@/infrastructure/db/schema";

export const GET = route({ caller: "user" }, async ({ user }) => {
  const rows = await admin()
    .db.select({
      createdAt: authSessions.createdAt,
      id: authSessions.id,
      ipAddress: authSessions.ipAddress,
      updatedAt: authSessions.updatedAt,
      userAgent: authSessions.userAgent,
    })
    .from(authSessions)
    .where(
      and(
        eq(authSessions.userId, user.id),
        gt(authSessions.expiresAt, new Date()),
      ),
    )
    .orderBy(desc(authSessions.updatedAt));

  return {
    sessions: rows.map((session) => ({
      created_at: session.createdAt.toISOString(),
      ip_address: session.ipAddress,
      is_current: session.id === user.sessionId,
      last_seen_at: session.updatedAt.toISOString(),
      session_id: session.id,
      user_agent: session.userAgent,
    })),
  };
});
