"use server";

import "server-only";
import { and, eq, isNotNull } from "drizzle-orm";
import { z } from "zod";
import {
  ID,
  readAction,
  TMDB_ID,
  writeAction,
  OFFSET,
  oneOf,
  pageLoader,
} from "@/server/action";
import { lists, reviewLikes, reviewReplies, reviews } from "@/server/db/schema";
import { getMovieDetails } from "@/server/tmdb/client";
import { type ActionResult, fail, ok } from "@/lib/result";
import {
  getReplyValidationError,
  getReviewValidationError,
  MOVIE_REVIEW_FILTERS,
  MOVIE_REVIEW_SORTS,
  type MovieReview,
  type ReviewReply,
  REVIEWS_PAGE_SIZE,
  type ReviewStats,
  REVIEW_KINDS,
  REVIEW_SORTS,
} from "./model";
import {
  getMovieReviews,
  getReviewReplies,
  getReviewStats,
  getReviewsPage,
} from "./queries";
import { loadAccountPage } from "@/social/account/queries";
const REVIEW_WRITE = { perMinute: 60, scope: "review-change" } as const;

const USERNAME = z.string().min(1);

export const getMovieReviewsPageAction = readAction(
  {
    fallback: "Couldn't load reviews. Please try again",
    input: [
      TMDB_ID,
      z.object({
        filter: z.enum(MOVIE_REVIEW_FILTERS.map((option) => option.value)),
        from: z.int().min(0),
        limit: z.int().min(1).max(REVIEWS_PAGE_SIZE).default(REVIEWS_PAGE_SIZE),
        sort: z.enum(MOVIE_REVIEW_SORTS.map((option) => option.value)),
        username: z.string().nullable(),
      }),
    ],
    name: "Reviews page read",
  },
  async (
    [tmdbId, { filter, from, limit, sort, username }],
    { session, userId },
  ): Promise<
    ActionResult<{
      reviews: MovieReview[];
      stats: ReviewStats;
      total: number;
      viewerId: string | null;
    }>
  > => {
    const [{ reviews: page, total }, stats] = await Promise.all([
      getMovieReviews({
        session,
        filter,
        from,
        limit,
        sort,
        tmdbId,
        username,
        viewerId: userId,
      }),
      getReviewStats({ session, tmdbId, username }),
    ]);
    return ok({ reviews: page, stats, total, viewerId: userId });
  },
);

export const getMemberReviewAction = readAction(
  {
    fallback: "Couldn't load this review. Please try again",
    input: [TMDB_ID, USERNAME],
    name: "Member review read",
  },
  async (
    [tmdbId, username],
    { session, userId },
  ): Promise<
    ActionResult<{
      film: { posterPath: string | null; title: string; year: number | null };
      review: MovieReview | null;
      viewerId: string | null;
    }>
  > => {
    const [{ reviews: found }, media] = await Promise.all([
      getMovieReviews({
        limit: 1,
        session,
        sort: "newest",
        tmdbId,
        username,
        viewerId: userId,
      }),
      getMovieDetails(tmdbId),
    ]);
    if (!media.success)
      return fail("Couldn't load this movie. Please try again");
    const { posterPath, releaseYear, title } = media.data;
    return ok({
      film: { posterPath, title, year: releaseYear ?? null },
      review: found[0] ?? null,
      viewerId: userId,
    });
  },
);

export const getViewerMovieReviewAction = readAction(
  {
    fallback: "Couldn't load your review. Please try again",
    input: [TMDB_ID],
    name: "Viewer review read",
  },
  async (
    [tmdbId],
    { session, userId },
  ): Promise<ActionResult<{ review: MovieReview | null }>> => {
    if (!userId) return ok({ review: null });
    const { reviews: own } = await getMovieReviews({
      authorId: userId,
      limit: 1,
      session,
      sort: "newest",
      tmdbId,
      viewerId: userId,
    });
    return ok({ review: own[0] ?? null });
  },
);

