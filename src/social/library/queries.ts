import "server-only";
import {
  and,
  type AnyColumn,
  desc,
  eq,
  gt,
  isNotNull,
  isNull,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { z } from "zod";
import type { Session } from "@/server/db/client";
import {
  accountFavorites,
  accountLikes,
  accountSeries,
  accountSeriesDiary,
  accountSeriesFavorites,
  accountSeriesLikes,
  accountSeriesReviewLikes,
  accountSeriesReviews,
  accountSeriesWatchlist,
  accountWatched,
  accountWatchlist,
  filmCatalog,
} from "@/server/db/schema";
import { GENRE_NAMES } from "@/lib/tmdb";
import {
  LIBRARY_PAGE_SIZE,
  type LibraryFilters,
  type LibraryKind,
  type LibraryPage,
  type LibrarySort,
  QUERY_MAX,
  type SeriesSegment,
  type SeriesShelfKind,
  type TitleFacets,
  type TitleFilters,
} from "./model";

const WHOLE = z.int().positive();

export const TITLE_FILTERS = {
  decade: WHOLE.multipleOf(10).nullable().catch(null),
  genre: WHOLE.nullable().catch(null),
  query: z
    .string()
    .catch("")
    .transform((query) => query.slice(0, QUERY_MAX)),
};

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

const TABLES = {
  likes: accountLikes,
  watched: accountWatched,
  watchlist: accountWatchlist,
} as const;

function shelf(session: Session, kind: LibraryKind, accountId: string) {
  const table = TABLES[kind];
  return session.db
    .select({
      addedAt: sql<string>`${
        kind === "watched" ? accountWatched.lastWatchedAt : table.createdAt
      }`.as("added_at"),
      genreIds: genreIds(table.payload).as("genre_ids"),
      posterPath: table.posterPath,
      releaseDate: table.releaseDate,
      title: table.title,
      tmdbId: table.tmdbId,
    })
    .from(table)
    .leftJoin(filmCatalog, eq(filmCatalog.tmdbId, table.tmdbId))
    .where(eq(table.accountId, accountId))
    .as("shelf");
}

export async function getLibraryPage({
  accountId,
  filters,
  kind,
  offset = 0,
  session,
}: {
  accountId: string;
  filters: LibraryFilters;
  kind: LibraryKind;
  offset?: number;
  session: Session;
}): Promise<LibraryPage> {
  const rows = shelf(session, kind, accountId);
  const order: Record<LibrarySort, SQL> = {
    added_asc: sql`${rows.addedAt} asc`,
    added_desc: sql`${rows.addedAt} desc`,
    release_asc: sql`${rows.releaseDate} asc nulls last`,
    release_desc: sql`${rows.releaseDate} desc nulls last`,
    title: sql`lower(${rows.title}) asc`,
  };
  const [page, pinned] = await Promise.all([
    session.db
      .select({
        posterPath: rows.posterPath,
        releaseDate: rows.releaseDate,
        title: rows.title,
        tmdbId: rows.tmdbId,
      })
      .from(rows)
      .where(
        and(
          ...titleConditions(filters, {
            genres: rows.genreIds,
            release: rows.releaseDate,
            title: rows.title,
          }),
        ),
      )
      .orderBy(order[filters.sort], desc(rows.tmdbId))
      .limit(LIBRARY_PAGE_SIZE + 1)
      .offset(offset),
    kind === "likes"
      ? session.db
          .select({ tmdbId: accountFavorites.tmdbId })
          .from(accountFavorites)
          .where(eq(accountFavorites.accountId, accountId))
      : Promise.resolve([]),
  ]);
  const favorites = new Set(pinned.map((row) => row.tmdbId));

  return {
    items: page.slice(0, LIBRARY_PAGE_SIZE).map((row) => ({
      pinned: favorites.has(row.tmdbId),
      posterPath: row.posterPath,
      title: row.title,
      tmdbId: row.tmdbId,
      year: row.releaseDate?.slice(0, 4) ?? null,
    })),
    next: page.length > LIBRARY_PAGE_SIZE ? offset + LIBRARY_PAGE_SIZE : null,
  };
}

export async function getLibraryFacets({
  accountId,
  kind,
  session,
}: {
  accountId: string;
  kind: LibraryKind;
  session: Session;
}): Promise<TitleFacets | null> {
  const rows = shelf(session, kind, accountId);
  const all = await session.db
    .select({ genreIds: rows.genreIds, releaseDate: rows.releaseDate })
    .from(rows);
  return all.length > 0 ? toFacets(all) : null;
}

const SERIES_LIMIT = 120;

const SERIES_ACTIVITY_LIMIT = 100;

const SERIES_DIARY_LIMIT = 300;

interface SeriesOptions {
  filters?: LibraryFilters;
  limit?: number;
}

const seriesGenres = (payload: AnyColumn): SQL<number[]> =>
  sql<number[]>`case
    when jsonb_typeof(${payload} -> 'genre_ids') = 'array'
    then array(select jsonb_array_elements_text(${payload} -> 'genre_ids')::int)
    else '{}'::int[]
  end`;

function seriesNarrowing(
  filters: LibraryFilters | undefined,
  table: {
    firstAirDate: AnyColumn;
    payload: AnyColumn;
    title: AnyColumn;
  },
): SQL | undefined {
  if (!filters) return undefined;
  return and(
    ...titleConditions(filters, {
      genres: seriesGenres(table.payload),
      release: table.firstAirDate,
      title: table.title,
    }),
  );
}

function seriesOrder(
  sort: LibrarySort,
  table: { added: AnyColumn; firstAirDate: AnyColumn; title: AnyColumn },
): SQL[] {
  const order: Record<LibrarySort, SQL> = {
    added_asc: sql`${table.added} asc nulls last`,
    added_desc: sql`${table.added} desc nulls last`,
    release_asc: sql`${table.firstAirDate} asc nulls last`,
    release_desc: sql`${table.firstAirDate} desc nulls last`,
    title: sql`lower(${table.title}) asc`,
  };
  return [order[sort]];
}

export function seriesProgressWhere(segment: SeriesSegment, accountId: string) {
  return and(
    eq(accountSeries.accountId, accountId),
    or(
      isNotNull(accountSeries.cursorSeason),
      gt(accountSeries.rewatchCount, 0),
    ),
    segment === "completed"
      ? isNotNull(accountSeries.completedAt)
      : isNull(accountSeries.completedAt),
  );
}

export function getSeriesProgress(
  session: Session,
  accountId: string,
  segment: SeriesSegment,
  { filters, limit = SERIES_LIMIT }: SeriesOptions = {},
) {
  return session.db
    .select({
      airedTotal: accountSeries.airedTotal,
      posterPath: accountSeries.posterPath,
      title: accountSeries.title,
      tmdbId: accountSeries.tmdbId,
      watchedCount: accountSeries.watchedCount,
    })
    .from(accountSeries)
    .where(
      and(
        seriesProgressWhere(segment, accountId),
        seriesNarrowing(filters, accountSeries),
      ),
    )
    .orderBy(
      ...seriesOrder(filters?.sort ?? "added_desc", {
        added: accountSeries.lastWatchedAt,
        firstAirDate: accountSeries.firstAirDate,
        title: accountSeries.title,
      }),
    )
    .limit(limit);
}

export async function getSeriesProgressFacets(
  session: Session,
  accountId: string,
  segment: SeriesSegment,
): Promise<TitleFacets | null> {
  const all = await session.db
    .select({
      genreIds: seriesGenres(accountSeries.payload),
      releaseDate: accountSeries.firstAirDate,
    })
    .from(accountSeries)
    .where(seriesProgressWhere(segment, accountId));
  return all.length > 0 ? toFacets(all) : null;
}

const SERIES_SHELVES = {
  likes: accountSeriesLikes,
  watchlist: accountSeriesWatchlist,
} as const;

export function getSeriesShelf(
  session: Session,
  accountId: string,
  kind: SeriesShelfKind,
  filters?: LibraryFilters,
) {
  const table = SERIES_SHELVES[kind];
  return session.db
    .select({
      posterPath: table.posterPath,
      title: table.title,
      tmdbId: table.tmdbId,
    })
    .from(table)
    .where(and(eq(table.accountId, accountId), seriesNarrowing(filters, table)))
    .orderBy(
      ...seriesOrder(filters?.sort ?? "added_desc", {
        added: table.createdAt,
        firstAirDate: table.firstAirDate,
        title: table.title,
      }),
    )
    .limit(SERIES_LIMIT);
}

export async function getSeriesShelfFacets(
  session: Session,
  accountId: string,
  kind: SeriesShelfKind,
): Promise<TitleFacets | null> {
  const table = SERIES_SHELVES[kind];
  const all = await session.db
    .select({
      genreIds: seriesGenres(table.payload),
      releaseDate: table.firstAirDate,
    })
    .from(table)
    .where(eq(table.accountId, accountId));
  return all.length > 0 ? toFacets(all) : null;
}

export async function getSeriesFavoriteIds(
  session: Session,
  accountId: string,
): Promise<Set<number>> {
  const rows = await session.db
    .select({ tmdbId: accountSeriesFavorites.tmdbId })
    .from(accountSeriesFavorites)
    .where(eq(accountSeriesFavorites.accountId, accountId));
  return new Set(rows.map((row) => row.tmdbId));
}

export function seriesReviewColumns(viewerId: string | null) {
  const likes = accountSeriesReviewLikes;
  const mine = and(
    eq(likes.authorId, accountSeriesReviews.accountId),
    eq(likes.tmdbId, accountSeriesReviews.tmdbId),
  );
  return {
    authorId: accountSeriesReviews.accountId,
    content: accountSeriesReviews.content,
    firstAirDate: accountSeriesReviews.firstAirDate,
    isSpoiler: accountSeriesReviews.isSpoiler,
    liked: viewerId
      ? sql<boolean>`exists (select 1 from ${likes} where ${mine} and ${eq(likes.accountId, viewerId)})`
      : sql<boolean>`false`,
    likes: sql<number>`(select count(*) from ${likes} where ${mine})`.mapWith(
      Number,
    ),
    posterPath: accountSeriesReviews.posterPath,
    rating: accountSeriesReviews.rating,
    title: accountSeriesReviews.title,
    tmdbId: accountSeriesReviews.tmdbId,
    updatedAt: accountSeriesReviews.updatedAt,
  };
}

export function getSeriesReviews(
  session: Session,
  accountId: string,
  viewerId: string | null,
) {
  return session.db
    .select(seriesReviewColumns(viewerId))
    .from(accountSeriesReviews)
    .where(eq(accountSeriesReviews.accountId, accountId))
    .orderBy(desc(accountSeriesReviews.updatedAt))
    .limit(SERIES_ACTIVITY_LIMIT);
}

export function getSeriesDiary(session: Session, accountId: string) {
  return session.db
    .select()
    .from(accountSeriesDiary)
    .where(eq(accountSeriesDiary.accountId, accountId))
    .orderBy(
      desc(accountSeriesDiary.watchedOn),
      desc(accountSeriesDiary.watchedAt),
    )
    .limit(SERIES_DIARY_LIMIT);
}
