import { route } from "@/server/route";
import {
  notifyEpisodes,
  notifyReleases,
  sendWeeklyDigests,
} from "@/server/alerts";

export const dynamic = "force-dynamic";

export const POST = route(
  { caller: "cron", fallback: "Alerts failed", name: "Scheduled alerts" },
  async () => {
    const releases = await notifyReleases();
    const episodes = await notifyEpisodes();
    const digests = await sendWeeklyDigests();
    return { digests, episodes, releases };
  },
);
