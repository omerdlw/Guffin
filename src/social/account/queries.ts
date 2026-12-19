import "server-only";
import { revalidatePath } from "next/cache";
import { report, UserError } from "@omerdlw/base-framework/utils";
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  or,
  sql,
} from "drizzle-orm";
import {
  pgErrorCode,
  pick,
  type Session,
  type SnakeRow,
  viewer,
} from "@/server/db/client";
import {
  accountActivity,
  accountDiary,
  accountEmails,
  accountFavorites,
  accountLikes,
  accounts,
  accountSeries,
  accountSeriesDiary,
  accountSeriesWatchlist,
  accountStats,
  accountWatched,
  accountWatchlist,
  lists,
  reviews,
} from "@/server/db/schema";
import { isUuid } from "@/lib/http";
import { getSeriesProgress } from "@/social/library/queries";
import { accountHref } from "@/lib/site";
import {
  type AccountPatchInput,
  ACTIVITY_GROUPS,
  ACTIVITY_PAGE_SIZE,
  activityStart,
  type ActivityDays,
  foldActivityDays,
  type ActivityGroup,
  type ActivityPage,
  type ActivityRow,
  type CurrentAccount,
  FAVORITES_MAX,
  getUsernameError,
  normalizeUsername,
  profileLight,
  type PublicAccount,
  toActivityItem,
} from "@/social/account/model";
import {
  LINKS_MAX,
  LOCATION_LENGTH_MAX,
  normalizeLink,
} from "@/social/account/links";
import { cache } from "react";
import { notFound } from "next/navigation";
import { getOptionalUser } from "@/server/auth";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getAmbientPalette } from "@/server/tmdb/client";
import { type AccountReview, type ReviewSummary } from "@/social/reviews/model";
import { type AccountList } from "@/social/lists/model";
import { getListsPage } from "@/social/lists/queries";
import { getReviewsPage, getReviewSummary } from "@/social/reviews/queries";
import { alias } from "drizzle-orm/pg-core";

interface NormalizedAccountPatch {
  avatarUrl: string | null;
  backgroundUrl: string | null;
  bio: string | null;
  displayName: string;
  isPrivate: boolean;
  links: string[];
  location: string | null;
  username: string;
}

type AccountRow = Pick<
  SnakeRow<typeof accounts>,
  | "avatar_url"
  | "background_url"
  | "bio"
  | "created_at"
  | "display_name"
  | "id"
  | "is_private"
  | "links"
  | "location"
  | "username"
>;

const PUBLIC_ACCOUNT_FIELDS = pick(accounts, [
  "id",
  "username",
  "display_name",
  "avatar_url",
  "background_url",
  "bio",
  "is_private",
  "links",
  "location",
  "created_at",
]);

function toPublicAccount(row: AccountRow): PublicAccount {
  return {
    avatarUrl: row.avatar_url || null,
    backgroundUrl: row.background_url || null,
    bio: row.bio || null,
    createdAt: row.created_at,
    displayName: row.display_name ?? "",
    id: row.id,
    isPrivate: row.is_private,
    links: row.links,
    location: row.location || null,
    username: row.username ?? "",
  };
}

function toCurrentAccount(
  row: AccountRow,
  email: string | null,
): CurrentAccount {
  return { ...toPublicAccount(row), email };
}

function normalizeText(value: unknown, maxLength: number): string {
  return String(value || "")
    .trim()
    .slice(0, maxLength);
}

function checkedLinks(values: readonly string[] = []): string[] {
  const links = values
    .filter((value) => value.trim())
    .map((value) => {
      const link = normalizeLink(value);
      if (!link) throw new UserError(`"${value.trim()}" isn't a valid link`);
      return link;
    });
  return [...new Set(links)].slice(0, LINKS_MAX);
}

function checkedUsername(value: unknown): string {
  const username = normalizeUsername(value);
  const problem = getUsernameError(username);
  if (problem) throw new UserError(problem);
  return username;
}

