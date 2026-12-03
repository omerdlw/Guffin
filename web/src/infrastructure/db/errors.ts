import "server-only";
import { toUserMessage } from "@omerdlw/base-framework/utils";
import { pgError } from "./client";

const RAISED: Readonly<Record<string, string>> = {
  DIARY_DATE_BEFORE_LATEST_ENTRY: "This movie is already logged on a later day",
  DIARY_DATE_IN_FUTURE: "You can't log a movie in the future",
  LIST_FULL: "That list is full",
  "This account is private": "This account is private",
  "You cannot comment on your own list": "You can't comment on your own list",
  "A follow cannot be moved to other accounts": "You can't change this follow",
  "A follow request can only be accepted or rejected":
    "This follow request has already been answered",
  "A list's owner and slug cannot be changed": "This list can't be moved",
  "Authentication required": "Sign in to continue",
  "List not found": "That list no longer exists",
  "Not allowed to change this follow": "You can't change this follow",
  "Only the followed account can answer a follow request":
    "Only the person you asked can answer this request",
  "The order must contain every list item exactly once":
    "The list changed while you were arranging it. Please try again",
  "You cannot like your own list": "You can't like your own list",
  "You cannot like your own review": "You can't like your own review",
};

const CONSTRAINTS: Readonly<Record<string, string>> = {
  account_favorites_position_check:
    "You can pin up to 5 favorites. Unpin one first",
  accounts_bio_length: "Your bio can be up to 500 characters",
  accounts_display_name_length: "Your name can be 1 to 80 characters",
  accounts_username_format:
    "Usernames are 3-30 lowercase letters, numbers, _ or -, and start and end with a letter or number",
  accounts_username_key: "That username is already taken",
  auth_users_email_key: "That email is already linked to another account",
  chk_no_self_follow: "You can't follow yourself",
  list_items_position_check: "A list can hold up to 2,000 movies",
  lists_description_check: "A list description can be up to 2,000 characters",
  lists_title_check: "Give the list a name of up to 120 characters",
  reviews_content_check: "A review can be up to 8,000 characters",
  reviews_not_empty: "Add a rating or write a review",
  reviews_rating_range: "Ratings go from half a star to five stars",
  uq_account_emails_email: "That email is already linked to another account",
  uq_account_follows: "You already follow this account",
  uq_lists_account_slug: "You already have a list with that name",
};

const CODES: Readonly<Record<string, string>> = {
  "42501": "You don't have permission to do that",
  "23503": "That's no longer available",
  "57014": "That took too long. Please try again",
  "28000": "Sign in to continue",
};

export function dbErrorMessage(error: unknown): string | null {
  const db = pgError(error);
  if (!db) return null;
  return (
    RAISED[db.message] ??
    (db.constraint ? CONSTRAINTS[db.constraint] : undefined) ??
    (db.code ? CODES[db.code] : undefined) ??
    null
  );
}

export function toServerMessage(
  error: unknown,
  { fallback }: { fallback?: string } = {},
): string {
  return dbErrorMessage(error) ?? toUserMessage(error, { fallback });
}
