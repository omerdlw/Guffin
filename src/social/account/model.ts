import { isImageIconSource, trimToNull } from "@omerdlw/base-framework/utils";
import type { AuthUser } from "@/social/account/auth/provider";
import {
  DAY_MS,
  formatCompact,
  formatShortDate,
  formatWhole,
  parseDate,
} from "@/lib/format";
import { TMDB_IMAGE_BASE_URL } from "@/lib/tmdb";
import { mediaKeyOf } from "@/social/account/media";
import { isKeyOf, readParam, type SearchParams } from "@/lib/http";

export interface PublicAccount {
  avatarUrl: string | null;
  backgroundUrl: string | null;
  bio: string | null;
  createdAt: string;
  displayName: string;
  id: string;
  isPrivate: boolean;
  links: string[];
  location: string | null;
  username: string;
}

export interface CurrentAccount extends PublicAccount {
  email: string | null;
}

export interface AccountPatchInput {
  avatarUrl?: string | null;
  backgroundUrl?: string | null;
  bio?: string | null;
  displayName?: string;
  isPrivate?: boolean | string;
  links?: string[];
  location?: string | null;
  username?: string;
}

interface KnownAccount {
  avatarUrl: string | null;
  displayName: string | null;
  email: string | null;
  id: string | null;
  username: string | null;
}

export const DEFAULT_ACCOUNT_ICON = "solar:user-circle-bold";

const LAST_ACCOUNT_STORAGE_KEY = "GUFFIN_LAST_ACCOUNT";

const JOINED_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

export const formatCount = (value: number) =>
  value < 10_000 ? formatWhole(value) : formatCompact(value);

export function joinedLabel(createdAt: string): string | null {
  const joined = parseDate(createdAt);
  return joined ? `Joined ${JOINED_FORMAT.format(joined)}` : null;
}

function accountFacts(
  account: Pick<PublicAccount, "createdAt" | "isPrivate">,
): string[] {
  return [
    joinedLabel(account.createdAt),
    account.isPrivate ? "Private" : null,
  ].filter((fact): fact is string => Boolean(fact));
}

export function accountMeta(
  account: Pick<PublicAccount, "createdAt" | "isPrivate">,
): string | null {
  const parts = accountFacts(account);
  return parts.length ? parts.join(" · ") : null;
}

