import { readParam, type SearchParams } from "@/lib/http";
import { GENRE_NAMES } from "@/lib/tmdb";

export const YEAR_PARAM = "year";

export const MONTHS = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
] as const;

export const WEEKDAY_NAMES = [
  "Monday",
  "Tuesday",
  "Wednesday",
  "Thursday",
  "Friday",
  "Saturday",
  "Sunday",
] as const;

/** Rating steps from half a star to five stars. */
export const RATING_STEPS = [0.5, 1, 1.5, 2, 2.5, 3, 3.5, 4, 4.5, 5] as const;

export interface StatsTitle {
  count: number;
  posterPath: string | null;
  title: string;
  tmdbId: number;
  year: string | null;
}

export interface RatedTitle extends StatsTitle {
  rating: number;
}

export interface Tally {
  count: number;
  label: string;
}

export interface YearStats {
  busiestDay: { count: number; date: string } | null;
  decades: Tally[];
  episodes: number;
  films: number;
  firstFilm: StatsTitle | null;
  firstYear: number;
  genres: Tally[];
  lastFilm: StatsTitle | null;
  /** Minutes of film time, and how many diary entries had a known runtime. */
  minutes: { known: number; total: number };
  months: { episodes: number; films: number }[];
  ratingAverage: number | null;
  ratings: number[];
  reviews: number;
  rewatches: number;
  series: number;
  topRated: RatedTitle[];
  topSeries: StatsTitle[];
  uniqueFilms: number;
  weekdays: number[];
  year: number;
}

export function currentYear(now = new Date()): number {
  return now.getUTCFullYear();
}

/** The year asked for in the address, kept between the first year and now. */
export function readStatsYear(
  params: SearchParams,
  { first, last }: { first: number; last: number },
): number {
  const raw = readParam(params, YEAR_PARAM);
  if (!/^\d{4}$/.test(raw)) return last;
  return Math.min(last, Math.max(first, Number(raw)));
}

export function genreLabel(id: number): string | null {
  return GENRE_NAMES[id] ?? null;
}

/** Monday is 0, as the diary calendar counts. */
export function weekdayOf(date: string): number {
  return (new Date(`${date}T12:00:00Z`).getUTCDay() + 6) % 7;
}

export function ratingStep(rating: number): number {
  return Math.min(
    RATING_STEPS.length - 1,
    Math.max(0, Math.round(rating * 2) - 1),
  );
}

export function topTallies(
  counts: ReadonlyMap<string, number>,
  limit: number,
): Tally[] {
  return [...counts]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([label, count]) => ({ count, label }));
}

export function hasYearStats(stats: YearStats): boolean {
  return stats.films + stats.episodes > 0;
}
