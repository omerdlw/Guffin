import { z } from "zod";
import { DAY_MS } from "@/lib/format";

const OUTSIDE_SOURCES = [
  "imdb",
  "tomatoes",
  "letterboxd",
  "metacritic",
  "trakt",
] as const;

type OutsideSource = (typeof OUTSIDE_SOURCES)[number];

export type RatedKind = "movie" | "series";

const SERIES_SOURCES: readonly OutsideSource[] = [
  "imdb",
  "tomatoes",
  "metacritic",
  "trakt",
];

export const sourcesOf = (kind: RatedKind): readonly OutsideSource[] =>
  kind === "series" ? SERIES_SOURCES : OUTSIDE_SOURCES;

export type TomatoTier = "certified" | "fresh" | "rotten";

export interface OutsideRating {
  source: OutsideSource;
  value: string;
  tier?: TomatoTier;
}

const looseFlag = z.union([z.number(), z.boolean()]).nullish().catch(null);

const looseNumber = z.number().finite().nullish().catch(null);

const ratingSchema = z.looseObject({
  fresh: looseFlag,
  score: looseNumber,
  source: z.string(),
  value: looseNumber,
  votes: looseNumber,
});

const mdblistRatingsSchema = z.array(z.unknown()).catch([]);

export const mdblistResponseSchema = z.looseObject({
  ratings: mdblistRatingsSchema.nullish(),
});

type RawRating = z.infer<typeof ratingSchema>;

const positive = (n: number | null | undefined): n is number =>
  typeof n === "number" && n > 0;

function printed(source: OutsideSource, raw: RawRating): string | null {
  switch (source) {
    case "imdb": {
      const value = positive(raw.value) && raw.value <= 10 ? raw.value : null;
      const score = positive(raw.score) && raw.score <= 100 ? raw.score : null;
      const out = value ?? (score === null ? null : score / 10);
      return out === null ? null : out.toFixed(1);
    }
    case "letterboxd": {
      const value = positive(raw.value) && raw.value <= 5 ? raw.value : null;
      const score = positive(raw.score) && raw.score <= 100 ? raw.score : null;
      const out = value ?? (score === null ? null : score / 20);
      return out === null ? null : out.toFixed(1);
    }
    case "tomatoes":
    case "metacritic":
    case "trakt": {
      const pick = [raw.score, raw.value].find(
        (n): n is number => positive(n) && n <= 100,
      );
      if (pick === undefined) return null;
      const out = Math.round(pick);
      return source === "metacritic" ? String(out) : `${out}%`;
    }
  }
}

function tomatoTier(raw: RawRating, percent: number): TomatoTier {
  if (percent < 60) return "rotten";
  const flagged = raw.fresh === true || raw.fresh === 1;
  return flagged && percent >= 75 && (raw.votes ?? 0) >= 80
    ? "certified"
    : "fresh";
}

export function readOutsideRatings(
  stored: unknown,
  kind: RatedKind = "movie",
): OutsideRating[] {
  const raw = mdblistRatingsSchema.parse(stored ?? []).flatMap((entry) => {
    const parsed = ratingSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
  return sourcesOf(kind).flatMap((source): OutsideRating[] => {
    const entry = raw.find((rating) => rating.source === source);
    const value = entry ? printed(source, entry) : null;
    if (!entry || value === null) return [];
    return source === "tomatoes"
      ? [{ source, tier: tomatoTier(entry, Number.parseInt(value, 10)), value }]
      : [{ source, value }];
  });
}

export const REFRESH_EVERY_MS = 10 * DAY_MS;
const YOUNG_FOR_MS = 365 * DAY_MS;

export function nextRefresh(
  ratings: readonly OutsideRating[],
  releaseDate: string | null,
  now: Date,
  kind: RatedKind = "movie",
): Date | null {
  if (ratings.length === sourcesOf(kind).length) return null;
  const released = releaseDate ? Date.parse(releaseDate) : Number.NaN;
  if (Number.isNaN(released)) return null;
  if (now.getTime() - released > YOUNG_FOR_MS) return null;
  return new Date(now.getTime() + REFRESH_EVERY_MS);
}
