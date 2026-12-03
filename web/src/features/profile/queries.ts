import "server-only";
import { cache } from "react";
import { notFound } from "next/navigation";
import {
  and,
  type AnyColumn,
  countDistinct,
  eq,
  gte,
  type SQL,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import type { PublicAccount } from "@/features/account/model";
import { getPublicAccount } from "@/features/account/queries";
import { getOptionalUser } from "@/features/auth/server";
import { type Session, viewer } from "@/infrastructure/db/client";
import {
  accountActivity,
  accountDiary,
  accountStats,
  filmCatalog,
} from "@/infrastructure/db/schema";
import { GENRE_NAMES } from "@/infrastructure/tmdb/model";
import { DAY_MS } from "@/shared/format";
import { QUERY_MAX, type TitleFacets, type TitleFilters } from "./model";

export interface ProfileCounts {
  followers: number;
  following: number;
  lists: number;
  watched: number;
  watchlist: number;
}

const WHOLE = z.int().positive();

export const TITLE_FILTERS = {
  decade: WHOLE.multipleOf(10).nullable().catch(null),
  genre: WHOLE.nullable().catch(null),
  query: z
    .string()
    .catch("")
    .transform((query) => query.slice(0, QUERY_MAX)),
};

interface ProfileContext {
  account: PublicAccount;
  counts: ProfileCounts | null;
  isOwner: boolean;
  session: Session;
  viewerId: string | null;
  visible: boolean;
}

export const loadProfile = cache(
  async (username: string): Promise<ProfileContext> => {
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
    const [stats] = await session.db
      .select({
        followers: accountStats.followersCount,
        following: accountStats.followingCount,
        lists: accountStats.listsCount,
        watched: accountStats.watchedCount,
        watchlist: accountStats.watchlistCount,
      })
      .from(accountStats)
      .where(eq(accountStats.accountId, account.id));
    return {
      account,
      counts: stats ?? null,
      isOwner: user?.id === account.id,
      session,
      viewerId: user?.id ?? null,
      visible: Boolean(stats),
    };
  },
);

const ACTIVITY_WEEKS = 53;

interface ProfileStats {
  followers: number;
  following: number;
  lists: number;
  thisYear: number;
  watched: number;
  watchlist: number;
}

export interface ActivityDays {
  counts: number[];
  from: string;
}

export interface ProfileNumbers {
  activity: ActivityDays;
  stats: ProfileStats;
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

async function activityDays(
  session: Session,
  accountId: string,
): Promise<ActivityDays> {
  const now = Date.now();
  const today = now - (now % DAY_MS);
  const weekday = (new Date(today).getUTCDay() + 6) % 7;
  const from = today - (weekday + (ACTIVITY_WEEKS - 1) * 7) * DAY_MS;

  const day = sql<string>`(${accountActivity.createdAt} at time zone 'UTC')::date`;
  const total = sql<number>`count(*)::int`;
  const rows = await session.db
    .select({ day, total })
    .from(accountActivity)
    .where(
      and(
        eq(accountActivity.accountId, accountId),
        gte(accountActivity.createdAt, new Date(from).toISOString()),
      ),
    )
    .groupBy(day);

  const counts = new Array<number>(
    Math.round((today - from) / DAY_MS) + 1,
  ).fill(0);
  for (const row of rows) {
    const index = Math.round(
      (Date.parse(`${row.day}T00:00:00Z`) - from) / DAY_MS,
    );
    if (index >= 0 && index < counts.length) counts[index] += row.total;
  }
  return { counts, from: new Date(from).toISOString().slice(0, 10) };
}

export async function getProfileNumbers({
  accountId,
  session,
}: {
  accountId: string;
  session: Session;
}): Promise<ProfileNumbers | null> {
  const [[row], thisYear, activity] = await Promise.all([
    session.db
      .select()
      .from(accountStats)
      .where(eq(accountStats.accountId, accountId)),
    watchedThisYear(session, accountId),
    activityDays(session, accountId),
  ]);
  if (!row) return null;

  return {
    activity,
    stats: {
      followers: row.followersCount,
      following: row.followingCount,
      lists: row.listsCount,
      thisYear,
      watched: row.watchedCount,
      watchlist: row.watchlistCount,
    },
  };
}

export function contains(text: string): string {
  return `%${text.replace(/[\\%_]/g, (char) => `\\${char}`)}%`;
}

export function genreIds(payload: AnyColumn): SQL<number[]> {
  return sql<number[]>`case
    when jsonb_typeof(${payload} -> 'genre_ids') = 'array'
      and jsonb_array_length(${payload} -> 'genre_ids') > 0
    then array(select jsonb_array_elements_text(${payload} -> 'genre_ids')::int)
    else coalesce(${filmCatalog.genreIds}, '{}'::int[])
  end`;
}

export function titleConditions(
  filters: TitleFilters,
  columns: { genres: unknown; release: unknown; title: unknown },
): (SQL | undefined)[] {
  const text = filters.query.trim();
  const { decade, genre } = filters;
  return [
    text ? sql`${columns.title} ilike ${contains(text)}` : undefined,
    genre !== null
      ? sql`${columns.genres} @> array[${genre}]::int[]`
      : undefined,
    decade !== null
      ? sql`extract(year from ${columns.release}) between ${decade} and ${decade + 9}`
      : undefined,
  ];
}

export function toFacets(
  rows: { genreIds: number[] | null; releaseDate: string | null }[],
): TitleFacets {
  const names = GENRE_NAMES;
  const genres = new Map<number, number>();
  const decades = new Set<number>();
  for (const row of rows) {
    for (const id of row.genreIds ?? []) {
      if (names[id]) genres.set(id, (genres.get(id) ?? 0) + 1);
    }
    const year = Number(row.releaseDate?.slice(0, 4));
    if (year > 0) decades.add(Math.floor(year / 10) * 10);
  }
  return {
    decades: [...decades].sort((a, b) => b - a),
    genres: [...genres]
      .sort((a, b) => b[1] - a[1])
      .map(([id]) => ({ id, label: names[id] })),
  };
}
