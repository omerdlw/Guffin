"use server";

import { and, asc, desc, eq, inArray } from "drizzle-orm";
import { z } from "zod";
import {
  ID,
  TMDB_ID,
  writeAction,
  OFFSET,
  oneOf,
  pageLoader,
} from "@/server/action";
import { pgErrorCode, pick, type Session } from "@/server/db/client";
import { listItems, listLikes, lists } from "@/server/db/schema";
import type { MovieDetails } from "@/lib/tmdb";
import { getMovieDetails, movieSnapshot } from "@/server/tmdb/client";
import { type ActionResult, fail, ok } from "@/lib/result";
import {
  LIST_DESCRIPTION_MAX,
  LIST_TITLE_MAX,
  type ListOrderItem,
  type MovieListSummary,
  DEFAULT_ENTRY_FILTERS,
  ENTRY_SORTS,
  LIST_PREVIEW_SHOWN,
  LIST_SORTS,
} from "./model";
import { readListPreviews, getListEntries, getListsPage } from "./queries";
import { loadAccountPage, TITLE_FILTERS } from "@/social/account/queries";
import { getViewerSession } from "@/server/auth";
type MovieListsResult = ActionResult<{
  lists: MovieListSummary[];
  memberships: string[];
}>;

type MovieListChangeResult = ActionResult<{
  inList: boolean;
  list: MovieListSummary;
}>;

interface ListRecord {
  description: string | null;
  id: string;
  is_private: boolean;
  items_count: number;
  poster_path: string | null;
  title: string;
}

const LIST_COLUMNS = pick(lists, [
  "id",
  "title",
  "description",
  "is_private",
  "items_count",
  "poster_path",
]);

const MAX_LISTS = 200;

const PREVIEW_POSTERS = 4;

const LIST_ITEMS_MAX = 2000;

const toListSummary = (
  row: ListRecord,
  previewPosters?: (string | null)[],
): MovieListSummary => ({
  description: row.description,
  id: row.id,
  isPrivate: row.is_private,
  itemsCount: row.items_count,
  posterPath: row.poster_path,
  previewPosters: previewPosters ?? (row.poster_path ? [row.poster_path] : []),
  title: row.title,
});

const NAME_THE_LIST = "Give the list a name of up to 120 characters";

const LIST_TITLE = z.string().trim().min(1).max(LIST_TITLE_MAX);

const LIST_DRAFT = z.object({
  description: z.string().trim().max(LIST_DESCRIPTION_MAX).default(""),
  isPrivate: z.boolean().default(false),
  isRanked: z.boolean().default(false),
  title: LIST_TITLE,
});

const LIST_CHANGE = {
  message: (error: unknown) =>
    pgErrorCode(error) === "54000" ? "That list is full" : null,
  perMinute: 60,
  scope: "lists",
} as const;

async function loadMovie(tmdbId: number): Promise<MovieDetails | null> {
  const result = await getMovieDetails(tmdbId);
  return result.success ? result.data : null;
}

async function addItem(
  session: Session,
  listId: string,
  tmdbId: number,
  movie: MovieDetails,
): Promise<void> {
  const { payload, ...snapshot } = movieSnapshot(movie);
  await session.db
    .insert(listItems)
    .values({ listId, payload, tmdbId, ...snapshot })
    .onConflictDoNothing({ target: [listItems.listId, listItems.tmdbId] });
}

const loadFailure = () => fail("Couldn't load this movie. Please try again");

async function readList(
  session: Session,
  listId: string,
  accountId: string,
): Promise<ListRecord | null> {
  const [row] = await session.db
    .select(LIST_COLUMNS)
    .from(lists)
    .where(and(eq(lists.id, listId), eq(lists.accountId, accountId)))
    .limit(1);
  return row ?? null;
}

async function getMemberships(
  session: Session,
  rows: readonly ListRecord[],
  tmdbId: number,
): Promise<string[]> {
  if (rows.length === 0) return [];
  const data = await session.db
    .select({ listId: listItems.listId })
    .from(listItems)
    .where(
      and(
        eq(listItems.tmdbId, tmdbId),
        inArray(
          listItems.listId,
          rows.map((row) => row.id),
        ),
      ),
    );
  return data.map((item) => item.listId);
}