function mergeAccountPatch(
  current: Pick<
    AccountRow,
    | "avatar_url"
    | "background_url"
    | "bio"
    | "display_name"
    | "is_private"
    | "links"
    | "location"
    | "username"
  >,
  input: AccountPatchInput,
): AccountPatchInput {
  const entries = Object.entries(input).filter(
    ([, value]) => value !== undefined,
  );
  return {
    avatarUrl: current.avatar_url,
    backgroundUrl: current.background_url,
    bio: current.bio,
    displayName: current.display_name ?? undefined,
    isPrivate: current.is_private,
    links: current.links,
    location: current.location,
    username: current.username ?? undefined,
    ...Object.fromEntries(entries),
  };
}

function normalizeAccountPatch(
  input: AccountPatchInput,
): NormalizedAccountPatch {
  const displayName = normalizeText(input.displayName, 80);
  if (!displayName) throw new UserError("Add your name");

  return {
    avatarUrl: normalizeText(input.avatarUrl, 2048) || null,
    backgroundUrl: normalizeText(input.backgroundUrl, 2048) || null,
    bio: normalizeText(input.bio, 500) || null,
    displayName,
    isPrivate: input.isPrivate === true || input.isPrivate === "on",
    links: checkedLinks(input.links),
    location: normalizeText(input.location, LOCATION_LENGTH_MAX) || null,
    username: checkedUsername(input.username),
  };
}

async function readAccountEmail(
  session: Session,
  accountId: string,
): Promise<string | null> {
  const [row] = await session.db
    .select({ email: accountEmails.email })
    .from(accountEmails)
    .where(eq(accountEmails.accountId, accountId))
    .limit(1);
  return row?.email ?? null;
}

async function readAccountRow(
  session: Session,
  accountId: string,
): Promise<AccountRow> {
  const [row] = await session.db
    .select(PUBLIC_ACCOUNT_FIELDS)
    .from(accounts)
    .where(eq(accounts.id, accountId))
    .limit(1);
  if (!row) throw new UserError("That account no longer exists", 404);
  return row;
}

export async function getCurrentAccount({
  session,
  userId,
}: {
  session: Session;
  userId: string;
}): Promise<{ account: CurrentAccount }> {
  const [row, email] = await Promise.all([
    readAccountRow(session, userId),
    readAccountEmail(session, userId),
  ]);
  return { account: toCurrentAccount(row, email) };
}

export async function getPublicAccount({
  session,
  username,
}: {
  session: Session;
  username?: string | null;
}): Promise<PublicAccount | null> {
  const identifier = (username ?? "").trim().toLowerCase();
  if (!identifier) return null;

  const [row] = await session.db
    .select(PUBLIC_ACCOUNT_FIELDS)
    .from(accounts)
    .where(
      isUuid(identifier)
        ? or(eq(accounts.username, identifier), eq(accounts.id, identifier))
        : eq(accounts.username, identifier),
    )
    .limit(1);
  return row ? toPublicAccount(row) : null;
}

export async function updateAccount({
  input,
  session,
  userId,
}: {
  input: AccountPatchInput;
  session: Session;
  userId: string;
}): Promise<{ account: CurrentAccount }> {
  const current = await readAccountRow(session, userId);
  const patch = normalizeAccountPatch(mergeAccountPatch(current, input));

  try {
    const [rows, email] = await Promise.all([
      session.call("update_account", {
        p_avatar_url: patch.avatarUrl,
        p_background_url: patch.backgroundUrl,
        p_bio: patch.bio,
        p_display_name: patch.displayName,
        p_is_private: patch.isPrivate,
        p_links: patch.links,
        p_location: patch.location,
        p_username: patch.username,
      }),
      readAccountEmail(session, userId),
    ]);
    const updated = rows[0];
    if (!updated) throw new UserError("That account no longer exists", 404);
    return { account: toCurrentAccount(updated, email) };
  } catch (error) {
    if (pgErrorCode(error) === "23505") {
      throw new UserError("That username is already taken", 409);
    }
    throw error;
  }
}

export async function rememberWatchedPayload(
  session: Session,
  accountId: string,
  tmdbId: number,
  payload: unknown,
): Promise<void> {
  try {
    await session.db
      .update(accountWatched)
      .set({ payload })
      .where(
        and(
          eq(accountWatched.accountId, accountId),
          eq(accountWatched.tmdbId, tmdbId),
        ),
      );
  } catch (error) {
    report("Watched payload", error);
  }
}

