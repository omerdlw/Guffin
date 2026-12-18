import "server-only";
import { and, desc, eq, gt, isNotNull, or, sql } from "drizzle-orm";
import { admin } from "@/server/db/client";
import {
  accountSeries,
  accounts,
  authUsers,
  filmCatalog,
  filmStats,
  lists,
} from "@/server/db/schema";

export interface SitemapRow {
  id: number;
  updatedAt: string | null;
}

export interface SitemapProfile {
  updatedAt: string | null;
  username: string;
}

export interface SitemapList {
  slug: string;
  updatedAt: string | null;
  username: string;
}

export interface SitemapSources {
  lists: SitemapList[];
  movies: SitemapRow[];
  profiles: SitemapProfile[];
  series: SitemapRow[];
}

/** One sitemap file holds 50,000 addresses; these keep the total under it. */
export const SITEMAP_LIMITS = Object.freeze({
  lists: 8_000,
  movies: 24_000,
  profiles: 8_000,
  series: 8_000,
});

const publicAccount = and(
  eq(accounts.isPrivate, false),
  eq(accounts.isActive, true),
  isNotNull(accounts.username),
  eq(authUsers.isSeed, false),
);

function mergeRows(
  groups: readonly SitemapRow[][],
  limit: number,
): SitemapRow[] {
  const seen = new Map<number, SitemapRow>();
  for (const rows of groups) {
    for (const row of rows) {
      const kept = seen.get(row.id);
      if (!kept) seen.set(row.id, row);
      else if (
        row.updatedAt &&
        (!kept.updatedAt || row.updatedAt > kept.updatedAt)
      )
        kept.updatedAt = row.updatedAt;
    }
  }
  return [...seen.values()].slice(0, limit);
}

async function movies(): Promise<SitemapRow[]> {
  const { db } = admin();
  const [logged, catalog] = await Promise.all([
    db
      .select({ id: filmStats.tmdbId, updatedAt: filmStats.updatedAt })
      .from(filmStats)
      .where(
        or(
          gt(filmStats.watchedCount, 0),
          gt(filmStats.reviewsCount, 0),
          gt(filmStats.listedCount, 0),
          gt(filmStats.likedCount, 0),
        ),
      )
      .orderBy(desc(filmStats.watchedCount), desc(filmStats.reviewsCount))
      .limit(SITEMAP_LIMITS.movies),
    db
      .select({ id: filmCatalog.tmdbId, updatedAt: filmCatalog.updatedAt })
      .from(filmCatalog)
      .where(eq(filmCatalog.eligible, true))
      .orderBy(desc(filmCatalog.popularity))
      .limit(SITEMAP_LIMITS.movies),
  ]);
  return mergeRows([logged, catalog], SITEMAP_LIMITS.movies);
}

async function series(): Promise<SitemapRow[]> {
  const rows = await admin()
    .db.select({
      id: accountSeries.tmdbId,
      updatedAt: sql<string>`max(${accountSeries.updatedAt})`,
    })
    .from(accountSeries)
    .groupBy(accountSeries.tmdbId)
    .orderBy(sql`count(*) desc`)
    .limit(SITEMAP_LIMITS.series);
  return rows.map((row) => ({ id: row.id, updatedAt: row.updatedAt ?? null }));
}

async function profiles(): Promise<SitemapProfile[]> {
  const rows = await admin()
    .db.select({ updatedAt: accounts.updatedAt, username: accounts.username })
    .from(accounts)
    .innerJoin(authUsers, eq(authUsers.id, accounts.id))
    .where(publicAccount)
    .orderBy(desc(accounts.updatedAt))
    .limit(SITEMAP_LIMITS.profiles);
  return rows.flatMap((row) =>
    row.username ? [{ updatedAt: row.updatedAt, username: row.username }] : [],
  );
}

async function publicLists(): Promise<SitemapList[]> {
  const rows = await admin()
    .db.select({
      slug: lists.slug,
      updatedAt: lists.updatedAt,
      username: accounts.username,
    })
    .from(lists)
    .innerJoin(accounts, eq(accounts.id, lists.accountId))
    .innerJoin(authUsers, eq(authUsers.id, accounts.id))
    .where(
      and(eq(lists.isPrivate, false), gt(lists.itemsCount, 0), publicAccount),
    )
    .orderBy(desc(lists.likesCount), desc(lists.updatedAt))
    .limit(SITEMAP_LIMITS.lists);
  return rows.flatMap((row) =>
    row.username
      ? [{ slug: row.slug, updatedAt: row.updatedAt, username: row.username }]
      : [],
  );
}

/**
 * What the sitemap lists beyond the fixed pages: films and series that members
 * logged or that the catalogue tracks, and public profiles and lists of active,
 * non-test accounts. Private accounts and private lists never appear.
 */
export async function getSitemapSources(): Promise<SitemapSources> {
  const [movieRows, seriesRows, profileRows, listRows] = await Promise.all([
    movies(),
    series(),
    profiles(),
    publicLists(),
  ]);
  return {
    lists: listRows,
    movies: movieRows,
    profiles: profileRows,
    series: seriesRows,
  };
}
