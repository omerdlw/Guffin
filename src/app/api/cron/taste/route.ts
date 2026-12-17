import { route } from "@/server/route";
import { admin } from "@/server/db/client";

export const dynamic = "force-dynamic";

export const POST = route(
  { caller: "cron", fallback: "Taste refresh failed", name: "Taste refresh" },
  async () => {
    const rebuilt = await admin().call("refresh_taste_neighbors", {});
    return { rebuilt: rebuilt ?? 0 };
  },
);