async function getManyListPreviews(
  session: Session,
  rows: readonly ListRecord[],
): Promise<Map<string, (string | null)[]>> {
  const ids = rows.filter((row) => row.items_count > 0).map((row) => row.id);
  return readListPreviews(session, ids, PREVIEW_POSTERS, { dropEmpty: true });
}

async function getListPreviews(session: Session, listId: string) {
  const data = await session.db
    .select({ posterPath: listItems.posterPath })
    .from(listItems)
    .where(eq(listItems.listId, listId))
    .orderBy(asc(listItems.position))
    .limit(PREVIEW_POSTERS);
  return data.map((item) => item.posterPath).filter(Boolean);
}

export const getMovieListsAction = writeAction(
  {
    fallback: "Couldn't load your lists. Please try again",
    input: [TMDB_ID],
    name: "MovieLists read",
    perMinute: null,
  },
  async ([tmdbId], { session, userId }): Promise<MovieListsResult> => {
    const rows = await session.db
      .select(LIST_COLUMNS)
      .from(lists)
      .where(eq(lists.accountId, userId))
      .orderBy(desc(lists.updatedAt))
      .limit(MAX_LISTS);

    const [memberships, previews] = await Promise.all([
      getMemberships(session, rows, tmdbId),
      getManyListPreviews(session, rows),
    ]);

    return ok({
      lists: rows.map((row) => toListSummary(row, previews.get(row.id) ?? [])),
      memberships,
    });
  },
);

export const setMovieListMembershipAction = writeAction(
  {
    ...LIST_CHANGE,
    fallback: "Couldn't update your list. Please try again",
    input: [TMDB_ID, ID, z.boolean()],
    name: "MovieLists write",
  },
  async (
    [tmdbId, listId, active],
    { session, userId },
  ): Promise<MovieListChangeResult> => {
    if (!(await readList(session, listId, userId))) {
      return fail("That list no longer exists");
    }

    if (active) {
      const movie = await loadMovie(tmdbId);
      if (!movie) return loadFailure();
      await addItem(session, listId, tmdbId, movie);
    } else {
      await session.db
        .delete(listItems)
        .where(and(eq(listItems.listId, listId), eq(listItems.tmdbId, tmdbId)));
    }

    const list = await readList(session, listId, userId);
    if (!list) return fail("That list no longer exists");
    const previews = await getListPreviews(session, listId);
    return ok({ inList: active, list: toListSummary(list, previews) });
  },
);

export const createMovieListAction = writeAction(
  {
    ...LIST_CHANGE,
    fallback: "Couldn't create your list. Please try again",
    input: [TMDB_ID, LIST_TITLE, z.boolean()],
    invalid: NAME_THE_LIST,
    name: "MovieLists create",
  },
  async (
    [tmdbId, title, isPrivate],
    { session, userId },
  ): Promise<MovieListChangeResult> => {
    const movie = await loadMovie(tmdbId);
    if (!movie) return loadFailure();

    const [created] = await session.db
      .insert(lists)
      .values({ accountId: userId, isPrivate, title })
      .returning(LIST_COLUMNS);
    if (!created) throw new Error("List insert returned no row");

    await addItem(session, created.id, tmdbId, movie);

    const list = await readList(session, created.id, userId);
    const previews = await getListPreviews(session, created.id);
    return ok({
      inList: true,
      list: toListSummary(list ?? created, previews),
    });
  },
);

export const setListLikeAction = writeAction(
  {
    fallback: "Couldn't update your like. Please try again",
    input: [ID, z.boolean()],
    name: "List like",
  },
  async ([listId, liked], { session, userId }): Promise<ActionResult> => {
    const [list] = await session.db
      .select({ accountId: lists.accountId })
      .from(lists)
      .where(eq(lists.id, listId))
      .limit(1);
    if (!list) return fail("That list no longer exists");
    if (list.accountId === userId) {
      return fail("You can't like your own list");
    }

    if (liked) {
      await session.db
        .insert(listLikes)
        .values({ accountId: userId, listId })
        .onConflictDoNothing();
    } else {
      await session.db
        .delete(listLikes)
        .where(
          and(eq(listLikes.listId, listId), eq(listLikes.accountId, userId)),
        );
    }
    return ok();
  },
);

