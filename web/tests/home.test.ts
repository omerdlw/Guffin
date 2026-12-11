import { describe, expect, it } from "vitest";
import {
  chapterOrder,
  forYouTabs,
  tvTabs,
  type ActivityEntry,
  type Circle,
  type HomeFeed,
  type HomeTitle,
  type MatchTitle,
  type SocialTitle,
} from "@/discover/home/model";

const title = (id: number): HomeTitle => ({
  backdropPath: null,
  id,
  media: "movie",
  posterPath: null,
  title: `Title ${id}`,
  year: 2020,
});

const entry = (id: number): ActivityEntry => ({
  action: "watched",
  at: "2026-12-01T00:00:00Z",
  author: { avatarUrl: null, displayName: "A", username: "a" },
  id: String(id),
  rating: null,
  subject: title(id),
});

const social = (n: number): SocialTitle[] =>
  Array.from({ length: n }, (_, i) => ({
    ...title(i),
    faces: [],
    friends: 1,
    rating: null,
  }));

const matches = (n: number): MatchTitle[] =>
  Array.from({ length: n }, (_, i) => ({ ...title(i), faces: [], fans: 1 }));

const many = <T>(n: number, make: (i: number) => T): T[] =>
  Array.from({ length: n }, (_, i) => make(i));

const circle = (over: Partial<Circle> = {}): Circle => ({
  activity: [],
  continuing: [],
  following: 0,
  library: null,
  matches: [],
  name: "Ömer",
  picks: null,
  shared: [],
  username: "omer",
  waiting: [],
  ...over,
});

const feed = (over: Partial<HomeFeed> = {}): HomeFeed => ({
  circle: null,
  features: [],
  fresh: [],
  lists: [],
  live: [],
  members: [],
  mode: "movies",
  popular: [],
  pulse: { events: 0, lists: 0, members: 0, reviews: 0, titles: 0 },
  rated: [],
  returning: [],
  reviews: [],
  rising: [],
  soon: [],
  theatres: [],
  top: [],
  trailers: [],
  trending: [],
  ...over,
});

describe("forYouTabs", () => {
  it("gives a guest with four live entries just happening now", () => {
    expect(forYouTabs(feed({ live: many(4, entry) }))).toEqual(["now"]);
  });

  it("starts a member with thin friends activity on happening now", () => {
    const f = feed({
      circle: circle({ activity: many(3, entry) }),
      live: many(5, entry),
    });
    expect(forYouTabs(f)[0]).toBe("now");
  });

  it("starts a member with enough friends activity on friends", () => {
    const f = feed({
      circle: circle({ activity: many(4, entry) }),
      live: many(5, entry),
    });
    expect(forYouTabs(f)).toEqual(["friends"]);
  });

  it("leaves out a source with fewer than four titles", () => {
    const f = feed({ circle: circle({ shared: social(1) }) });
    expect(forYouTabs(f)).not.toContain("shared");
  });

  it("keeps the source order", () => {
    const f = feed({
      circle: circle({
        activity: many(4, entry),
        matches: matches(4),
        picks: { because: "X", titles: many(4, title) },
        shared: social(4),
        waiting: social(4),
      }),
    });
    expect(forYouTabs(f)).toEqual([
      "friends",
      "waiting",
      "shared",
      "matches",
      "picks",
    ]);
  });
});

describe("tvTabs", () => {
  it("is empty in movies mode", () => {
    expect(tvTabs(feed({ fresh: [] }))).toEqual([]);
  });

  it("keeps only the tabs with three entries", () => {
    const f = feed({
      fresh: many(3, (i) => ({
        ...title(i),
        airDate: "2026-12-01",
        episode: 1,
        following: false,
        name: null,
        season: 1,
      })),
      mode: "series",
      returning: many(2, (i) => ({
        ...title(i),
        airDate: "2027-01-01",
        episode: 1,
        kind: "return" as const,
        season: 2,
      })),
    });
    expect(tvTabs(f)).toEqual(["fresh"]);
  });
});

describe("chapterOrder", () => {
  it("is empty for an empty feed", () => {
    expect(chapterOrder(feed())).toEqual([]);
  });

  it("needs two trailers", () => {
    const trailer = {
      ...title(1),
      name: "T",
      publishedAt: null,
      videoKey: "k",
    };
    expect(chapterOrder(feed({ trailers: [trailer] }))).not.toContain(
      "trailers",
    );
    expect(chapterOrder(feed({ trailers: [trailer, trailer] }))).toContain(
      "trailers",
    );
  });

  it("does not count a series shelf too thin to draw as the watch chapter", () => {
    const f = feed({ mode: "series", trending: many(3, title) });
    expect(chapterOrder(f)).not.toContain("watch");
  });

  it("lists every chapter for a full member series feed", () => {
    const f = feed({
      circle: circle({ activity: many(4, entry) }),
      fresh: many(3, (i) => ({
        ...title(i),
        airDate: "2026-12-01",
        episode: 1,
        following: false,
        name: null,
        season: 1,
      })),
      lists: [
        {
          description: "",
          films: 1,
          id: "l",
          kind: "movie",
          likes: 0,
          owner: { avatarUrl: null, displayName: "A", username: "a" },
          previews: [],
          slug: "s",
          title: "L",
        },
      ],
      mode: "series",
      popular: many(4, (i) => ({
        ...title(i),
        faces: [],
        members: 1,
        rating: null,
        watchers: 1,
      })),
      rated: many(4, (i) => ({ ...title(i), rating: 4, ratings: 3 })),
      reviews: [
        {
          author: { avatarUrl: null, displayName: "A", username: "a" },
          content: "x",
          createdAt: "2026-12-01T00:00:00Z",
          id: "r",
          likes: 0,
          rating: null,
          subject: title(1),
        },
      ],
      trailers: many(2, (i) => ({
        ...title(i),
        name: "T",
        publishedAt: null,
        videoKey: "k",
      })),
    });
    expect(chapterOrder(f)).toEqual([
      "for-you",
      "tv",
      "trailers",
      "watch",
      "canon",
      "reviews",
      "community",
    ]);
  });
});
