import "server-only";
import {
  and,
  asc,
  count,
  eq,
  gte,
  inArray,
  isNotNull,
  lt,
  ne,
  type SQL,
  sql,
} from "drizzle-orm";
import type { Session } from "@/server/db/client";
import {
  accountLikes,
  accounts,
  reviewLikes,
  reviewReplies,
  reviews,
} from "@/server/db/schema";
import type {
  MovieReview,
  MovieReviewFilter,
  MovieReviewSort,
  ReviewReply,
  ReviewStats,
} from "@/social/reviews/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getAmbientPalette } from "@/server/tmdb/client";
import { unhidden } from "@/social/safety/queries";
import {
  type ReviewKind,
  REVIEWS_PAGE_SIZE,
  type ReviewSort,
  type ReviewsPage,
  type ReviewSummary,
} from "@/social/reviews/model";

interface ReviewRow {
  author: {
    avatar_url: string | null;
    display_name: string | null;
    id: string;
    username: string;
  } | null;
  content: string;
  created_at: string;
  id: string;
  is_spoiler: boolean;
  likes_count: number;
  rating: number | null;
  updated_at: string;
}

const REVIEW_COLUMNS = {
  author: {
    avatar_url: accounts.avatarUrl,
    display_name: accounts.displayName,
    id: accounts.id,
    username: sql<string>`${accounts.username}`,
  },
  content: reviews.content,
  created_at: reviews.createdAt,
  id: reviews.id,
  is_spoiler: reviews.isSpoiler,
  likes_count: reviews.likesCount,
  rating: reviews.rating,
  updated_at: reviews.updatedAt,
};

const REVIEW_ORDER: Record<MovieReviewSort, SQL> = {
  likes_asc: sql`${reviews.likesCount} asc nulls last`,
  likes_desc: sql`${reviews.likesCount} desc nulls last`,
  newest: sql`${reviews.updatedAt} desc nulls last`,
  oldest: sql`${reviews.updatedAt} asc nulls last`,
  rating_asc: sql`${reviews.rating} asc nulls last`,
  rating_desc: sql`${reviews.rating} desc nulls last`,
};

function toMovieReview(
  row: ReviewRow,
  author: NonNullable<ReviewRow["author"]>,
  liked: boolean,
  lovedBy: ReadonlySet<string>,
): MovieReview {
  return {
    author: {
      avatarUrl: author.avatar_url,
      displayName: author.display_name || author.username,
      id: author.id,
      username: author.username,
    },
    authorLiked: lovedBy.has(author.id),
    content: row.content,
    createdAt: row.created_at,
    id: row.id,
    isSpoiler: row.is_spoiler,
    liked,
    likesCount: row.likes_count,
    rating: row.rating === null ? null : Number(row.rating),
    updatedAt: row.updated_at,
  };
}

