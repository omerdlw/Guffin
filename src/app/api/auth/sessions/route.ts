import { route } from "@/server/route";
import { listSessions } from "@/server/auth";

export const GET = route({ caller: "user" }, async ({ user }) => ({
  sessions: await listSessions(user),
}));
