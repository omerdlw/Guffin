import "server-only";
import { report } from "@omerdlw/base-framework/utils";
import {
  and,
  asc,
  desc,
  eq,
  exists,
  ilike,
  inArray,
  isNotNull,
  or,
  type SQL,
  sql,
} from "drizzle-orm";
import { getViewerSession } from "@/server/auth";
import type { Session } from "@/server/db/client";
import {
  accounts,
  filmCatalog,
  listItems,
  listLikes,
  lists,
  reviewLikes,
  reviews,
} from "@/server/db/schema";
import type { PopularList } from "@/social/lists/model";
import { type TitleFacets } from "@/social/account/model";
import { unhidden } from "@/social/safety/queries";
import {
  type EntryFilters,
  type EntrySort,
  LIST_COMMENTS_SHOWN,
  LIST_ITEMS_PAGE_SIZE,
  type ListComment,
  type ListDetail,
  type ListEntriesPage,
  type ListKind,
  LISTS_PAGE_SIZE,
  type ListSort,
  type ListsPage,
} from "@/social/lists/model";
import {
  contains,
  genreIds,
  titleConditions,
  toFacets,
} from "@/social/account/queries";

interface PopularListRow {
  description: string | null;
  id: string;
  items_count: number;
  kind: ListKind;
  likes_count: number;
  owner: {
    avatar_url: string | null;
    display_name: string | null;
    username: string | null;
  } | null;
  reviews_count: number;
  slug: string;
  title: string;
}

const PREVIEW_BATCH = 50;

const POPULAR_LISTS_SHOWN = 3;

const POPULAR_PREVIEW_POSTERS = 5;

function toPopularList(
  row: PopularListRow,
  previews: (string | null)[],
): PopularList {
  return {
    description: row.description ?? "",
    id: row.id,
    itemsCount: row.items_count,
    kind: row.kind,
    likesCount: row.likes_count,
    owner: {
      avatarUrl: row.owner?.avatar_url ?? null,
      displayName: row.owner?.display_name || row.owner?.username || "",
      username: row.owner?.username ?? "",
    },
    previews,
    reviewsCount: row.reviews_count,
    slug: row.slug,
    title: row.title,
  };
}

export async function readListPreviews(
  session: Session,
  listIds: readonly string[],
  limit: number,
  { dropEmpty = false }: { dropEmpty?: boolean } = {},
): Promise<Map<string, (string | null)[]>> {
  const batches: string[][] = [];
  for (let at = 0; at < listIds.length; at += PREVIEW_BATCH) {
    batches.push(listIds.slice(at, at + PREVIEW_BATCH));
  }
  const results = await Promise.all(
    batches.map((batch) =>
      session.call("get_list_previews", { p_limit: limit, p_list_ids: batch }),
    ),
  );

  const previews = new Map<string, (string | null)[]>();
  for (const data of results) {
    for (const item of data) {
      if (dropEmpty && !item.poster_path) continue;
      const posters = previews.get(item.list_id) ?? [];
      posters.push(item.poster_path);
      previews.set(item.list_id, posters);
    }
  }
  return previews;
}

export async function getMoviePopularLists(
  tmdbId: number,
): Promise<PopularList[]> {
  try {
    const session = await getViewerSession();
    const rows: PopularListRow[] = await session.db
      .select({
        description: lists.description,
        id: lists.id,
        items_count: lists.itemsCount,
        kind: lists.kind,
        likes_count: lists.likesCount,
        owner: {
          avatar_url: accounts.avatarUrl,
          display_name: accounts.displayName,
          username: accounts.username,
        },
        reviews_count: lists.reviewsCount,
        slug: lists.slug,
        title: lists.title,
      })
      .from(lists)
      .innerJoin(accounts, eq(accounts.id, lists.accountId))
      .where(
        and(
          eq(lists.isPrivate, false),
          eq(lists.kind, "movie"),
          isNotNull(accounts.username),
          exists(
            session.db
              .select({ one: listItems.listId })
              .from(listItems)
              .where(
                and(
                  eq(listItems.listId, lists.id),
                  eq(listItems.tmdbId, tmdbId),
                ),
              ),
          ),
        ),
      )
      .orderBy(desc(lists.likesCount), desc(lists.itemsCount))
      .limit(POPULAR_LISTS_SHOWN);
    if (rows.length === 0) return [];

    const previews = await readListPreviews(
      session,
      rows.map((row) => row.id),
      POPULAR_PREVIEW_POSTERS,
    );

    return rows.map((row) => toPopularList(row, previews.get(row.id) ?? []));
  } catch (error) {
    report("Popular lists read", error);
    return [];
  }
}

