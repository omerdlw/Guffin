import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/server/route";
import { getSeriesFacts } from "@/server/tmdb/client";
import { parseSeriesId } from "@/screen/series/model";

const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

export const GET = route(
  {
    limit: { perMinute: 120, scope: "picture" },
    query: z.object({ id: z.string().catch("") }),
  },
  async ({ query }) => {
    const id = parseSeriesId(query.id);
    const result = id === null ? null : await getSeriesFacts(id);
    return NextResponse.json(
      { facts: result?.success ? result.data : null },
      { headers: { "Cache-Control": CACHE_CONTROL } },
    );
  },
);
