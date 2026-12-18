import { describe, expect, test, vi } from "vitest";

vi.mock("server-only", () => ({}));
vi.mock("@/server/db/client", () => ({ admin: () => ({}) }));
vi.mock("@/server/tmdb/client", () => ({ getSeriesAiring: async () => ({}) }));

const { episodeMessage, isoWeek } = await import("@/server/alerts");
const { weeklyDigestEmail } = await import("@/server/email");
const { DIARY_TAGS, DIARY_WITH, parseDiaryList } = await import(
  "@/social/diary/model"
);

const NOW = new Date("2026-12-18T12:00:00Z");

describe("new episode alerts", () => {
  const seen = { episode: 4, season: 2 };

  test("a new episode that aired in the last few days is news", () => {
    expect(
      episodeMessage(
        seen,
        { airDate: "2026-12-17", episode: 5, season: 2 },
        NOW,
      ),
    ).toBe("Season 2, episode 5 is out");
  });

  test("a season premiere reads as a new season", () => {
    expect(
      episodeMessage(
        seen,
        { airDate: "2026-12-18", episode: 1, season: 3 },
        NOW,
      ),
    ).toBe("Season 3 has started");
  });

  test("the episode already seen, an old one or a special is not", () => {
    expect(
      episodeMessage(seen, { airDate: "2026-12-17", episode: 4, season: 2 }, NOW),
    ).toBeNull();
    expect(
      episodeMessage(seen, { airDate: "2026-12-01", episode: 5, season: 2 }, NOW),
    ).toBeNull();
    expect(
      episodeMessage(seen, { airDate: "2026-12-17", episode: 1, season: 0 }, NOW),
    ).toBeNull();
    expect(episodeMessage(seen, null, NOW)).toBeNull();
  });
});

describe("weekly email", () => {
  test("names the week by ISO week", () => {
    expect(isoWeek(NOW)).toBe("2026-W51");
    expect(isoWeek(new Date("2027-01-01T00:00:00Z"))).toBe("2026-W53");
  });

  test("lists what friends watched with a way to turn it off", () => {
    const message = weeklyDigestEmail(
      "ada@example.com",
      "Ada",
      "https://guffin.fun",
      "2026-W51",
      {
        titles: [
          {
            kind: "movie",
            names: ["Grace", "Linus", "Ken"],
            people: 5,
            title: "Heat",
            tmdbId: 949,
            year: 1995,
          },
        ],
        unread: 2,
      },
    );
    expect(message?.to).toBe("ada@example.com");
    expect(message?.text).toContain("Heat (1995), watched by Grace, Linus, Ken and 2 more");
    expect(message?.text).toContain("https://guffin.fun/movie/949");
    expect(message?.text).toContain("2 unread notifications");
    expect(message?.text).toContain("turn off the weekly email");
  });

  test("sends nothing when there is nothing to say", () => {
    expect(
      weeklyDigestEmail("ada@example.com", "Ada", "https://guffin.fun", "2026-W51", {
        titles: [],
        unread: 0,
      }),
    ).toBeNull();
  });
});

describe("diary tags and companions", () => {
  test("tags are lower case, without # and without repeats", () => {
    expect(parseDiaryList(" Horror, #cinema ,horror,, ", DIARY_TAGS, "tags")).toEqual([
      "horror",
      "cinema",
    ]);
  });

  test("names keep their case and stop at the limit", () => {
    const names = Array.from({ length: 12 }, (_, i) => `Friend ${i}`).join(",");
    const parsed = parseDiaryList(`Ada, ada, ${names}`, DIARY_WITH, "names");
    expect(parsed[0]).toBe("Ada");
    expect(parsed).toHaveLength(DIARY_WITH.count);
  });
});