export const saveListAction = writeAction(
  {
    fallback: "Couldn't save your list. Please try again",
    input: [ID.nullable(), LIST_DRAFT],
    invalid: NAME_THE_LIST,
    name: "List save",
  },
  async (
    [id, list],
    { session, userId },
  ): Promise<ActionResult<{ slug: string }>> => {
    const [saved] = id
      ? await session.db
          .update(lists)
          .set(list)
          .where(and(eq(lists.id, id), eq(lists.accountId, userId)))
          .returning({ slug: lists.slug })
      : await session.db
          .insert(lists)
          .values({ ...list, accountId: userId })
          .returning({ slug: lists.slug });
    if (!saved) return fail("That list no longer exists");
    return ok({ slug: saved.slug });
  },
);

export const deleteListAction = writeAction(
  {
    fallback: "Couldn't delete this list. Please try again",
    input: [ID],
    name: "List delete",
  },
  async ([listId], { session, userId }): Promise<ActionResult> => {
    await session.db
      .delete(lists)
      .where(and(eq(lists.id, listId), eq(lists.accountId, userId)));
    return ok();
  },
);

export const getListOrderAction = writeAction(
  {
    fallback: "Couldn't load this list. Please try again",
    input: [ID],
    name: "List order read",
  },
  async (
    [listId],
    { session, userId },
  ): Promise<ActionResult<{ items: ListOrderItem[] }>> => {
    const [list] = await session.db
      .select({ id: lists.id })
      .from(lists)
      .where(and(eq(lists.id, listId), eq(lists.accountId, userId)))
      .limit(1);
    if (!list) return fail("That list no longer exists");

    const data = await session.db
      .select({
        posterPath: listItems.posterPath,
        releaseDate: listItems.releaseDate,
        title: listItems.title,
        tmdbId: listItems.tmdbId,
      })
      .from(listItems)
      .where(eq(listItems.listId, listId))
      .orderBy(asc(listItems.position))
      .limit(LIST_ITEMS_MAX);
    return ok({
      items: data.map((row) => ({
        posterPath: row.posterPath,
        title: row.title,
        tmdbId: row.tmdbId,
        year: row.releaseDate ? row.releaseDate.slice(0, 4) : null,
      })),
    });
  },
);

export const reorderListAction = writeAction(
  {
    fallback: "Couldn't save the new order. Please try again",
    input: [ID, z.array(TMDB_ID).min(1).max(LIST_ITEMS_MAX)],
    name: "List reorder",
  },
  async ([listId, tmdbIds], { session }): Promise<ActionResult> => {
    try {
      await session.call("reorder_list_items", {
        p_list_id: listId,
        p_tmdb_ids: tmdbIds,
      });
    } catch (error) {
      if (pgErrorCode(error) === "22023") {
        return fail(
          "The list changed while you were arranging it. Please try again",
        );
      }
      throw error;
    }
    return ok();
  },
);

export const loadListsPage = pageLoader(
  z.object({
    offset: OFFSET,
    query: TITLE_FILTERS.query,
    sort: oneOf(LIST_SORTS, "updated"),
    username: z.string(),
  }),
  async ({ offset, query, sort, username }) => {
    const { account, session } = await loadAccountPage(username);
    return getListsPage({
      accountId: account.id,
      offset,
      query,
      session,
      sort,
    });
  },
);

export const loadListEntries = pageLoader(
  z.object({
    filters: z.object({
      ...TITLE_FILTERS,
      sort: oneOf(ENTRY_SORTS, "position"),
    }),
    listId: ID,
    offset: OFFSET,
  }),
  async ({ filters, listId, offset }) =>
    getListEntries({
      filters,
      listId,
      offset,
      session: await getViewerSession(),
    }),
);

export const loadListPreview = pageLoader(
  z.object({ listId: ID }),
  async ({ listId }) =>
    getListEntries({
      filters: { ...DEFAULT_ENTRY_FILTERS },
      limit: LIST_PREVIEW_SHOWN,
      listId,
      session: await getViewerSession(),
    }),
);
