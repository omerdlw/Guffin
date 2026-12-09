import { describe, expect, it, vi } from "vitest";

vi.mock("server-only", () => ({}));

import {
  heroLabel,
  PROGRESS_SCOPE,
  RATING_SCOPE,
} from "@/screen/series/log-model";
import { ratingCursor, SERIES_LOG, targetCursor } from "@/screen/series/log";
import { type Aired, reconcile } from "@/screen/series/progress";

const aired: Aired[] = [
  { season: 1, episode: 1, airDate: "2020-01-01" },
  { season: 1, episode: 2, airDate: "2020-01-08" },
  { season: 2, episode: 1, airDate: "2021-01-01" },
];

describe("scope schemas", () => {
  it("accepts the four progress scopes and rejects specials", () => {
    expect(PROGRESS_SCOPE.safeParse({ kind: "series" }).success).toBe(true);
    expect(
      PROGRESS_SCOPE.safeParse({ kind: "unmark", season: 1, episode: 2 })
        .success,
    ).toBe(true);
    expect(
      PROGRESS_SCOPE.safeParse({ kind: "unmark", season: 1 }).success,
    ).toBe(false);
    expect(
      PROGRESS_SCOPE.safeParse({ kind: "episode", season: 0, episode: 1 })
        .success,
    ).toBe(false);
    expect(
      RATING_SCOPE.safeParse({ kind: "unmark", season: 1, episode: 1 }).success,
    ).toBe(false);
  });
});

describe("SERIES_LOG", () => {
  const review = { content: "", isSpoiler: false, rating: null };
  it("takes an optional watched-through choice", () => {
    const parsed = SERIES_LOG.parse({
      progress: { episode: 3, kind: "episode", season: 2 },
      review,
    });
    expect(parsed.progress).toEqual({ episode: 3, kind: "episode", season: 2 });
    expect(SERIES_LOG.parse({ review }).progress).toBeNull();
    expect(
      SERIES_LOG.safeParse({ progress: { kind: "season", season: 0 }, review })
        .success,
    ).toBe(false);
  });
});

describe("targetCursor", () => {
  it("moves forward only and unmarks back to just before", () => {
    const at = { season: 1, episode: 2 };
    expect(targetCursor(aired, at, { kind: "season", season: 1 })).toBeNull();
    expect(targetCursor(aired, at, { kind: "series" })).toEqual({
      cursor: { season: 2, episode: 1 },
      direction: "forward",
    });
    expect(
      targetCursor(aired, at, { kind: "unmark", season: 1, episode: 1 }),
    ).toEqual({ cursor: null, direction: "back" });
    expect(
      targetCursor(aired, at, { kind: "unmark", season: 2, episode: 1 }),
    ).toBeNull();
  });

  it("a rating never moves the cursor backward", () => {
    const at = { season: 2, episode: 1 };
    expect(ratingCursor(aired, at, { kind: "season", season: 1 })).toBe(at);
    expect(
      ratingCursor(aired, null, { kind: "episode", season: 1, episode: 2 }),
    ).toEqual({ season: 1, episode: 2 });
  });
});

describe("reconcile", () => {
  it("drops the percent and clears completion when a new episode airs", () => {
    const done = { season: 2, episode: 1 };
    const first = reconcile(done, null, aired, "2021-02-01T00:00:00.000Z");
    expect(first).toEqual({
      airedTotal: 3,
      completedAt: "2021-02-01T00:00:00.000Z",
      watchedCount: 3,
    });
    const later = [...aired, { season: 2, episode: 2, airDate: "2021-01-08" }];
    expect(
      reconcile(done, first.completedAt, later, "2021-03-01T00:00:00.000Z"),
    ).toEqual({ airedTotal: 4, completedAt: null, watchedCount: 3 });
  });
});

describe("heroLabel", () => {
  const base = { airedTotal: 250, cursor: null, watchedCount: 0 };
  it("reads like the movie button", () => {
    expect(heroLabel(base)).toEqual({
      detail: null,
      ring: 0,
      title: "Watching…",
    });
    expect(heroLabel({ ...base, watchedCount: 15 })).toEqual({
      detail: "15/250",
      ring: 6,
      title: "6% Watched",
    });
    expect(heroLabel({ ...base, airedTotal: 10, watchedCount: 9 }).detail).toBe(
      "9/10",
    );
    expect(heroLabel({ ...base, airedTotal: 10, watchedCount: 10 })).toEqual({
      detail: null,
      ring: 100,
      title: "100% Watched",
    });
  });
});
