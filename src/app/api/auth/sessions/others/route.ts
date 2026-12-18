import { route } from "@/server/route";
import { revokeOtherSessions } from "@/server/auth";

export const POST = route({ caller: "user" }, async ({ user }) => {
  await revokeOtherSessions(user);
  return { revoked: true };
});
