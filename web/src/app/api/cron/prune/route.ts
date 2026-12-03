import { sql } from "drizzle-orm";
import { route } from "@/features/auth/route";
import { admin } from "@/infrastructure/db/client";

export const dynamic = "force-dynamic";

export const POST = route(
  { caller: "cron", fallback: "Prune failed", name: "Scheduled prune" },
  async () => {
    const { call, db } = admin();
    const notifications = await db.execute<{ removed: number }>(
      sql`select private.prune_notifications() as removed`,
    );
    const account = await call("prune_account_data");
    return {
      account,
      notifications: notifications.rows[0]?.removed ?? 0,
    };
  },
);
