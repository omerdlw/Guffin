import { NextResponse } from "next/server";
import { z } from "zod";
import { route } from "@/server/route";
import { getBackdropPath } from "@/screen/person/credits";
import { parsePersonId } from "@/screen/person/model";
import { getPersonDetails } from "@/screen/person/queries";

const CACHE_CONTROL =
  "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";

async function personBackdrop(raw: string): Promise<string | null> {
  const id = parsePersonId(raw);
  const result = id === null ? null : await getPersonDetails(id);
  return result?.success ? getBackdropPath(result.data) : null;
}

export const GET = route(
  {
    limit: { perMinute: 120, scope: "picture" },
    query: z.object({ id: z.string().catch(""), kind: z.literal("person") }),
  },
  async ({ query }) =>
    NextResponse.json(
      { path: await personBackdrop(query.id) },
      { headers: { "Cache-Control": CACHE_CONTROL } },
    ),
);
