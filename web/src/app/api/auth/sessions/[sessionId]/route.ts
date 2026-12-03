import { UserError } from "@omerdlw/base-framework/utils";
import { and, eq } from "drizzle-orm";
import { z } from "zod";
import { route } from "@/features/auth/route";
import { admin } from "@/infrastructure/db/client";
import { authSessions } from "@/infrastructure/db/schema";

export const DELETE = route(
  { caller: "user", params: z.object({ sessionId: z.string().min(1) }) },
  async ({ params: { sessionId }, user }) => {
    if (sessionId === user.sessionId) {
      throw new UserError("To sign out of this device, use Sign out", 400);
    }
    await admin()
      .db.delete(authSessions)
      .where(
        and(eq(authSessions.id, sessionId), eq(authSessions.userId, user.id)),
      );
    return { revoked: true };
  },
);
