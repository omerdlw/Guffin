import { z } from "zod";
import type { ReviewInput } from "@/social/reviews/model";
import type { Cursor } from "./progress";

export interface SeriesLog {
  airedTotal: number;
  completed: boolean;
  cursor: Cursor;
  lastWatchedOn: string | null;
  liked: boolean;
  ratings: {
    episode: Record<string, number>;
    season: Record<number, number>;
  };
  review: ReviewInput | null;
  rewatchCount: number;
  watchedCount: number;
  watchlist: boolean;
}

export const EMPTY_SERIES_LOG: SeriesLog = Object.freeze({
  airedTotal: 0,
  completed: false,
  cursor: null,
  lastWatchedOn: null,
  liked: false,
  ratings: Object.freeze({ episode: {}, season: {} }),
  review: null,
  rewatchCount: 0,
  watchedCount: 0,
  watchlist: false,
});

export const episodeKey = (season: number, episode: number): string =>
  `${season}x${episode}`;

const SEASON = z.int().min(1).max(999);
const EPISODE = z.int().min(1).max(9999);

export const PROGRESS_SCOPE = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("episode"), season: SEASON, episode: EPISODE }),
  z.object({ kind: z.literal("season"), season: SEASON }),
  z.object({ kind: z.literal("series") }),
  z.object({ kind: z.literal("unmark"), season: SEASON, episode: EPISODE }),
]);

export const RATING_SCOPE = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("episode"), season: SEASON, episode: EPISODE }),
  z.object({ kind: z.literal("season"), season: SEASON }),
  z.object({ kind: z.literal("series") }),
]);

export type ProgressRequest = z.infer<typeof PROGRESS_SCOPE>;
export type RatingScope = z.infer<typeof RATING_SCOPE>;

export function heroLabel(
  log: Pick<SeriesLog, "airedTotal" | "cursor" | "watchedCount">,
): { detail: string | null; ring: number; title: string } {
  const { airedTotal, watchedCount } = log;
  if (watchedCount === 0 || airedTotal === 0) {
    return { detail: null, ring: 0, title: "Watching…" };
  }
  const ring = Math.floor((watchedCount / airedTotal) * 100);
  if (watchedCount >= airedTotal) {
    return { detail: null, ring: 100, title: "100% Watched" };
  }
  return {
    detail: `${watchedCount}/${airedTotal}`,
    ring,
    title: `${ring}% Watched`,
  };
}

export const markedLabel = (season: number, episode: number): string =>
  `Marked through S${season}·E${episode}`;

/** What the log surface shows of a season and its aired episodes. */
export interface EpisodeCard {
  name: string;
  number: number;
  still: string | null;
}

export interface SeasonCard {
  episodes: EpisodeCard[];
  name: string;
  season: number;
  still: string | null;
}
