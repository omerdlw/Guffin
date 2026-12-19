import { type SearchParams, isKeyOf, readParam } from "@/lib/http";
import { SORT_PARAM } from "@/social/account/model";

export const REVIEW_ICON = "solar:chat-round-line-bold";
export const REVIEW_ICON_LINEAR = "solar:chat-round-line-linear";

export interface ReviewInput {
  content: string;
  isSpoiler: boolean;
  rating: number | null;
}

export interface MovieReview {
  author: {
    avatarUrl: string | null;
    displayName: string;
    id: string;
    username: string;
  };
  authorLiked: boolean;
  content: string;
  createdAt: string;
  id: string;
  isSpoiler: boolean;
  liked: boolean;
  likesCount: number;
  rating: number | null;
  updatedAt: string;
}

export interface ReviewReply {
  author: MovieReview["author"];
  content: string;
  createdAt: string;
  id: string;
}

export interface ReviewStats {
  average: number | null;
  rated: number;
  total: number;
}

export type MovieReviewSort = (typeof MOVIE_REVIEW_SORTS)[number]["value"];

export type MovieReviewFilter = (typeof MOVIE_REVIEW_FILTERS)[number]["value"];

const REVIEW_MIN_LENGTH = 10;

export const REVIEW_MAX_LENGTH = 800;

export const REVIEWS_PAGE_SIZE = 20;

export const MOVIE_REVIEW_SORTS = [
  { label: "Newest to oldest", value: "newest" },
  { label: "Oldest to newest", value: "oldest" },
  { label: "Highest rating to lowest rating", value: "rating_desc" },
  { label: "Lowest rating to highest rating", value: "rating_asc" },
  { label: "Most liked to least liked", value: "likes_desc" },
  { label: "Least liked to most liked", value: "likes_asc" },
] as const;

export const MOVIE_REVIEW_FILTERS = [
  { label: "All entries", value: "all" },
  { label: "Written reviews", value: "written" },
  { label: "5 stars", value: "5" },
  { label: "4 stars", value: "4" },
  { label: "3 stars", value: "3" },
  { label: "2 stars", value: "2" },
  { label: "1 star", value: "1" },
] as const;

export const REVIEW_EVENTS = Object.freeze({ CHANGE: "reviews:change" });

export function isMovieReviewSort(value: unknown): value is MovieReviewSort {
  return MOVIE_REVIEW_SORTS.some((sort) => sort.value === value);
}

export function isMovieReviewFilter(
  value: unknown,
): value is MovieReviewFilter {
  return MOVIE_REVIEW_FILTERS.some((filter) => filter.value === value);
}

function isValidRating(value: unknown): value is number {
  return (
    typeof value === "number" &&
    Number.isFinite(value) &&
    value >= 0.5 &&
    value <= 5 &&
    value * 2 === Math.trunc(value * 2)
  );
}

export function getReviewValidationError({
  allowRating = true,
  content,
  rating,
  requireText = false,
  textLabel = "review",
}: {
  allowRating?: boolean;
  content: string;
  rating: number | null;
  requireText?: boolean;
  textLabel?: "comment" | "review";
}): string | null {
  const text = content.trim();
  const label = textLabel === "comment" ? "Comments" : "Reviews";

  if (rating !== null && !isValidRating(rating))
    return "Ratings go from half a star to five stars";
  if (!allowRating && rating !== null)
    return "Lists take comments, not ratings";
  if (requireText && !text) return "Write a comment first";
  if (!text && rating === null) return "Add a rating or write a review";
  if (text && text.length < REVIEW_MIN_LENGTH) {
    return `${label} need at least ${REVIEW_MIN_LENGTH} characters`;
  }
  if (text.length > REVIEW_MAX_LENGTH) {
    return `${label} can be up to ${REVIEW_MAX_LENGTH} characters`;
  }
  return null;
}

export const REPLY_MAX_LENGTH = 500;

export function getReplyValidationError(content: string): string | null {
  const text = content.trim();
  if (!text) return "Write a reply first";
  if (text.length > REPLY_MAX_LENGTH) {
    return `Replies can be up to ${REPLY_MAX_LENGTH} characters`;
  }
  return null;
}

type MentionPart = string | { username: string };

const MENTION =
  /(^|[^a-z0-9_@-])@([a-z0-9][a-z0-9_-]{1,28}[a-z0-9])(?![a-z0-9_-])/gi;

export function splitMentions(text: string): MentionPart[] {
  const parts: MentionPart[] = [];
  let from = 0;
  for (const match of text.matchAll(MENTION)) {
    const at = match.index + match[1].length;
    if (at > from) parts.push(text.slice(from, at));
    parts.push({ username: match[2].toLowerCase() });
    from = at + match[2].length + 1;
  }
  if (from < text.length) parts.push(text.slice(from));
  return parts;
}

export function isRated(rating: number | null): rating is number {
  return rating !== null && Number.isFinite(rating) && rating > 0;
}

export const STAR_GAP = 2;

export const REVIEW_KINDS = {
  all: "All",
  written: "Reviews",
  ratings: "Ratings",
} as const;

export const REVIEW_SORTS = {
  newest: "Newest",
  oldest: "Oldest",
  rating_desc: "Highest rated",
  rating_asc: "Lowest rated",
  likes_desc: "Most liked",
} as const;

export type ReviewKind = keyof typeof REVIEW_KINDS;

export type ReviewSort = keyof typeof REVIEW_SORTS;

export const KIND_PARAM = "kind";

export function readReviewKind(query: SearchParams): ReviewKind {
  const value = readParam(query, KIND_PARAM);
  return isKeyOf(REVIEW_KINDS, value) ? value : "all";
}

export function readReviewSort(query: SearchParams): ReviewSort {
  const value = readParam(query, SORT_PARAM);
  return isKeyOf(REVIEW_SORTS, value) ? value : "newest";
}

export interface AccountReview {
  content: string;
  filmLiked: boolean;
  id: string;
  isSpoiler: boolean;
  liked: boolean;
  likesCount: number;
  posterPath: string | null;
  rating: number | null;
  tint: string | null;
  title: string;
  tmdbId: number;
  updatedAt: string;
  year: string | null;
}

export interface ReviewsPage {
  items: AccountReview[];
  next: number | null;
}

export interface ReviewSummary {
  average: number | null;
  distribution: number[];
  rated: number;
  written: number;
}
