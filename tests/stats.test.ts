import { describe, expect, it } from "vitest";
import {
  ratingStep,
  readStatsYear,
  topTallies,
  weekdayOf,
} from "@/social/stats/model";
import { describeUserAgent } from "@/lib/device";

describe("readStatsYear", () => {
  const range = { first: 2021, last: 2026 };

  it("falls back to the latest year without a valid year", () => {
    expect(readStatsYear({}, range)).toBe(2026);
    expect(readStatsYear({ year: "" }, range)).toBe(2026);
    expect(readStatsYear({ year: "20x4" }, range)).toBe(2026);
  });

  it("keeps the year between the first year and now", () => {
    expect(readStatsYear({ year: "2023" }, range)).toBe(2023);
    expect(readStatsYear({ year: "1999" }, range)).toBe(2021);
    expect(readStatsYear({ year: "2031" }, range)).toBe(2026);
  });
});

describe("stats helpers", () => {
  it("counts Monday as the first weekday", () => {
    expect(weekdayOf("2026-12-14")).toBe(0);
    expect(weekdayOf("2026-12-20")).toBe(6);
  });

  it("puts ratings in half-star steps", () => {
    expect(ratingStep(0.5)).toBe(0);
    expect(ratingStep(3.5)).toBe(6);
    expect(ratingStep(5)).toBe(9);
  });

  it("orders tallies by count, then by name", () => {
    const counts = new Map([
      ["Drama", 3],
      ["Comedy", 3],
      ["Horror", 5],
    ]);
    expect(topTallies(counts, 2)).toEqual([
      { count: 5, label: "Horror" },
      { count: 3, label: "Comedy" },
    ]);
  });
});

describe("describeUserAgent", () => {
  it("names the browser and the device", () => {
    expect(
      describeUserAgent(
        "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
      ),
    ).toEqual({ browser: "Safari", device: "iPhone", kind: "mobile" });
  });
});