export const saveListCommentAction = writeAction(
  {
    ...REVIEW_WRITE,
    fallback: "Couldn't post your comment. Please try again",
    input: [
      ID,
      z
        .string()
        .trim()
        .superRefine((content, context) => {
          const problem = getReviewValidationError({
            allowRating: false,
            content,
            rating: null,
            requireText: true,
            textLabel: "comment",
          });
          if (problem) context.addIssue({ code: "custom", message: problem });
        }),
    ],
    name: "List comment",
  },
  async ([listId, content], { session, userId }): Promise<ActionResult> => {
    const [list] = await session.db
      .select({ accountId: lists.accountId })
      .from(lists)
      .where(eq(lists.id, listId))
      .limit(1);
    if (!list) return fail("That list no longer exists");
    if (list.accountId === userId) {
      return fail("You can't comment on your own list");
    }

    await session.db
      .insert(reviews)
      .values({ accountId: userId, content, listId })
      .onConflictDoUpdate({
        set: { content },
        target: [reviews.accountId, reviews.listId],
      });
    return ok();
  },
);

export const deleteReviewAction = writeAction(
  {
    ...REVIEW_WRITE,
    fallback: "Couldn't delete this review. Please try again",
    input: [ID],
    name: "Review delete",
  },
  async ([id], { session, userId }): Promise<ActionResult> => {
    await session.db
      .delete(reviews)
      .where(and(eq(reviews.id, id), eq(reviews.accountId, userId)));
    return ok();
  },
);

export const setReviewLikeAction = writeAction(
  {
    ...REVIEW_WRITE,
    fallback: "Couldn't update your like. Please try again",
    input: [ID, z.boolean()],
    name: "Review like",
  },
  async ([reviewId, liked], { session, userId }): Promise<ActionResult> => {
    if (liked) {
      await session.db
        .insert(reviewLikes)
        .values({ accountId: userId, reviewId })
        .onConflictDoNothing();
    } else {
      await session.db
        .delete(reviewLikes)
        .where(
          and(
            eq(reviewLikes.reviewId, reviewId),
            eq(reviewLikes.accountId, userId),
          ),
        );
    }
    return ok();
  },
);

export const getReviewRepliesAction = readAction(
  {
    fallback: "Couldn't load replies. Please try again",
    input: [ID],
    name: "Review replies read",
  },
  async (
    [reviewId],
    { session, userId },
  ): Promise<ActionResult<{ replies: ReviewReply[] }>> =>
    ok({
      replies: await getReviewReplies({ reviewId, session, viewerId: userId }),
    }),
);

export const postReplyAction = writeAction(
  {
    fallback: "Couldn't post your reply. Please try again",
    input: [
      ID,
      z
        .string()
        .trim()
        .superRefine((content, context) => {
          const problem = getReplyValidationError(content);
          if (problem) context.addIssue({ code: "custom", message: problem });
        }),
    ],
    name: "Review reply",
    perMinute: 30,
    scope: "review-reply",
  },
  async ([reviewId, content], { session, userId }): Promise<ActionResult> => {
    const [review] = await session.db
      .select({ id: reviews.id })
      .from(reviews)
      .where(and(eq(reviews.id, reviewId), isNotNull(reviews.tmdbId)))
      .limit(1);
    if (!review) return fail("That review isn't here anymore");

    await session.db
      .insert(reviewReplies)
      .values({ accountId: userId, content, reviewId });
    return ok();
  },
);

export const deleteReplyAction = writeAction(
  {
    ...REVIEW_WRITE,
    fallback: "Couldn't delete this reply. Please try again",
    input: [ID],
    name: "Review reply delete",
  },
  async ([id], { session }): Promise<ActionResult> => {
    await session.db.delete(reviewReplies).where(eq(reviewReplies.id, id));
    return ok();
  },
);

export const loadReviewsPage = pageLoader(
  z.object({
    kind: oneOf(REVIEW_KINDS, "all"),
    offset: OFFSET,
    sort: oneOf(REVIEW_SORTS, "newest"),
    username: z.string(),
  }),
  async ({ kind, offset, sort, username }) => {
    const { account, session, viewerId } = await loadAccountPage(username);
    return getReviewsPage({
      accountId: account.id,
      kind,
      offset,
      session,
      sort,
      viewerId,
    });
  },
);
