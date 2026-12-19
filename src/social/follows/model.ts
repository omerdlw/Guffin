import type { Pages } from "@omerdlw/base-framework/notification";
import type { FollowCursor, FollowPage } from "./api";

export interface SocialPerson {
  avatarUrl: string | null;
  displayName: string;
  id: string;
  username: string;
}

export interface Friend extends SocialPerson {
  liked: boolean;
  rating: number | null;
  reviewed: boolean;
  watched: boolean;
  watchlisted: boolean;
}

export interface MovieSocialProof {
  averageRating: number | null;
  counts: {
    liked: number;
    ratings: number;
    reviews: number;
    watched: number;
    watchlist: number;
  };
  friends: Friend[];
  total: number;
}

export function toPerson(row: {
  account_id: string;
  avatar_url: string | null;
  display_name: string | null;
  username: string;
}): SocialPerson {
  return {
    avatarUrl: row.avatar_url,
    displayName: row.display_name?.trim() || row.username,
    id: row.account_id,
    username: row.username,
  };
}

export interface FollowUser {
  avatarUrl: string | null;
  createdAt: string;
  displayName: string;
  id: string;
  username: string | null;
  viewerStatus?: string | null;
}

export type SocialAction =
  "accept" | "follow" | "reject" | "remove" | "unfollow";

export type SocialCollection = Pages<FollowUser, FollowCursor>;

export type SocialPageLoader = (
  cursor?: FollowCursor | null,
) => Promise<FollowPage>;

interface FollowChange {
  followerId?: string | null;
  followingId: string | null;
  status: string | null;
}

export const SOCIAL_EVENTS = Object.freeze({
  FOLLOW_CHANGE: "social:follow-change",
  INBOX_CHANGE: "social:inbox-change",
  NOTIFICATION_CHANGE: "social:notification-change",
  OPEN_MOVIE_LOG: "account:open-movie-log",
} as const);

declare module "@omerdlw/base-framework/events" {
  interface FrameworkEventMap {
    [SOCIAL_EVENTS.FOLLOW_CHANGE]: FollowChange;
    [SOCIAL_EVENTS.INBOX_CHANGE]: undefined;
    [SOCIAL_EVENTS.NOTIFICATION_CHANGE]: undefined;
    [SOCIAL_EVENTS.OPEN_MOVIE_LOG]: { movieId: number; title: string };
  }
}

export const FOLLOWS_URL = "/api/social/follows";

export const SILENT_UNAUTHORIZED = { notifyOnUnauthorized: false } as const;
