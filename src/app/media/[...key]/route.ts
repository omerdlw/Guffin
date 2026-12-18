import { z } from "zod";
import { route } from "@/server/route";
import { MEDIA_CACHE, mediaBucket } from "@/server/media";
import { isMediaKey } from "@/social/account/media";

const notFound = () =>
  new Response("Not found", {
    headers: { "Cache-Control": "no-store" },
    status: 404,
  });

export const GET = route(
  {
    name: "Media",
    params: z.object({ key: z.array(z.string()).min(1) }),
  },
  async ({ params: { key } }) => {
    const path = key.join("/");
    if (!isMediaKey(path)) return notFound();
    const bucket = await mediaBucket();
    const object = await bucket?.get(path);
    if (!object) return notFound();
    return new Response(object.body, {
      headers: {
        "Cache-Control": MEDIA_CACHE,
        "Content-Length": String(object.size),
        "Content-Type":
          object.httpMetadata?.contentType ?? "application/octet-stream",
        ETag: object.httpEtag,
        "X-Content-Type-Options": "nosniff",
      },
    });
  },
);