export function formatCompactAge(value: string, now = Date.now()): string {
  const date = parseDate(value);
  if (!date) return "";
  const minutes = Math.max(0, Math.floor((now - date.getTime()) / 60_000));
  if (minutes < 1) return "now";
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d`;
  return formatShortDate(value);
}

function sessionStore(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.sessionStorage;
  } catch {
    return null;
  }
}

export function saveLastKnownAccount(account: CurrentAccount): void {
  const known: KnownAccount = {
    avatarUrl: account.avatarUrl,
    displayName: account.displayName || null,
    email: account.email,
    id: account.id,
    username: account.username || null,
  };
  try {
    sessionStore()?.setItem(LAST_ACCOUNT_STORAGE_KEY, JSON.stringify(known));
  } catch {}
}

export function clearLastKnownAccount(): void {
  try {
    sessionStore()?.removeItem(LAST_ACCOUNT_STORAGE_KEY);
  } catch {}
}

function readLastKnownAccount(userId: string | null): KnownAccount | null {
  const store = sessionStore();
  try {
    const raw = store?.getItem(LAST_ACCOUNT_STORAGE_KEY);
    if (!raw) return null;
    const known = JSON.parse(raw) as KnownAccount;
    if (userId && known.id && known.id !== userId) {
      store?.removeItem(LAST_ACCOUNT_STORAGE_KEY);
      return null;
    }
    return known;
  } catch {
    return null;
  }
}

export function signedInStatus({
  account,
  user,
}: {
  account: CurrentAccount | null;
  user: AuthUser | null;
}): { description: string; icon: string; title: string } {
  const cached = readLastKnownAccount(user?.id ?? null);
  const username = (account?.username || cached?.username || "")
    .trim()
    .replace(/^@+/, "");
  const handle = username ? `@${username}` : "";
  const email = user?.email || account?.email || cached?.email;

  const title =
    String(
      account?.displayName || user?.name || cached?.displayName || "",
    ).trim() ||
    username ||
    email ||
    "Account";

  const sameAsTitle =
    title.toLowerCase() === handle.toLowerCase() ||
    title.toLowerCase() === username.toLowerCase();
  const description = handle && !sameAsTitle ? handle : "Signed in";

  const avatar = (account?.avatarUrl || cached?.avatarUrl || "").trim();
  const icon =
    avatar && isImageIconSource(avatar) ? avatar : "solar:login-3-bold";

  return { description, icon, title };
}

export const FAVORITES_MAX = 5;

const USERNAME_MIN = 3;

const USERNAME_MAX = 30;

const RESERVED_USERNAMES: ReadonlySet<string> = new Set([
  "activity",
  "admin",
  "api",
  "diary",
  "edit",
  "followers",
  "following",
  "guffin",
  "likes",
  "lists",
  "me",
  "new",
  "null",
  "reviews",
  "settings",
  "support",
  "tvizzie",
  "undefined",
  "watched",
  "watchlist",
  "movies",
  "series",
]);

export function normalizeUsername(value: unknown): string {
  return String(value ?? "")
    .trim()
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/[^a-z0-9_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

export function getUsernameError(username: string): string | null {
  if (!username) return "Choose a username";
  if (username.length < USERNAME_MIN) {
    return `Usernames need at least ${USERNAME_MIN} characters`;
  }
  if (username.length > USERNAME_MAX) {
    return `Usernames can be up to ${USERNAME_MAX} characters`;
  }
  if (!/^[a-z0-9]/.test(username) || !/[a-z0-9]$/.test(username)) {
    return "Usernames start and end with a letter or number";
  }
  if (RESERVED_USERNAMES.has(username)) return "That username isn't available";
  return null;
}

export const SORT_PARAM = "sort";

export const LOAD_MORE_FAILED = "Couldn't load more. Please try again";

export function profileBackdrop(url: string | null | undefined): string | null {
  const value = url?.trim() ?? "";
  return /^(https?:\/\/|\/|data:image\/)/.test(value) ? value : null;
}

export function profileSwatch(backdrop: string | null): string | null {
  if (!backdrop?.startsWith(`${TMDB_IMAGE_BASE_URL}/`)) return backdrop;
  return backdrop.replace(/^(.*\/t\/p\/)[^/]+\//, "$1w300/");
}

const isReadable = (url: string | null): url is string =>
  Boolean(url?.startsWith(`${TMDB_IMAGE_BASE_URL}/`) || mediaKeyOf(url));

export function profileLight(
  account: Pick<PublicAccount, "avatarUrl" | "backgroundUrl">,
): string | null {
  const picture = [account.backgroundUrl, account.avatarUrl].find(isReadable);
  return profileSwatch(picture ?? null);
}

const ACTIVITY_WEEKS = 53;

export interface ActivityDays {
  counts: number[];
  from: string;
}

export function foldActivityDays(rows: { day: string; total: number }[]): {
  from: number;
  days: ActivityDays;
} {
  const now = Date.now();
  const today = now - (now % DAY_MS);
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  const from = today - (weekday + (ACTIVITY_WEEKS - 1) * 7) * DAY_MS;
  const counts = new Array<number>(
    Math.round((today - from) / DAY_MS) + 1,
  ).fill(0);
  for (const row of rows) {
    const index = Math.round(
      (Date.parse(`${row.day}T00:00:00Z`) - from) / DAY_MS,
    );
    if (index >= 0 && index < counts.length) counts[index] += row.total;
  }
  return {
    days: { counts, from: new Date(from).toISOString().slice(0, 10) },
    from,
  };
}

export function activityStart(): number {
  return foldActivityDays([]).from;
}

export const ACTIVITY_PAGE_SIZE = 30;

const MOVIE_ACTIVITY = {
  diary: {
    label: "Diary",
    types: ["WATCH_DIARY_LOGGED", "WATCH_DIARY_REWATCHED"],
  },
  watched: {
    label: "Watched",
    types: ["WATCHED_ADDED"],
  },
  reviews: {
    label: "Reviews",
    types: ["REVIEW_PUBLISHED", "RATING_LOGGED", "REVIEW_LIKED"],
  },
  likes: { label: "Likes", types: ["LIKED_ADDED"] },
  watchlist: { label: "Watchlist", types: ["WATCHLIST_ADDED"] },
  lists: {
    label: "Lists",
    types: ["LIST_CREATED", "LIST_LIKED", "LIST_COMMENTED"],
  },
} as const satisfies Record<
  string,
  { label: string; types: readonly string[] }
>;

const SERIES_ACTIVITY = {
  diary: {
    label: "Diary",
    types: ["SERIES_DIARY_LOGGED", "SERIES_DIARY_REWATCHED"],
  },
  completed: { label: "Completed", types: ["SERIES_COMPLETED"] },
  reviews: {
    label: "Reviews",
    types: [
      "SERIES_REVIEW_PUBLISHED",
      "SERIES_RATING_LOGGED",
      "SERIES_SEASON_RATED",
    ],
  },
  likes: { label: "Likes", types: ["SERIES_LIKED_ADDED"] },
  watchlist: { label: "Watchlist", types: ["SERIES_WATCHLIST_ADDED"] },
} as const satisfies Record<
  string,
  { label: string; types: readonly string[] }
>;

type ActivityTable = Record<
  string,
  { label: string; types: readonly string[] }
>;

const everything = (table: ActivityTable) => ({
  label: "All",
  types: Object.values(table).flatMap((group) => group.types),
});

export type ActivityMedia = "movies" | "series";

export const ACTIVITY_GROUPS: Record<ActivityMedia, ActivityTable> = {
  movies: { all: everything(MOVIE_ACTIVITY), ...MOVIE_ACTIVITY },
  series: { all: everything(SERIES_ACTIVITY), ...SERIES_ACTIVITY },
};

export type ActivityGroup = string;

export const ACTIVITY_PARAM = "type";

export function readActivityGroup(
  query: SearchParams,
  media: ActivityMedia,
): ActivityGroup {
  const value = readParam(query, ACTIVITY_PARAM);
  return isKeyOf(ACTIVITY_GROUPS[media], value) ? value : "all";
}

export interface ActivityItem {
  createdAt: string;
  edited: boolean;
  id: string;
  list: { slug: string; title: string } | null;
  listOwner: string | null;
  posterPath: string | null;
  rating: number | null;
  series: { episode: number | null; id: number; season: number | null } | null;
  target: { displayName: string; username: string } | null;
  title: string | null;
  tmdbId: number | null;
  type: string;
}

export interface ActivityPage {
  items: ActivityItem[];
  next: number | null;
}

export interface ActivityRow {
  created_at: string;
  id: string;
  list: {
    id: string;
    owner: string | null;
    slug: string;
    title: string;
  } | null;
  payload: unknown;
  target: { display_name: string | null; id: string; username: string } | null;
  tmdb_id: number | null;
  type: string;
}

const text = (value: unknown): string | null =>
  typeof value === "string" ? trimToNull(value) : null;

const integer = (value: unknown): number | undefined =>
  typeof value === "number" ? value : undefined;

export function toActivityItem(
  row: ActivityRow,
  accountUsername: string,
): ActivityItem {
  const payload = (row.payload ?? {}) as Record<string, unknown>;
  const slug = row.list?.slug ?? text(payload.slug);
  const listTitle = row.list?.title ?? text(payload.title);
  const commentOnList = row.type === "REVIEW_LIKED" && !row.tmdb_id;
  const seriesId = row.type.startsWith("SERIES_")
    ? integer(payload.series_id)
    : undefined;

  return {
    createdAt: row.created_at,
    edited: payload.edited === true,
    id: row.id,
    list:
      slug || commentOnList
        ? { slug: slug ?? "", title: listTitle ?? "a list" }
        : null,
    listOwner: slug
      ? (row.list?.owner ??
        (row.type === "LIST_CREATED"
          ? accountUsername
          : commentOnList
            ? null
            : (row.target?.username ?? null)))
      : null,
    posterPath: text(payload.poster_path),
    rating: integer(payload.rating) ?? null,
    series: seriesId
      ? {
          episode: integer(payload.episode) ?? null,
          id: seriesId,
          season: integer(payload.season) ?? null,
        }
      : null,
    target: row.target
      ? {
          displayName: row.target.display_name || row.target.username,
          username: row.target.username,
        }
      : null,
    title: slug || commentOnList ? null : text(payload.title),
    tmdbId: row.tmdb_id,
    type: row.type,
  };
}

export const ALERT_SETTINGS = {
  episodeAlerts: {
    description: "When a series you follow gets a new episode or season",
    icon: "solar:tv-bold",
    title: "New episodes",
  },
  releaseAlerts: {
    description: "When a film on your watchlist comes out",
    icon: "solar:calendar-mark-bold",
    title: "Release day",
  },
  weeklyDigest: {
    description: "What the people you follow watched, once a week",
    icon: "solar:letter-bold",
    title: "Weekly email",
  },
} as const;

export type AlertSetting = keyof typeof ALERT_SETTINGS;

export type AlertSettings = Record<AlertSetting, boolean>;

export const DEFAULT_ALERT_SETTINGS: AlertSettings = {
  episodeAlerts: true,
  releaseAlerts: true,
  weeklyDigest: true,
};
