import { route } from "@/server/route";
import { admin } from "@/server/db/client";

export const dynamic = "force-dynamic";

// Recomputes the stored home pulse. Slow on a large community, so it runs on
// its own schedule and the home page only ever reads the finished row.
export const POST = route(
  { caller: "cron", fallback: "Home refresh failed", name: "Home refresh" },
  async () => {
    await admin().call("refresh_home_pulse");
    return { refreshed: true };
  },
);
