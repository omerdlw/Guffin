export const MEDIA_KINDS = {
  avatar: {
    maxBytes: 1024 * 1024,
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

const MEDIA_PATH = "/media/";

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

export function mediaKeyOf(url: string | null | undefined): string | null {
  if (!url?.startsWith(MEDIA_PATH)) return null;
  const key = url.slice(MEDIA_PATH.length);
  return isMediaKey(key) ? key : null;
}
