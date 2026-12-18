import "server-only";

/**
 * The slice of R2's bucket binding the app uses. Typed here so the app needs
 * no Workers types; the binding is `MEDIA` in `cloudflare.config.ts`.
 */
interface MediaObject {
  body: ReadableStream;
  httpEtag: string;
  httpMetadata?: { contentType?: string };
  size: number;
}

export interface MediaBucket {
  delete(keys: string | string[]): Promise<void>;
  get(key: string): Promise<MediaObject | null>;
  list(options: {
    limit?: number;
    prefix: string;
  }): Promise<{ objects: { key: string }[] }>;
  put(
    key: string,
    value: Uint8Array,
    options: { httpMetadata: { cacheControl: string; contentType: string } },
  ): Promise<unknown>;
}

const WORKERS_MODULE = "cloudflare:workers";

let bucket: Promise<MediaBucket | null> | undefined;

/** The bucket, or null outside the Worker (plain `next dev`). */
export function mediaBucket(): Promise<MediaBucket | null> {
  bucket ??= import(/* webpackIgnore: true */ WORKERS_MODULE)
    .then(
      (module: { env?: { MEDIA?: MediaBucket } }) => module.env?.MEDIA ?? null,
    )
    .catch(() => null);
  return bucket;
}

export const MEDIA_CACHE = "public, max-age=31536000, immutable";

interface ImageType {
  extension: "jpg" | "png" | "webp";
  mime: string;
}

const startsWith = (bytes: Uint8Array, signature: number[], at = 0) =>
  signature.every((byte, index) => bytes[at + index] === byte);

/**
 * Reads the type from the bytes, never from the request's header, and only
 * takes raster formats a browser shows as an image (no SVG, no HTML).
 */
export function sniffImage(bytes: Uint8Array): ImageType | null {
  if (startsWith(bytes, [0xff, 0xd8, 0xff])) {
    return { extension: "jpg", mime: "image/jpeg" };
  }
  if (startsWith(bytes, [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])) {
    return { extension: "png", mime: "image/png" };
  }
  if (
    startsWith(bytes, [0x52, 0x49, 0x46, 0x46]) &&
    startsWith(bytes, [0x57, 0x45, 0x42, 0x50], 8)
  ) {
    return { extension: "webp", mime: "image/webp" };
  }
  return null;
}