export function revalidateAccount(username?: string | null): void {
  if (username) revalidatePath(accountHref(username));
  revalidatePath("/account");
}

export interface AccountCounts {
  followers: number;
  following: number;
  lists: number;
  series: number;
  watched: number;
  watchlist: number;
}

interface AccountPage {
  account: PublicAccount;
  counts: AccountCounts | null;
  isOwner: boolean;
  session: Session;
  viewerId: string | null;
  visible: boolean;
}

export const loadAccountPage = cache(
  async (username: string): Promise<AccountPage> => {
    let handle: string;
    try {
      handle = decodeURIComponent(username);
    } catch {
      notFound();
    }
    const user = await getOptionalUser();
    const session = viewer(user?.id ?? null);
    const account = await getPublicAccount({ session, username: handle });
    if (!account) notFound();
    const [[stats], [shows], [queued]] = await Promise.all([
      session.db
        .select({
          followers: accountStats.followersCount,
          following: accountStats.followingCount,
          lists: accountStats.listsCount,
          watched: accountStats.watchedCount,
          watchlist: accountStats.watchlistCount,
        })
        .from(accountStats)
        .where(eq(accountStats.accountId, account.id)),
      session.db
        .select({ total: count() })
        .from(accountSeries)
        .where(
          and(
            eq(accountSeries.accountId, account.id),
            or(
              isNotNull(accountSeries.cursorSeason),
              gt(accountSeries.rewatchCount, 0),
            ),
          ),
        ),
      session.db
        .select({ total: count() })
        .from(accountSeriesWatchlist)
        .where(eq(accountSeriesWatchlist.accountId, account.id)),
    ]);
    return {
      account,
      counts: stats
        ? {
            ...stats,
            series: shows?.total ?? 0,
            watchlist: stats.watchlist + (queued?.total ?? 0),
          }
        : null,
      isOwner: user?.id === account.id,
      session,
      viewerId: user?.id ?? null,
      visible: Boolean(stats),
    };
  },
);

export async function getAccountLight({
  account,
  session,
}: {
  account: PublicAccount;
  session: Session;
}): Promise<string | null> {
  const own = profileLight(account);
  if (own) return own;
  const [favorite] = await session.db
    .select({ posterPath: accountLikes.posterPath })
    .from(accountFavorites)
    .innerJoin(
      accountLikes,
      and(
        eq(accountLikes.accountId, accountFavorites.accountId),
        eq(accountLikes.tmdbId, accountFavorites.tmdbId),
      ),
    )
    .where(eq(accountFavorites.accountId, account.id))
    .orderBy(asc(accountFavorites.position))
    .limit(1);
  return tmdbImageUrl("poster", favorite?.posterPath ?? null, "w342");
}

interface AccountStats {
  episodesThisYear: number;
  followers: number;
  following: number;
  lists: number;
  thisYear: number;
  watched: number;
  watchlist: number;
}

export interface AccountNumbers {
  activity: ActivityDays;
  stats: AccountStats;
}

async function watchedThisYear(
  session: Session,
  accountId: string,
): Promise<number> {
  const year = `${new Date().getUTCFullYear()}-01-01`;
  const [row] = await session.db
    .select({ total: countDistinct(accountDiary.tmdbId) })
    .from(accountDiary)
    .where(
      and(
        eq(accountDiary.accountId, accountId),
        gte(accountDiary.watchedOn, year),
      ),
    );
  return row?.total ?? 0;
}

async function episodesThisYear(
  session: Session,
  accountId: string,
): Promise<number> {
  const year = `${new Date().getUTCFullYear()}-01-01`;
  const [row] = await session.db
    .select({ total: count() })
    .from(accountSeriesDiary)
    .where(
      and(
        eq(accountSeriesDiary.accountId, accountId),
        gte(accountSeriesDiary.watchedOn, year),
      ),
    );
  return row?.total ?? 0;
}

