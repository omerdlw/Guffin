import type { SyntheticEvent } from "react";
import { isImageIconSource, trimToNull } from "@omerdlw/base-framework/utils";
import { AVATAR_INK, AVATAR_PLATE } from "@/ui/tokens";
import type { AuthUser } from "@/features/auth/provider";
import type { ReviewInput } from "@/features/reviews/model";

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

interface FollowChange {
  followerId?: string | null;
  followingId: string | null;
  status: string | null;
}

export interface AvatarSource {
  avatarUrl?: string | null;
  displayName?: string | null;
  username?: string | null;
}

interface KnownAccount {
  avatarUrl: string | null;
  displayName: string | null;
  email: string | null;
  id: string | null;
  username: string | null;
}

export type MovieLibraryKind = (typeof MOVIE_LIBRARY_KINDS)[number];

export interface MovieLibraryState {
  liked: boolean;
  watched: boolean;
  watchlist: boolean;
}

export interface MovieLog {
  diaryCount: number;
  lastWatchedOn: string | null;
  library: MovieLibraryState;
  review: ReviewInput | null;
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
    subjectTitle?: string;
    targetTitle?: string;
    title?: string;
  } | null;
  read: boolean;
  type: string;
}

declare module "@omerdlw/base-framework/events" {
  interface FrameworkEventMap {
    [SOCIAL_EVENTS.FOLLOW_CHANGE]: FollowChange;
    [SOCIAL_EVENTS.INBOX_CHANGE]: undefined;
    [SOCIAL_EVENTS.NOTIFICATION_CHANGE]: undefined;
  }
}

export const DEFAULT_ACCOUNT_ICON = "solar:user-circle-bold";

export const NOTIFICATIONS_ICON = "solar:bell-bold";

export const NOTIFICATIONS_TITLE = "Notifications";

export const SOCIAL_EVENTS = Object.freeze({
  FOLLOW_CHANGE: "social:follow-change",
  INBOX_CHANGE: "social:inbox-change",
  NOTIFICATION_CHANGE: "social:notification-change",
} as const);

const ACCOUNT_DATE_FORMAT = new Intl.DateTimeFormat("en-US", {
  day: "numeric",
  month: "short",
  timeZone: "UTC",
  year: "numeric",
});

const LAST_ACCOUNT_STORAGE_KEY = "GUFFIN_LAST_ACCOUNT";

export const MOVIE_LIBRARY_KINDS = ["liked", "watched", "watchlist"] as const;

export const EMPTY_MOVIE_LIBRARY: MovieLibraryState = Object.freeze({
  liked: false,
  watched: false,
  watchlist: false,
});

export const EMPTY_MOVIE_LOG: MovieLog = Object.freeze({
  diaryCount: 0,
  lastWatchedOn: null,
  library: EMPTY_MOVIE_LIBRARY,
  review: null,
});

export const FOLLOWS_URL = "/api/social/follows";

export const SILENT_UNAUTHORIZED = { notifyOnUnauthorized: false } as const;

function getInitial(value: unknown): string {
  const [first = ""] = Array.from(trimToNull(value) ?? "");
  return /^[\p{L}\p{N}]$/u.test(first) ? first.toUpperCase() : "A";
}

export function getUserAvatarFallbackUrl(user: AvatarSource = {}): string {
  const initial = getInitial(user.displayName || user.username);
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200" width="100%" height="100%"><rect width="200" height="200" fill="${AVATAR_PLATE}"/><text x="50%" y="52%" text-anchor="middle" dominant-baseline="middle" fill="${AVATAR_INK}" font-family="ui-sans-serif, system-ui, sans-serif" font-size="82" font-weight="600">${initial}</text></svg>`;
  return `data:image/svg+xml;charset=UTF-8,${encodeURIComponent(svg)}`;
}

export function getUserAvatarUrl(user: AvatarSource = {}): string {
  return trimToNull(user.avatarUrl) ?? getUserAvatarFallbackUrl(user);
}

export function applyAvatarFallback(
  event: SyntheticEvent<HTMLImageElement>,
  fallbackUrl: string,
): void {
  const image = event.currentTarget;
  if (image.dataset.avatarFallbackApplied === "true") return;
  image.dataset.avatarFallbackApplied = "true";
  image.src = fallbackUrl;
}

export function parseDate(value?: string | null): Date | null {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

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

export function formatShortDate(value?: string | null): string {
  const date = parseDate(value);
  return date ? ACCOUNT_DATE_FORMAT.format(date) : "";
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

export function applyMovieLibraryChange(
  state: MovieLibraryState,
  kind: MovieLibraryKind,
  active: boolean,
): MovieLibraryState {
  const next = { ...state, [kind]: active };
  if (kind === "watched") {
    if (active) next.watchlist = false;
    else next.liked = false;
  }
  return next;
}

export function localDiaryDate(now = new Date()): string {
  const pad = (value: number) => String(value).padStart(2, "0");
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

export function isReleased(releaseDate: string | null, today: string): boolean {
  return !releaseDate || releaseDate <= today;
}

export const WATCHED_DAYS = [
  { key: "now", label: "Today" },
  { key: "choose", label: "Choose a Day" },
  { key: "none", label: "No Date" },
] as const;

export type WatchedDay = (typeof WATCHED_DAYS)[number]["key"];

function isWatchableDay(
  day: string,
  { releaseDate, today }: { releaseDate: string | null; today: string },
): boolean {
  return day <= today && (!releaseDate || day >= releaseDate);
}

export function watchedOnFor(
  day: WatchedDay,
  {
    chosen,
    releaseDate,
    today,
  }: { chosen: string; releaseDate: string | null; today: string },
): string | null {
  const value = day === "now" ? today : day === "choose" ? chosen : null;
  return value && isWatchableDay(value, { releaseDate, today }) ? value : null;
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
