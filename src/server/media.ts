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

/**
 * The bucket. In the Worker it is the `MEDIA` binding; under plain `next dev`
 * there is no binding, so files go to `.media/` in the project instead (never
 * in production, where a missing binding stays a 503).
 */
export function mediaBucket(): Promise<MediaBucket | null> {
  bucket ??= import(/* webpackIgnore: true */ WORKERS_MODULE)
    .then(
      (module: { env?: { MEDIA?: MediaBucket } }) => module.env?.MEDIA ?? null,
    )
    .catch(() => null)
    .then(
      (binding) =>
        binding ??
        (process.env.NODE_ENV === "development" ? localBucket() : null),
    );
  return bucket;
}

const LOCAL_DIR = ".media";

const LOCAL_TYPES: Record<string, string> = {
  jpg: "image/jpeg",
  png: "image/png",
  webp: "image/webp",
};

/** A folder that acts like the bucket, for local development only. */
async function localBucket(): Promise<MediaBucket> {
  const { mkdir, readdir, readFile, rm, stat, writeFile } = await import(
    "node:fs/promises"
  );
  const { dirname, join } = await import("node:path");
  const root = join(process.cwd(), LOCAL_DIR);
  const pathOf = (key: string) => join(root, ...key.split("/"));
  return {
    async delete(keys) {
      for (const key of [keys].flat()) await rm(pathOf(key), { force: true });
    },
    async get(key) {
      try {
        const [bytes, info] = await Promise.all([
          readFile(pathOf(key)),
          stat(pathOf(key)),
        ]);
        return {
          body: new Blob([new Uint8Array(bytes)]).stream(),
          httpEtag: `"${info.size.toString(16)}-${info.mtimeMs.toString(16)}"`,
          httpMetadata: {
            contentType: LOCAL_TYPES[key.split(".").pop() ?? ""],
          },
          size: info.size,
        };
      } catch {
        return null;
      }
    },
    async list({ prefix }) {
      const names = await readdir(pathOf(prefix)).catch(() => []);
      return { objects: names.map((name) => ({ key: prefix + name })) };
    },
    async put(key, value) {
      await mkdir(dirname(pathOf(key)), { recursive: true });
      await writeFile(pathOf(key), value);
    },
  };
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