export async function getMovieReviews({
  authorId,
  filter = "all",
  from = 0,
  limit,
  session,
  sort,
  tmdbId,
  username,
  viewerId,
}: {
  authorId?: string | null;
  filter?: MovieReviewFilter;
  from?: number;
  limit: number;
  session: Session;
  sort: MovieReviewSort;
  tmdbId: number;
  username?: string | null;
  viewerId: string | null;
}): Promise<{ reviews: MovieReview[]; total: number }> {
  const conditions: (SQL | undefined)[] = [eq(reviews.tmdbId, tmdbId)];
  if (authorId) conditions.push(eq(reviews.accountId, authorId));
  if (username) conditions.push(eq(accounts.username, username.toLowerCase()));
  if (viewerId && !authorId && !username)
    conditions.push(unhidden(reviews.accountId));
  if (filter === "written") conditions.push(ne(reviews.content, ""));
  else if (filter !== "all") {
    const stars = Number(filter);
    conditions.push(gte(reviews.rating, stars), lt(reviews.rating, stars + 1));
  }
  const where = and(...conditions);

  const [rows, [counted]] = await Promise.all([
    session.db
      .select(REVIEW_COLUMNS)
      .from(reviews)
      .innerJoin(accounts, eq(accounts.id, reviews.accountId))
      .where(where)
      .orderBy(REVIEW_ORDER[sort], asc(reviews.id))
      .limit(limit)
      .offset(from),
    session.db
      .select({ total: count() })
      .from(reviews)
      .innerJoin(accounts, eq(accounts.id, reviews.accountId))
      .where(where),
  ]);

  const authors = rows.map((row) => row.author.id);
  const [likes, fans] = await Promise.all([
    viewerId && rows.length > 0
      ? session.db
          .select({ reviewId: reviewLikes.reviewId })
          .from(reviewLikes)
          .where(
            and(
              eq(reviewLikes.accountId, viewerId),
              inArray(
                reviewLikes.reviewId,
                rows.map((row) => row.id),
              ),
            ),
          )
      : [],
    authors.length > 0
      ? session.db
          .select({ accountId: accountLikes.accountId })
          .from(accountLikes)
          .where(
            and(
              eq(accountLikes.tmdbId, tmdbId),
              inArray(accountLikes.accountId, authors),
            ),
          )
      : [],
  ]);
  const liked = new Set(likes.map((like) => like.reviewId));
  const lovedBy = new Set(fans.map((fan) => fan.accountId));

  return {
    reviews: rows.map((row) =>
      toMovieReview(row, row.author, liked.has(row.id), lovedBy),
    ),
    total: counted?.total ?? 0,
  };
}

export async function getReviewStats({
  session,
  tmdbId,
  username,
}: {
  session: Session;
  tmdbId: number;
  username?: string | null;
}): Promise<ReviewStats> {
  const data = await session.call("get_review_stats", {
    p_tmdb_id: tmdbId,
    p_username: username ? username.toLowerCase() : null,
  });

  const stats = data[0];
  const average = stats?.average ?? null;
  return {
    average: average === null ? null : Number(average),
    rated: Number(stats?.rated ?? 0),
    total: Number(stats?.total ?? 0),
  };
}

const ORDER: Record<ReviewSort, SQL> = {
  likes_desc: sql`${reviews.likesCount} desc`,
  newest: sql`${reviews.updatedAt} desc`,
  oldest: sql`${reviews.updatedAt} asc`,
  rating_asc: sql`${reviews.rating} asc nulls last`,
  rating_desc: sql`${reviews.rating} desc nulls last`,
};

function theirs(accountId: string) {
  return and(eq(reviews.accountId, accountId), isNotNull(reviews.tmdbId));
}

