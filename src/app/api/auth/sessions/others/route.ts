import { and, eq, ne } from "drizzle-orm";
import { route } from "@/server/route";
import { admin } from "@/server/db/client";
import { authSessions } from "@/server/db/schema";

export const POST = route({ caller: "user" }, async ({ user }) => {
  await admin()
    .db.delete(authSessions)
    .where(
      and(
        eq(authSessions.userId, user.id),
        ne(authSessions.id, user.sessionId),
      ),
    );
  return { revoked: true };
});