const ORDER: Record<ListSort, SQL> = {
  items: sql`${lists.itemsCount} desc`,
  likes: sql`${lists.likesCount} desc`,
  newest: sql`${lists.createdAt} desc`,
  title: sql`lower(${lists.title}) asc`,
  updated: sql`${lists.updatedAt} desc`,
};

const PREVIEW_POSTERS = 5;

const COLUMNS = {
  description: lists.description,
  id: lists.id,
  isPrivate: lists.isPrivate,
  isRanked: lists.isRanked,
  itemsCount: lists.itemsCount,
  kind: lists.kind,
  likesCount: lists.likesCount,
  reviewsCount: lists.reviewsCount,
  slug: lists.slug,
  title: lists.title,
  updatedAt: lists.updatedAt,
};

export async function getListsPage({
  accountId,
  kind,
  offset = 0,
  query = "",
  session,
  sort,
}: {
  accountId: string;
  kind: ListKind;
  offset?: number;
  query?: string;
  session: Session;
  sort: ListSort;
}): Promise<ListsPage> {
  const text = query.trim();
  const rows = await session.db
    .select(COLUMNS)
    .from(lists)
    .where(
      and(
        eq(lists.accountId, accountId),
        eq(lists.kind, kind),
        text
          ? or(
              ilike(lists.title, contains(text)),
              ilike(lists.description, contains(text)),
            )
          : undefined,
      ),
    )
    .orderBy(ORDER[sort], desc(lists.updatedAt), asc(lists.id))
    .limit(LISTS_PAGE_SIZE + 1)
    .offset(offset);

  const page = rows.slice(0, LISTS_PAGE_SIZE);
  const previews = await readListPreviews(
    session,
    page.map((row) => row.id),
    PREVIEW_POSTERS,
  );
  return {
    items: page.map((row) => ({
      ...row,
      previews: previews.get(row.id) ?? [],
    })),
    next: rows.length > LISTS_PAGE_SIZE ? offset + LISTS_PAGE_SIZE : null,
  };
}

export async function getListDetail({
  accountId,
  session,
  slug,
  viewerId,
}: {
  accountId: string;
  session: Session;
  slug: string;
  viewerId: string | null;
}): Promise<ListDetail | null> {
  const [row] = await session.db
    .select({
      ...COLUMNS,
      posterPath: lists.posterPath,
    })
    .from(lists)
    .where(and(eq(lists.accountId, accountId), eq(lists.slug, slug)))
    .limit(1);
  if (!row) return null;

  const liked = viewerId
    ? (
        await session.db
          .select({ id: listLikes.listId })
          .from(listLikes)
          .where(
            and(
              eq(listLikes.listId, row.id),
              eq(listLikes.accountId, viewerId),
            ),
          )
          .limit(1)
      ).length > 0
    : false;

  return { ...row, liked };
}

function rankedItems(session: Session, listId: string) {
  return session.db
    .select({
      addedAt: sql<string>`${listItems.createdAt}`.as("added_at"),
      genreIds: genreIds(listItems.payload).as("genre_ids"),
      place:
        sql<number>`row_number() over (order by ${listItems.position}, ${listItems.createdAt})`
          .mapWith(Number)
          .as("place"),
      posterPath: listItems.posterPath,
      releaseDate: listItems.releaseDate,
      title: listItems.title,
      tmdbId: listItems.tmdbId,
    })
    .from(listItems)
    .leftJoin(
      filmCatalog,
      and(
        eq(filmCatalog.tmdbId, listItems.tmdbId),
        sql`exists (select 1 from ${lists} where ${lists.id} = ${listItems.listId} and ${lists.kind} = 'movie')`,
      ),
    )
    .where(eq(listItems.listId, listId))
    .as("ranked");
}