export async function getReviewsPage({
  accountId,
  kind,
  offset = 0,
  session,
  sort,
  viewerId,
}: {
  accountId: string;
  kind: ReviewKind;
  offset?: number;
  session: Session;
  sort: ReviewSort;
  viewerId: string | null;
}): Promise<ReviewsPage> {
  const rows = await session.db
    .select({
      content: reviews.content,
      id: reviews.id,
      isSpoiler: reviews.isSpoiler,
      likesCount: reviews.likesCount,
      posterPath: reviews.posterPath,
      rating: reviews.rating,
      releaseDate: reviews.releaseDate,
      title: reviews.title,
      tmdbId: reviews.tmdbId,
      updatedAt: reviews.updatedAt,
    })
    .from(reviews)
    .where(
      and(
        theirs(accountId),
        kind === "written" ? ne(reviews.content, "") : undefined,
        kind === "ratings" ? eq(reviews.content, "") : undefined,
      ),
    )
    .orderBy(ORDER[sort], sql`${reviews.updatedAt} desc`, asc(reviews.id))
    .limit(REVIEWS_PAGE_SIZE + 1)
    .offset(offset);

  const page = rows.slice(0, REVIEWS_PAGE_SIZE);
  const liked =
    viewerId && page.length > 0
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
                    page.map((row) => row.id),
                  ),
                ),
              )
          ).map((row) => row.id),
        )
      : new Set<string>();
  const ids = page.flatMap((row) => (row.tmdbId === null ? [] : [row.tmdbId]));
  const filmLiked = new Set(
    ids.length > 0
      ? (
          await session.db
            .select({ tmdbId: accountLikes.tmdbId })
            .from(accountLikes)
            .where(
              and(
                eq(accountLikes.accountId, accountId),
                inArray(accountLikes.tmdbId, ids),
              ),
            )
        ).map((row) => row.tmdbId)
      : [],
  );
  const tints =
    kind === "ratings"
      ? await Promise.all(
          page.map(async (row) => {
            const palette = await getAmbientPalette(
              tmdbImageUrl("poster", row.posterPath, "w185"),
            );
            return palette?.regions.bottom.color ?? null;
          }),
        )
      : [];

  return {
    items: page.flatMap((row, index) =>
      row.tmdbId === null
        ? []
        : [
            {
              content: row.content.trim(),
              filmLiked: filmLiked.has(row.tmdbId),
              id: row.id,
              isSpoiler: row.isSpoiler,
              liked: liked.has(row.id),
              likesCount: row.likesCount,
              posterPath: row.posterPath,
              rating: row.rating === null ? null : Number(row.rating),
              tint: tints[index] ?? null,
              title: row.title ?? "A film",
              tmdbId: row.tmdbId,
              updatedAt: row.updatedAt,
              year: row.releaseDate?.slice(0, 4) ?? null,
            },
          ],
    ),
    next: rows.length > REVIEWS_PAGE_SIZE ? offset + REVIEWS_PAGE_SIZE : null,
  };
}

export async function getReviewSummary({
  accountId,
  session,
}: {
  accountId: string;
  session: Session;
}): Promise<ReviewSummary> {
  const written = sql<boolean>`${reviews.content} <> ''`;
  const rows = await session.db
    .select({ rating: reviews.rating, total: count(), written })
    .from(reviews)
    .where(theirs(accountId))
    .groupBy(reviews.rating, written);

  const distribution = new Array<number>(10).fill(0);
  let sum = 0;
  let rated = 0;
  let texts = 0;
  for (const row of rows) {
    if (row.written) texts += row.total;
    const score = row.rating === null ? 0 : Number(row.rating);
    const step = Math.round(score * 2) - 1;
    if (step < 0 || step > 9) continue;
    distribution[step] += row.total;
    rated += row.total;
    sum += score * row.total;
  }

  return {
    average: rated > 0 ? sum / rated : null,
    distribution,
    rated,
    written: texts,
  };
}

const REPLIES_MAX = 200;

export async function getReviewReplies({
  reviewId,
  session,
  viewerId,
}: {
  reviewId: string;
  session: Session;
  viewerId: string | null;
}): Promise<ReviewReply[]> {
  const rows = await session.db
    .select({
      authorId: accounts.id,
      avatarUrl: accounts.avatarUrl,
      content: reviewReplies.content,
      createdAt: reviewReplies.createdAt,
      displayName: accounts.displayName,
      id: reviewReplies.id,
      username: sql<string>`${accounts.username}`,
    })
    .from(reviewReplies)
    .innerJoin(accounts, eq(accounts.id, reviewReplies.accountId))
    .where(
      and(
        eq(reviewReplies.reviewId, reviewId),
        viewerId ? unhidden(reviewReplies.accountId) : undefined,
      ),
    )
    .orderBy(asc(reviewReplies.createdAt), asc(reviewReplies.id))
    .limit(REPLIES_MAX);

  return rows.map((row) => ({
    author: {
      avatarUrl: row.avatarUrl,
      displayName: row.displayName || row.username,
      id: row.authorId,
      username: row.username,
    },
    content: row.content,
    createdAt: row.createdAt,
    id: row.id,
  }));
}
