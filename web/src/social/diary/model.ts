import { type SearchParams, readParam } from "@/lib/http";
import type { ReviewInput } from "@/social/reviews/model";

function isWatchableDay(
  day: string,
  { releaseDate, today }: { releaseDate: string | null; today: string },
): boolean {
  return day <= today && (!releaseDate || day >= releaseDate);
}

export const DIARY_PARAM = "month";

export interface DiaryEntry {
  hasReview: boolean;
  id: string;
  isRewatch: boolean;
  posterPath: string | null;
  rating: number | null;
  title: string;
  tmdbId: number;
  watchedOn: string;
  year: string | null;
}

export interface DiaryMonth {
  entries: DiaryEntry[];
  first: string | null;
  last: string | null;
  month: string;
}

export function readDiaryMonth(query: SearchParams): string | null {
  const value = readParam(query, DIARY_PARAM);
  const match = /^(\d{4})-(\d{2})$/.exec(value);
  if (!match) return null;
  const month = Number(match[2]);
  return month >= 1 && month <= 12 ? value : null;
}

export function shiftMonth(month: string, by: number): string {
  const [year, index] = month.split("-").map(Number) as [number, number];
  const date = new Date(Date.UTC(year, index - 1 + by, 1));
  return date.toISOString().slice(0, 7);
}

export type MovieLibraryKind = (typeof MOVIE_LIBRARY_KINDS)[number];

export interface MovieLibraryState {
  liked: boolean;
  watched: boolean;
  watchlist: boolean;
}

export interface MovieWatch {
  id: string;
  isRewatch: boolean;
  watchedOn: string;
}

export interface MovieLog {
  lastWatchedOn: string | null;
  library: MovieLibraryState;
  review: ReviewInput | null;
  watches: MovieWatch[];
}

export function watchCount(log: MovieLog): number {
  if (!log.library.watched) return 0;
  return 1 + log.watches.filter((watch) => watch.isRewatch).length;
}

export const MOVIE_LIBRARY_KINDS = ["liked", "watched", "watchlist"] as const;

export const EMPTY_MOVIE_LIBRARY: MovieLibraryState = Object.freeze({
  liked: false,
  watched: false,
  watchlist: false,
});

export const EMPTY_MOVIE_LOG: MovieLog = Object.freeze({
  lastWatchedOn: null,
  library: EMPTY_MOVIE_LIBRARY,
  review: null,
  watches: [],
});

export function applyMovieLibraryChange(
  state: MovieLibraryState,
  kind: MovieLibraryKind,
  active: boolean,
): MovieLibraryState {
  const next = { ...state, [kind]: active };
  if (kind === "watched") {
    if (active) next.watchlist = false;
    else next.liked = false;
  }
  return next;
}

export const WATCHED_DAYS = [
  { key: "now", label: "Today" },
  { key: "choose", label: "Choose a Day" },
  { key: "none", label: "No Date" },
] as const;

export type WatchedDay = (typeof WATCHED_DAYS)[number]["key"];

export function watchedOnFor(
  day: WatchedDay,
  {
    chosen,
    releaseDate,
    today,
  }: { chosen: string; releaseDate: string | null; today: string },
): string | null {
  const value = day === "now" ? today : day === "choose" ? chosen : null;
  return value && isWatchableDay(value, { releaseDate, today }) ? value : null;
}