export async function getListEntries({
  filters,
  listId,
  limit = LIST_ITEMS_PAGE_SIZE,
  offset = 0,
  session,
}: {
  filters: EntryFilters;
  limit?: number;
  listId: string;
  offset?: number;
  session: Session;
}): Promise<ListEntriesPage> {
  const ranked = rankedItems(session, listId);
  const order: Record<EntrySort, SQL> = {
    added: sql`${ranked.addedAt} desc`,
    position: sql`${ranked.place} asc`,
    release_asc: sql`${ranked.releaseDate} asc nulls last`,
    release_desc: sql`${ranked.releaseDate} desc nulls last`,
    title: sql`lower(${ranked.title}) asc`,
  };
  const rows = await session.db
    .select({
      place: ranked.place,
      posterPath: ranked.posterPath,
      releaseDate: ranked.releaseDate,
      title: ranked.title,
      tmdbId: ranked.tmdbId,
    })
    .from(ranked)
    .where(
      and(
        ...titleConditions(filters, {
          genres: ranked.genreIds,
          release: ranked.releaseDate,
          title: ranked.title,
        }),
      ),
    )
    .orderBy(order[filters.sort], asc(ranked.place))
    .limit(limit + 1)
    .offset(offset);

  return {
    items: rows.slice(0, limit).map((row) => ({
      place: row.place,
      posterPath: row.posterPath,
      title: row.title,
      tmdbId: row.tmdbId,
      year: row.releaseDate?.slice(0, 4) ?? null,
    })),
    next: rows.length > limit ? offset + limit : null,
  };
}

export async function getListFacets({
  listId,
  session,
}: {
  listId: string;
  session: Session;
}): Promise<TitleFacets> {
  const ranked = rankedItems(session, listId);
  const rows = await session.db
    .select({ genreIds: ranked.genreIds, releaseDate: ranked.releaseDate })
    .from(ranked);
  return toFacets(rows);
}

export async function getListComments({
  listId,
  session,
  viewerId,
}: {
  listId: string;
  session: Session;
  viewerId: string | null;
}): Promise<{ comments: ListComment[]; own: string | null }> {
  const rows = await session.db
    .select({
      accountId: reviews.accountId,
      avatarUrl: accounts.avatarUrl,
      content: reviews.content,
      createdAt: reviews.createdAt,
      displayName: accounts.displayName,
      id: reviews.id,
      likesCount: reviews.likesCount,
      username: accounts.username,
    })
    .from(reviews)
    .innerJoin(accounts, eq(accounts.id, reviews.accountId))
    .where(
      and(
        eq(reviews.listId, listId),
        viewerId ? unhidden(reviews.accountId) : undefined,
      ),
    )
    .orderBy(desc(reviews.createdAt), asc(reviews.id))
    .limit(LIST_COMMENTS_SHOWN);

  const shown = rows.filter((row) => row.username);
  const liked =
    viewerId && shown.length > 0
      ? new Set(
          (
            await session.db
              .select({ id: reviewLikes.reviewId })
              .from(reviewLikes)
              .where(
                and(
                  eq(reviewLikes.accountId, viewerId),
                  inArray(
                    reviewLikes.reviewId,
                    shown.map((row) => row.id),
                  ),
                ),
              )
          ).map((row) => row.id),
        )
      : new Set<string>();

  let own: string | null = null;
  if (viewerId) {
    const mine = rows.find((row) => row.accountId === viewerId);
    if (mine) own = mine.content;
    else {
      const [row] = await session.db
        .select({ content: reviews.content })
        .from(reviews)
        .where(and(eq(reviews.listId, listId), eq(reviews.accountId, viewerId)))
        .limit(1);
      own = row?.content ?? null;
    }
  }

  return {
    comments: shown.map((row) => ({
      author: {
        avatarUrl: row.avatarUrl,
        displayName: row.displayName || row.username || "",
        id: row.accountId,
        username: row.username ?? "",
      },
      content: row.content.trim(),
      createdAt: row.createdAt,
      id: row.id,
      liked: liked.has(row.id),
      likesCount: row.likesCount,
    })),
    own,
  };
}
