"use server";

import "server-only";
import { and, eq, sql } from "drizzle-orm";
import { z } from "zod";
import { ID, readAction, TMDB_ID, writeAction } from "@/server/action";
import { pgError } from "@/server/db/client";
import { accountDiary, reviews } from "@/server/db/schema";
import type { MovieDetails } from "@/lib/tmdb";
import { getMovieDetails, movieSnapshot } from "@/server/tmdb/client";
import { isReleased } from "@/lib/format";
import { type ActionResult, fail, ok } from "@/lib/result";
import { EMPTY_MOVIE_LOG, MOVIE_LIBRARY_KINDS } from "@/social/diary/model";
import { rememberWatchedPayload } from "@/social/account/queries";
import {
  DIARY_INSERT_ERRORS,
  LIBRARY_MARKS_MAX,
  LIBRARY_TABLES,
  type LibraryMarksResult,
  LOG_WRITE,
  latestToday,
  libraryConflict,
  MOVIE_LOG,
  type MovieLibraryResult,
  type MovieLogResult,
  NOT_OUT_YET,
  readLibraryState,
  readMarkedIds,
  readMovieLog,
  writeLibraryEntry,
} from "./library";

export const getLibraryMarksAction = readAction(
  {
    fallback: "Couldn't load your library. Please try again",
    input: [z.array(TMDB_ID).max(LIBRARY_MARKS_MAX)],
    name: "MovieLibrary marks",
  },
  async ([tmdbIds], { session, userId }): Promise<LibraryMarksResult> => {
    if (!userId || tmdbIds.length === 0) {
      return ok({ watched: [], watchlist: [] });
    }
    const [watched, watchlist] = await Promise.all([
      readMarkedIds(session, LIBRARY_TABLES.watched, userId, tmdbIds),
      readMarkedIds(session, LIBRARY_TABLES.watchlist, userId, tmdbIds),
    ]);
    return ok({ watched, watchlist });
  },
);

export const setMovieLibraryAction = writeAction(
  {
    fallback: "Couldn't update your library. Please try again",
    input: [TMDB_ID, z.enum(MOVIE_LIBRARY_KINDS), z.boolean()],
    name: "MovieLibrary write",
    scope: "library",
  },
  async (
    [tmdbId, kind, active],
    { session, userId },
  ): Promise<MovieLibraryResult> => {
    const problem = await libraryConflict(session, userId, tmdbId, {
      active,
      kind,
    });
    if (problem) return fail(problem);

    let media: MovieDetails | null = null;
    if (active) {
      const result = await getMovieDetails(tmdbId);
      if (!result.success)
        return fail("Couldn't load this movie. Please try again");
      media = result.data;
      if (
        kind !== "watchlist" &&
        !isReleased(media.releaseDate, latestToday())
      ) {
        return fail(NOT_OUT_YET);
      }
    }

    await writeLibraryEntry(session, userId, tmdbId, kind, media);

    return ok({ state: await readLibraryState(session, userId, tmdbId) });
  },
);

export const deleteDiaryEntryAction = writeAction(
  {
    fallback: "Couldn't remove this diary entry. Please try again",
    input: [ID],
    name: "Diary delete",
  },
  async ([id], { session, userId }): Promise<ActionResult> => {
    await session.db
      .delete(accountDiary)
      .where(and(eq(accountDiary.id, id), eq(accountDiary.accountId, userId)));
    return ok();
  },
);

export const getMovieLogAction = readAction(
  {
    fallback: "Couldn't load your log. Please try again",
    input: [TMDB_ID],
    name: "MovieLog read",
  },
  async ([tmdbId], { session, userId }): Promise<MovieLogResult> =>
    ok({
      log: userId
        ? await readMovieLog(session, userId, tmdbId)
        : EMPTY_MOVIE_LOG,
    }),
);

export const saveMovieLogAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't save your log. Please try again",
    input: [TMDB_ID, MOVIE_LOG],
    name: "MovieLog save",
  },
  async ([tmdbId, log], { session, userId }): Promise<MovieLogResult> => {
    const media = await getMovieDetails(tmdbId);
    if (!media.success)
      return fail("Couldn't load this movie. Please try again");
    const { payload, ...snapshot } = movieSnapshot(media.data);
    if (!isReleased(snapshot.releaseDate, latestToday())) {
      return fail(NOT_OUT_YET);
    }
    if (
      log.watchedOn &&
      snapshot.releaseDate &&
      log.watchedOn < snapshot.releaseDate
    ) {
      return fail("This movie wasn't out yet on that day");
    }

    if (log.watchedOn) {
      const before = await readLibraryState(session, userId, tmdbId);
      try {
        await session.db.insert(accountDiary).values({
          accountId: userId,
          ...snapshot,
          isRewatch: before.watched,
          tags: log.tags,
          tmdbId,
          watchedOn: log.watchedOn,
          watchedWith: log.watchedWith,
        });
      } catch (error) {
        const message = pgError(error)?.message ?? "";
        const known = Object.keys(DIARY_INSERT_ERRORS).find((code) =>
          message.includes(code),
        );
        if (known) return fail(DIARY_INSERT_ERRORS[known]);
        throw error;
      }
    } else {
      await writeLibraryEntry(session, userId, tmdbId, "watched", media.data);
    }

    await writeLibraryEntry(
      session,
      userId,
      tmdbId,
      "liked",
      log.liked ? media.data : null,
    );

    const { content, rating } = log.review;
    const isSpoiler = log.review.isSpoiler && content.length > 0;
    if (content || rating !== null) {
      const fields = { ...snapshot, content, isSpoiler, rating };
      await session.db
        .insert(reviews)
        .values({ ...fields, accountId: userId, tmdbId })
        .onConflictDoUpdate({
          set: fields,
          target: [reviews.accountId, reviews.tmdbId],
          targetWhere: sql`${reviews.tmdbId} is not null`,
        });
    } else {
      await session.db
        .delete(reviews)
        .where(and(eq(reviews.accountId, userId), eq(reviews.tmdbId, tmdbId)));
    }

    await rememberWatchedPayload(session, userId, tmdbId, payload);
    return ok({ log: await readMovieLog(session, userId, tmdbId) });
  },
);

export const removeMovieLogAction = writeAction(
  {
    ...LOG_WRITE,
    fallback: "Couldn't remove this movie. Please try again",
    input: [TMDB_ID],
    name: "MovieLog remove",
  },
  async ([tmdbId], { session, userId }): Promise<MovieLogResult> => {
    await session.db
      .delete(reviews)
      .where(and(eq(reviews.accountId, userId), eq(reviews.tmdbId, tmdbId)));
    await writeLibraryEntry(session, userId, tmdbId, "watched", null);
    return ok({ log: await readMovieLog(session, userId, tmdbId) });
  },
);
