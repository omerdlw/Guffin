import { UserError } from "@omerdlw/base-framework/utils";
import { z } from "zod";
import { route } from "@/server/route";
import { revokeSession } from "@/server/auth";

export const DELETE = route(
  { caller: "user", params: z.object({ sessionId: z.string().min(1) }) },
  async ({ params: { sessionId }, user }) => {
    if (sessionId === user.sessionId) {
      throw new UserError("To sign out of this device, use Sign out", 400);
    }
    await revokeSession(user.id, sessionId);
    return { revoked: true };
  },
);