async function activityDays(
  session: Session,
  accountId: string,
): Promise<ActivityDays> {
  const day = sql<string>`(${accountActivity.createdAt} at time zone 'UTC')::date`;
  const total = sql<number>`count(*)::int`;
  const rows = await session.db
    .select({ day, total })
    .from(accountActivity)
    .where(
      and(
        eq(accountActivity.accountId, accountId),
        gte(accountActivity.createdAt, new Date(activityStart()).toISOString()),
      ),
    )
    .groupBy(day);
  return foldActivityDays(rows).days;
}

export async function getAccountNumbers({
  accountId,
  session,
}: {
  accountId: string;
  session: Session;
}): Promise<AccountNumbers | null> {
  const [[row], thisYear, episodes, activity, [queued]] = await Promise.all([
    session.db
      .select()
      .from(accountStats)
      .where(eq(accountStats.accountId, accountId)),
    watchedThisYear(session, accountId),
    episodesThisYear(session, accountId),
    activityDays(session, accountId),
    session.db
      .select({ total: count() })
      .from(accountSeriesWatchlist)
      .where(eq(accountSeriesWatchlist.accountId, accountId)),
  ]);
  if (!row) return null;

  return {
    activity,
    stats: {
      episodesThisYear: episodes,
      followers: row.followersCount,
      following: row.followingCount,
      lists: row.listsCount,
      thisYear,
      watched: row.watchedCount,
      watchlist: row.watchlistCount + (queued?.total ?? 0),
    },
  };
}

const RECENT = 6;
const WATCHLIST = 9;
const REVIEWS = 3;
const LISTS = 3;
const CONTINUING = 6;

export interface OverviewTitle {
  posterPath: string | null;
  rating: number | null;
  title: string;
  tmdbId: number;
  year: string | null;
}

export interface RecentTitle extends OverviewTitle {
  hasReview: boolean;
  liked: boolean;
  tint: string | null;
}

export interface AccountOverview {
  continuing: Awaited<ReturnType<typeof getSeriesProgress>>;
  favorites: OverviewTitle[];
  lists: AccountList[];
  popular: AccountReview[];
  recent: RecentTitle[];
  reviews: AccountReview[];
  summary: ReviewSummary;
  watchlist: OverviewTitle[];
}

const year = (date: string | null) => date?.slice(0, 4) ?? null;

const scoreOf = (accountId: string) => eq(reviews.accountId, accountId);

function recentTitles(session: Session, accountId: string) {
  return session.db
    .select({
      hasReview: sql<boolean>`coalesce(${reviews.content} <> '', false)`,
      liked: sql<boolean>`${accountLikes.tmdbId} is not null`,
      posterPath: accountWatched.posterPath,
      rating: reviews.rating,
      releaseDate: accountWatched.releaseDate,
      title: accountWatched.title,
      tmdbId: accountWatched.tmdbId,
    })
    .from(accountWatched)
    .leftJoin(
      reviews,
      and(scoreOf(accountId), eq(reviews.tmdbId, accountWatched.tmdbId)),
    )
    .leftJoin(
      accountLikes,
      and(
        eq(accountLikes.accountId, accountId),
        eq(accountLikes.tmdbId, accountWatched.tmdbId),
      ),
    )
    .where(eq(accountWatched.accountId, accountId))
    .orderBy(desc(accountWatched.lastWatchedAt), desc(accountWatched.tmdbId))
    .limit(RECENT);
}

const toTitle = (row: {
  posterPath: string | null;
  rating: string | number | null;
  releaseDate: string | null;
  title: string;
  tmdbId: number;
}): OverviewTitle => ({
  posterPath: row.posterPath,
  rating: row.rating === null ? null : Number(row.rating),
  title: row.title,
  tmdbId: row.tmdbId,
  year: year(row.releaseDate),
});

