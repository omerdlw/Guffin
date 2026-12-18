import { eq } from "drizzle-orm";
import { UserError } from "@omerdlw/base-framework/utils";
import { z } from "zod";
import { route } from "@/server/route";
import { viewer } from "@/server/db/client";
import { accounts } from "@/server/db/schema";
import { MEDIA_CACHE, mediaBucket, sniffImage } from "@/server/media";
import {
  MEDIA_KIND_NAMES,
  MEDIA_KINDS,
  type MediaKind,
  mediaKeyOf,
  mediaUrl,
} from "@/social/account/media";

const UNAVAILABLE = "Uploads aren't available right now";
const TOO_LARGE = "That image is too large. Try a smaller one";

export const POST = route(
  {
    caller: "user",
    fallback: "Couldn't upload your image. Please try again",
    limit: { perMinute: 10, scope: "media-upload" },
    name: "Media upload",
    query: z.object({ kind: z.enum(MEDIA_KIND_NAMES) }),
  },
  async ({ query: { kind }, request, user }) => {
    const bucket = await mediaBucket();
    if (!bucket) throw new UserError(UNAVAILABLE, 503);

    const { maxBytes } = MEDIA_KINDS[kind];
    const declared = Number(request.headers.get("content-length"));
    if (declared > maxBytes) throw new UserError(TOO_LARGE, 413);

    const bytes = new Uint8Array(await request.arrayBuffer());
    if (bytes.byteLength === 0) throw new UserError("Choose an image", 400);
    if (bytes.byteLength > maxBytes) throw new UserError(TOO_LARGE, 413);

    const type = sniffImage(bytes);
    if (!type) throw new UserError("Use a JPEG, PNG or WebP image", 415);

    const key = `${kind}/${user.id}/${crypto.randomUUID()}.${type.extension}`;
    await bucket.put(key, bytes, {
      httpMetadata: { cacheControl: MEDIA_CACHE, contentType: type.mime },
    });

    await pruneUnsaved(user.id, kind, key).catch(() => undefined);
    return { url: mediaUrl(key) };
  },
);

/**
 * Keeps two pictures of a kind per account: the one just sent and the one
 * the profile shows. Pictures uploaded and never saved go.
 */
async function pruneUnsaved(
  userId: string,
  kind: MediaKind,
  fresh: string,
): Promise<void> {
  const bucket = await mediaBucket();
  if (!bucket) return;
  const [row] = await viewer(userId)
    .db.select({
      avatarUrl: accounts.avatarUrl,
      backgroundUrl: accounts.backgroundUrl,
    })
    .from(accounts)
    .where(eq(accounts.id, userId))
    .limit(1);
  const saved = mediaKeyOf(
    kind === "avatar" ? row?.avatarUrl : row?.backgroundUrl,
  );
  const { objects } = await bucket.list({
    limit: 50,
    prefix: `${kind}/${userId}/`,
  });
  const stale = objects
    .map((object) => object.key)
    .filter((key) => key !== fresh && key !== saved);
  if (stale.length > 0) await bucket.delete(stale);
}
