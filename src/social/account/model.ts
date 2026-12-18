import { isImageIconSource, trimToNull } from "@omerdlw/base-framework/utils";
import type { AuthUser } from "@/social/account/auth/provider";
import { formatShortDate, parseDate } from "@/lib/format";
import type { ToolbarField } from "@/social/account/toolbar";
import { TMDB_IMAGE_BASE_URL } from "@/lib/tmdb";
import { isKeyOf, readParam, type SearchParams } from "@/lib/http";

export interface PublicAccount {
  avatarUrl: string | null;
  backgroundUrl: string | null;
  bio: string | null;
  createdAt: string;
  displayName: string;
  id: string;
  isPrivate: boolean;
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
  username?: string;
}

interface KnownAccount {
  avatarUrl: string | null;
  displayName: string | null;
  email: string | null;
  id: string | null;
  username: string | null;
}

export interface NotificationItem {
  actor: {
    avatar_url: string | null;
    display_name: string | null;
    id: string;
    username: string | null;
  } | null;
  created_at: string;
  id: string;
  payload: {
    message?: string;
    subjectHref?: string;
    subjectTitle?: string;
    targetTitle?: string;
    title?: string;
  } | null;
  read: boolean;
  type: string;
}

export const DEFAULT_ACCOUNT_ICON = "solar:user-circle-bold";

export const NOTIFICATIONS_ICON = "solar:bell-bold";

export const NOTIFICATIONS_TITLE = "Notifications";

const LAST_ACCOUNT_STORAGE_KEY = "GUFFIN_LAST_ACCOUNT";

const JOINED_FORMAT = new Intl.DateTimeFormat("en-US", {
  month: "long",
  timeZone: "UTC",
  year: "numeric",
});

function accountFacts(
  account: Pick<PublicAccount, "createdAt" | "isPrivate">,
): string[] {
  const joined = parseDate(account.createdAt);
  return [
    joined ? `Joined ${JOINED_FORMAT.format(joined)}` : null,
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

export const QUERY_PARAM = "q";

const GENRE_PARAM = "genre";

const DECADE_PARAM = "decade";

const ANY = "any";

export const LOAD_MORE_FAILED = "Couldn't load more. Please try again";

export const QUERY_MAX = 100;

export interface TitleFilters {
  decade: number | null;
  genre: number | null;
  query: string;
}

export interface TitleFacets {
  decades: number[];
  genres: { id: number; label: string }[];
}

export function readQuery(query: SearchParams): string {
  return readParam(query, QUERY_PARAM).slice(0, QUERY_MAX);
}

export function readSort<S extends string>(
  query: SearchParams,
  sorts: Record<S, string>,
  fallback: S,
): S {
  const value = readParam(query, SORT_PARAM);
  return isKeyOf(sorts, value) ? (value as S) : fallback;
}

function readNumber(query: SearchParams, key: string): number | null {
  const value = Number(readParam(query, key));
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function readTitleFilters(query: SearchParams): TitleFilters {
  const decade = readNumber(query, DECADE_PARAM);
  return {
    decade: decade !== null && decade % 10 === 0 ? decade : null,
    genre: readNumber(query, GENRE_PARAM),
    query: readQuery(query),
  };
}

export const isNarrowed = (filters: TitleFilters): boolean =>
  filters.query !== "" || filters.genre !== null || filters.decade !== null;

export function titleFields<S extends string>({
  facets,
  fallback,
  filters,
  sort,
  sorts,
}: {
  facets: TitleFacets;
  fallback: S;
  filters: TitleFilters;
  sort: S;
  sorts: Record<S, string>;
}): ToolbarField[] {
  return [
    {
      fallback: ANY,
      key: GENRE_PARAM,
      label: "Genre",
      options: [
        { label: "Any genre", value: ANY },
        ...facets.genres.map((genre) => ({
          label: genre.label,
          value: String(genre.id),
        })),
      ],
      value: filters.genre === null ? ANY : String(filters.genre),
    },
    {
      fallback: ANY,
      key: DECADE_PARAM,
      label: "Decade",
      options: [
        { label: "Any decade", value: ANY },
        ...facets.decades.map((decade) => ({
          label: `${decade}s`,
          value: String(decade),
        })),
      ],
      value: filters.decade === null ? ANY : String(filters.decade),
    },
    sortField(sorts, sort, fallback),
  ];
}

export function sortField<S extends string>(
  sorts: Record<S, string>,
  sort: S,
  fallback: S,
): ToolbarField {
  return {
    fallback,
    key: SORT_PARAM,
    label: "Order",
    options: (Object.keys(sorts) as S[]).map((value) => ({
      label: sorts[value],
      value,
    })),
    value: sort,
  };
}

export function profileBackdrop(url: string | null | undefined): string | null {
  const value = url?.trim() ?? "";
  return /^(https?:\/\/|\/|data:image\/)/.test(value) ? value : null;
}

export function profileSwatch(backdrop: string | null): string | null {
  if (!backdrop?.startsWith(`${TMDB_IMAGE_BASE_URL}/`)) return backdrop;
  return backdrop.replace(/^(.*\/t\/p\/)[^/]+\//, "$1w300/");
}

export const ACTIVITY_PAGE_SIZE = 30;

export const ACTIVITY_GROUPS = {
  all: { label: "All", types: [] },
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

export type ActivityGroup = keyof typeof ACTIVITY_GROUPS;

export const ACTIVITY_PARAM = "type";

export function readActivityGroup(query: SearchParams): ActivityGroup {
  const value = readParam(query, ACTIVITY_PARAM);
  return isKeyOf(ACTIVITY_GROUPS, value) ? value : "all";
}

export interface ActivityItem {
  createdAt: string;
  edited: boolean;
  id: string;
  list: { slug: string; title: string } | null;
  listOwner: string | null;
  posterPath: string | null;
  rating: number | null;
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

export const LIBRARY_PAGE_SIZE = 36;

export type LibraryKind = "likes" | "watched" | "watchlist";

export const LIBRARY_SORTS = {
  added_desc: "Recently added",
  added_asc: "Added first",
  release_desc: "Newest release",
  release_asc: "Oldest release",
  title: "A–Z",
} as const;

export type LibrarySort = keyof typeof LIBRARY_SORTS;

export const WATCHED_SORTS = {
  ...LIBRARY_SORTS,
  added_desc: "Recently watched",
  added_asc: "Watched first",
} as const satisfies Record<LibrarySort, string>;

export interface LibraryFilters extends TitleFilters {
  sort: LibrarySort;
}

export interface LibraryItem {
  pinned: boolean;
  posterPath: string | null;
  title: string;
  tmdbId: number;
  year: string | null;
}

export interface LibraryPage {
  items: LibraryItem[];
  next: number | null;
}

export const LIBRARY_COPY: Record<LibraryKind, { empty: string; own: string }> =
  {
    likes: {
      empty: "No liked films yet",
      own: "Films you like show up here. Pin up to five as favorites.",
    },
    watched: {
      empty: "No watched films yet",
      own: "Films you mark as watched show up here",
    },
    watchlist: {
      empty: "The watchlist is empty",
      own: "Films you save for later show up here",
    },
  };

export type Media = "movies" | "series";

/** What a member wants to hear about. Every alert is on until turned off. */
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
