"use server";
import "server-only";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { writeAction } from "@/server/action";
import { searchMovies, movieSnapshot } from "@/server/tmdb/client";
import { isReleased } from "@/lib/format";
import { type ActionResult, ok } from "@/lib/result";
import { latestToday } from "@/social/diary/library";
import {
  getReviewValidationError,
  REVIEW_MAX_LENGTH,
} from "@/social/reviews/model";
import {
  EMPTY_COUNTS,
  IMPORT_BATCH,
  type ImportBatchResult,
  type ImportCounts,
  type LetterboxdFilm,
} from "./model";

const DAY = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

const FILM = z.object({
  diary: z.array(z.object({ rewatch: z.boolean(), watchedOn: DAY })).max(500),
  liked: z.boolean(),
  loggedOn: DAY.nullable(),
  name: z.string().trim().min(1).max(300),
  rating: z.number().nullable(),
  review: z.string().max(REVIEW_MAX_LENGTH),
  reviewedOn: DAY.nullable(),
  watched: z.boolean(),
  watchlist: z.boolean(),
  year: z.int().min(1800).max(3000).nullable(),
});

const SEARCH_CONCURRENCY = 5;

type Match = Extract<
  Awaited<ReturnType<typeof searchMovies>>,
  { success: true }
>["data"]["results"][number];

const simple = (title: string | null) =>
  (title ?? "")
    .normalize("NFKD")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}]+/gu, "");

function pick(
  results: readonly Match[],
  name: string,
  year: number | null,
): Match | null {
  const wanted = simple(name);
  const near = (match: Match) =>
    year === null ||
    (match.releaseYear !== null && Math.abs(match.releaseYear - year) <= 1);
  const titled = results.filter(
    (match) =>
      near(match) &&
      (simple(match.title) === wanted ||
        simple(match.originalTitle) === wanted),
  );
  return titled[0] ?? null;
}

async function findFilm(
  name: string,
  year: number | null,
): Promise<Match | null> {
  if (year !== null) {
    const dated = await searchMovies(name, { year });
    if (dated.success) {
      const match = pick(dated.data.results, name, year);
      if (match) return match;
      if (dated.data.results.length === 1) return dated.data.results[0]!;
    }
  }
  const plain = await searchMovies(name);
  return plain.success ? pick(plain.data.results, name, year) : null;
}

async function mapLimited<T, R>(
  items: readonly T[],
  limit: number,
  work: (item: T) => Promise<R>,
): Promise<R[]> {
  const results: R[] = new Array(items.length);
  let next = 0;
  const lanes = Array.from(
    { length: Math.min(limit, items.length) },
    async () => {
      while (next < items.length) {
        const index = next++;
        results[index] = await work(items[index]!);
      }
    },
  );
  await Promise.all(lanes);
  return results;
}

function reviewOf(film: LetterboxdFilm): {
  content: string;
  rating: number | null;
} {
  const content = film.review.trim();
  if (!getReviewValidationError({ content, rating: film.rating }))
    return { content, rating: film.rating };
  if (
    film.rating !== null &&
    !getReviewValidationError({ content: "", rating: film.rating })
  )
    return { content: "", rating: film.rating };
  return { content: "", rating: null };
}

function rowOf(film: LetterboxdFilm, match: Match) {
  const { payload, ...snapshot } = movieSnapshot({
    ...match,
    genres: match.genreIds.map((id) => ({ id })),
  });
  const released = isReleased(snapshot.releaseDate, latestToday());
  const review = released ? reviewOf(film) : { content: "", rating: null };
  return {
    backdrop_path: snapshot.backdropPath,
    diary: released
      ? film.diary.map((watch) => ({
          rewatch: watch.rewatch,
          watched_on: watch.watchedOn,
        }))
      : [],
    liked: released && film.liked,
    logged_on: film.loggedOn,
    payload,
    poster_path: snapshot.posterPath,
    rating: review.rating,
    release_date: snapshot.releaseDate,
    review: review.content,
    reviewed_on: film.reviewedOn,
    title: snapshot.title,
    tmdb_id: match.id,
    watched: released && film.watched,
    watchlist: film.watchlist,
  };
}

function countsOf(value: unknown): ImportCounts {
  const counts = { ...EMPTY_COUNTS };
  if (value && typeof value === "object") {
    for (const key of Object.keys(counts) as (keyof ImportCounts)[]) {
      const count = Number((value as Record<string, unknown>)[key]);
      if (Number.isFinite(count)) counts[key] = count;
    }
  }
  return counts;
}

export const importLetterboxdAction = writeAction(
  {
    fallback: "Couldn't import these films. Please try again",
    input: [z.array(FILM).min(1).max(IMPORT_BATCH)],
    name: "Letterboxd import",
    perMinute: 60,
    scope: "letterboxd-import",
  },
  async ([films], { session }): Promise<ActionResult<ImportBatchResult>> => {
    const matches = await mapLimited(films, SEARCH_CONCURRENCY, (film) =>
      findFilm(film.name, film.year).catch(() => null),
    );
    const missing = films.flatMap((film, index) =>
      matches[index]
        ? []
        : [film.year ? `${film.name} (${film.year})` : film.name],
    );
    const rows = films.flatMap((film, index) => {
      const match = matches[index];
      return match ? [rowOf(film, match)] : [];
    });
    const counts =
      rows.length > 0
        ? countsOf(await session.call("import_letterboxd", { p_films: rows }))
        : { ...EMPTY_COUNTS };
    if (rows.length > 0) revalidatePath("/account", "layout");
    return ok<ImportBatchResult>({ counts, missing });
  },
);
