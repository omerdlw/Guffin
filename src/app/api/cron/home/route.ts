import { route } from "@/server/route";
import { admin } from "@/server/db/client";

export const dynamic = "force-dynamic";

export const POST = route(
  { caller: "cron", fallback: "Home refresh failed", name: "Home refresh" },
  async () => {
    await admin().call("refresh_home_pulse");
    return { refreshed: true };
  },
);
