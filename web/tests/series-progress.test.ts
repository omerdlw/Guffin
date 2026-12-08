import { describe, expect, it } from "vitest";
import {
  type Aired,
  cursorBefore,
  cursorFor,
  episodesLeft,
  isComplete,
  isWatched,
  percent,
  watchedCount,
} from "@/screen/series/progress";

const aired: Aired[] = [
  { season: 1, episode: 1, airDate: "2020-01-01" },
  { season: 1, episode: 2, airDate: "2020-01-08" },
  { season: 1, episode: 3, airDate: "2020-01-15" },
  { season: 2, episode: 1, airDate: "2021-01-01" },
  { season: 2, episode: 2, airDate: "2021-01-08" },
];

describe("series progress", () => {
  it("counts from the cursor", () => {
    expect(watchedCount(aired, null)).toBe(0);
    expect(percent(aired, null)).toBe(0);
    expect(percent(aired, { season: 2, episode: 2 })).toBe(100);
    expect(percent(aired, { season: 1, episode: 3 })).toBe(60);
    expect(episodesLeft(aired, { season: 1, episode: 3 })).toBe(2);
    expect(isComplete(aired, { season: 2, episode: 2 })).toBe(true);
    expect(isComplete(aired, { season: 2, episode: 1 })).toBe(false);
  });

  it("moves the cursor by scope", () => {
    expect(
      cursorFor(aired, { kind: "episode", season: 2, episode: 1 }),
    ).toEqual({
      season: 2,
      episode: 1,
    });
    expect(cursorFor(aired, { kind: "season", season: 1 })).toEqual({
      season: 1,
      episode: 3,
    });
    expect(cursorFor(aired, { kind: "series" })).toEqual({
      season: 2,
      episode: 2,
    });
    expect(() =>
      cursorFor(aired, { kind: "episode", season: 9, episode: 1 }),
    ).toThrow(RangeError);
  });

  it("unmarking moves the cursor to just before the episode", () => {
    expect(cursorBefore(aired, 1, 1)).toBeNull();
    expect(cursorBefore(aired, 1, 2)).toEqual({ season: 1, episode: 1 });
    expect(cursorBefore(aired, 2, 1)).toEqual({ season: 1, episode: 3 });
  });

  it("knows which episodes are watched", () => {
    const cursor = { season: 1, episode: 3 };
    expect(isWatched(cursor, 1, 2)).toBe(true);
    expect(isWatched(cursor, 2, 1)).toBe(false);
    expect(isWatched(null, 1, 1)).toBe(false);
  });

  it("copes with a series that has nothing aired", () => {
    expect(percent([], null)).toBe(0);
    expect(episodesLeft([], null)).toBe(0);
    expect(isComplete([], null)).toBe(false);
  });
});
