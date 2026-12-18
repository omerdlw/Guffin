/**
 * Uploaded profile pictures: the avatar and the page background. The browser
 * shrinks a picture before it sends it (`settings/upload.ts`), the server
 * checks its bytes and keeps it in the `MEDIA` R2 bucket
 * (`src/server/media.ts`), and `/media/<key>` serves it back.
 */

export const MEDIA_KINDS = {
  avatar: {
    /** Encoded size the server accepts, after the browser has shrunk it. */
    maxBytes: 1024 * 1024,
    /** Longest edge, in pixels. */
    maxEdge: 512,
    square: true,
  },
  background: {
    maxBytes: 4 * 1024 * 1024,
    maxEdge: 2560,
    square: false,
  },
} as const satisfies Record<
  string,
  { maxBytes: number; maxEdge: number; square: boolean }
>;

export type MediaKind = keyof typeof MEDIA_KINDS;

export const MEDIA_KIND_NAMES = Object.keys(MEDIA_KINDS) as [
  MediaKind,
  ...MediaKind[],
];

export const MEDIA_UPLOAD_URL = "/api/account/media";

export const MEDIA_PATH = "/media/";

/** What the file picker offers; the server sniffs the bytes as well. */
export const MEDIA_ACCEPT = "image/jpeg,image/png,image/webp";

const MEDIA_KEY = new RegExp(
  `^(${MEDIA_KIND_NAMES.join("|")})/[0-9a-f-]{36}/[0-9a-f-]{36}\\.(webp|jpg|png)$`,
);

export function isMediaKey(key: string): boolean {
  return MEDIA_KEY.test(key);
}

export function mediaUrl(key: string): string {
  return `${MEDIA_PATH}${key}`;
}

/** The bucket key behind an uploaded picture's URL, or null for any other. */
export function mediaKeyOf(url: string | null | undefined): string | null {
  if (!url?.startsWith(MEDIA_PATH)) return null;
  const key = url.slice(MEDIA_PATH.length);
  return isMediaKey(key) ? key : null;
}