export async function getAccountOverview({
  accountId,
  session,
  viewerId,
}: {
  accountId: string;
  session: Session;
  viewerId: string | null;
}): Promise<AccountOverview> {
  const [
    favorites,
    recent,
    watchlist,
    written,
    popular,
    summary,
    lists,
    continuing,
  ] = await Promise.all([
    session.db
      .select({
        posterPath: accountLikes.posterPath,
        rating: reviews.rating,
        releaseDate: accountLikes.releaseDate,
        title: accountLikes.title,
        tmdbId: accountLikes.tmdbId,
      })
      .from(accountFavorites)
      .innerJoin(
        accountLikes,
        and(
          eq(accountLikes.accountId, accountFavorites.accountId),
          eq(accountLikes.tmdbId, accountFavorites.tmdbId),
        ),
      )
      .leftJoin(
        reviews,
        and(scoreOf(accountId), eq(reviews.tmdbId, accountFavorites.tmdbId)),
      )
      .where(eq(accountFavorites.accountId, accountId))
      .orderBy(asc(accountFavorites.position))
      .limit(FAVORITES_MAX),
    recentTitles(session, accountId),
    session.db
      .select({
        posterPath: accountWatchlist.posterPath,
        rating: sql<null>`null`,
        releaseDate: accountWatchlist.releaseDate,
        title: accountWatchlist.title,
        tmdbId: accountWatchlist.tmdbId,
      })
      .from(accountWatchlist)
      .where(eq(accountWatchlist.accountId, accountId))
      .orderBy(desc(accountWatchlist.createdAt), desc(accountWatchlist.tmdbId))
      .limit(WATCHLIST),
    getReviewsPage({
      accountId,
      kind: "written",
      session,
      sort: "newest",
      viewerId,
    }),
    getReviewsPage({
      accountId,
      kind: "written",
      session,
      sort: "likes_desc",
      viewerId,
    }),
    getReviewSummary({ accountId, session }),
    getListsPage({ accountId, kind: "movie", session, sort: "updated" }),
    getSeriesProgress(session, accountId, "watching", CONTINUING),
  ]);

  const tints = await Promise.all(
    recent.map(async (row) => {
      const palette = await getAmbientPalette(
        tmdbImageUrl("poster", row.posterPath, "w185"),
      );
      return palette?.regions.bottom.color ?? null;
    }),
  );

  return {
    continuing,
    favorites: favorites.map(toTitle),
    lists: lists.items.slice(0, LISTS),
    recent: recent.map((row, index) => ({
      ...toTitle(row),
      hasReview: Boolean(row.hasReview),
      liked: Boolean(row.liked),
      tint: tints[index] ?? null,
    })),
    popular: popular.items.filter((r) => r.likesCount > 0).slice(0, REVIEWS),
    reviews: written.items.slice(0, REVIEWS),
    summary,
    watchlist: watchlist.map(toTitle),
  };
}

const listOwners = alias(accounts, "list_owners");

const COLUMNS = {
  created_at: accountActivity.createdAt,
  id: accountActivity.id,
  list: {
    id: lists.id,
    owner: listOwners.username,
    slug: lists.slug,
    title: lists.title,
  },
  payload: accountActivity.payload,
  target: {
    id: accounts.id,
    display_name: accounts.displayName,
    username: sql<string>`${accounts.username}`,
  },
  tmdb_id: accountActivity.tmdbId,
  type: accountActivity.type,
};

export async function getActivityPage({
  account,
  group,
  offset = 0,
  session,
}: {
  account: { id: string; username: string };
  group: ActivityGroup;
  offset?: number;
  session: Session;
}): Promise<ActivityPage> {
  const types: readonly string[] = ACTIVITY_GROUPS[group].types;
  const rows = await session.db
    .select(COLUMNS)
    .from(accountActivity)
    .leftJoin(accounts, eq(accounts.id, accountActivity.targetAccountId))
    .leftJoin(lists, eq(lists.id, accountActivity.listId))
    .leftJoin(listOwners, eq(listOwners.id, lists.accountId))
    .where(
      and(
        eq(accountActivity.accountId, account.id),
        types.length > 0
          ? inArray(accountActivity.type, [...types])
          : undefined,
      ),
    )
    .orderBy(desc(accountActivity.createdAt), asc(accountActivity.id))
    .limit(ACTIVITY_PAGE_SIZE + 1)
    .offset(offset);

  const more = rows.length > ACTIVITY_PAGE_SIZE;
  return {
    items: (rows.slice(0, ACTIVITY_PAGE_SIZE) as ActivityRow[]).map((row) =>
      toActivityItem(row, account.username),
    ),
    next: more ? offset + ACTIVITY_PAGE_SIZE : null,
  };
}
