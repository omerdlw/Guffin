import { z } from "zod";
import { route } from "@/server/route";
import { viewer } from "@/server/db/client";
import { EXPORT_LISTS } from "@/social/letterboxd/model";
import { letterboxdCsv } from "@/social/letterboxd/queries";

export const GET = route(
  {
    caller: "user",
    limit: { perMinute: 10, scope: "letterboxd-export" },
    name: "Letterboxd export",
    query: z.object({
      list: z.enum(Object.keys(EXPORT_LISTS) as [keyof typeof EXPORT_LISTS]),
    }),
  },
  async ({ query: { list }, user }) =>
    new Response(await letterboxdCsv(viewer(user.id), user.id, list), {
      headers: {
        "Cache-Control": "private, no-store",
        "Content-Disposition": `attachment; filename="${EXPORT_LISTS[list].file}"`,
        "Content-Type": "text/csv; charset=utf-8",
      },
    }),
);
