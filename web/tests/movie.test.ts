import { describe, expect, it } from "vitest";
import { onGrid } from "@/motion/choreography/beat";
import {
  FEATURE_BEAT,
  FEATURE_MOTION,
  FEATURE_OPTIONS,
  SERIAL_BEAT,
} from "@/screen/detail/feature";
import {
  gatherCandidates,
  type KeywordPage,
  keywordWeight,
  type MovieKeyword,
  rankCareerFilms,
  type RankedFilm,
  rankSimilar,
  seriesStem,
  type SimilarSource,
} from "@/screen/movie/recommend";
import {
  mdblistResponseSchema,
  nextRefresh,
  readOutsideRatings,
  REFRESH_EVERY_MS,
} from "@/lib/mdblist";

const FULL = [
  { source: "imdb", value: 8.1, score: 81, votes: 1_200_000 },
  { source: "metacritic", value: 74, score: 74, votes: 50 },
  { source: "metacriticuser", value: 8.2, score: 82 },
  { source: "trakt", value: 81, score: 81, votes: 40_000 },
  { source: "tomatoes", value: 92, score: 92, votes: 300, fresh: 1 },
  { source: "popcorn", value: 89, score: 89 },
  { source: "letterboxd", value: 4.1, score: 82 },
  { source: "tmdb", value: 80, score: 80 },
];

describe("readOutsideRatings", () => {
  it("prints each source on its own scale, in the row's order", () => {
    expect(readOutsideRatings(FULL)).toEqual([
      { source: "imdb", value: "8.1" },
      { source: "tomatoes", tier: "certified", value: "92%" },
      { source: "letterboxd", value: "4.1" },
      { source: "metacritic", value: "74" },
      { source: "trakt", value: "81%" },
    ]);
  });

  it("leaves out a missing or empty score", () => {
    expect(
      readOutsideRatings([
        { source: "imdb", value: 7, score: 70 },
        { source: "tomatoes", value: null, score: null },
        { source: "metacritic", value: 0, score: 0 },
      ]),
    ).toEqual([{ source: "imdb", value: "7.0" }]);
  });

  it("falls back to the normalised score", () => {
    expect(
      readOutsideRatings([
        { source: "imdb", value: null, score: 76 },
        { source: "letterboxd", value: null, score: 70 },
      ]),
    ).toEqual([
      { source: "imdb", value: "7.6" },
      { source: "letterboxd", value: "3.5" },
    ]);
  });

  it("survives a malformed entry or payload", () => {
    expect(
      readOutsideRatings([
        "junk",
        { source: "trakt", value: "eighty", score: 80.4 },
      ]),
    ).toEqual([{ source: "trakt", value: "80%" }]);
    expect(readOutsideRatings(null)).toEqual([]);
    expect(readOutsideRatings({ nope: true })).toEqual([]);
  });

  it("reads the ratings out of a whole response", () => {
    const parsed = mdblistResponseSchema.parse({ title: "X", ratings: FULL });
    expect(readOutsideRatings(parsed.ratings)).toHaveLength(5);
  });
});

describe("verdicts", () => {
  const tomato = (over: Record<string, unknown>) =>
    readOutsideRatings([{ source: "tomatoes", ...over }])[0]?.tier;

  it("reads a Tomatometer as Rotten Tomatoes badges it", () => {
    expect(tomato({ score: 59, votes: 300, fresh: 1 })).toBe("rotten");
    expect(tomato({ score: 60, votes: 300 })).toBe("fresh");
    expect(tomato({ score: 90, votes: 300 })).toBe("fresh");
    expect(tomato({ score: 90, votes: 40, fresh: 1 })).toBe("fresh");
    expect(tomato({ score: 75, votes: 80, fresh: true })).toBe("certified");
  });
});

describe("nextRefresh", () => {
  const now = new Date("2026-12-02T12:00:00Z");
  const two = readOutsideRatings(FULL.slice(0, 2));

  it("never asks again for a film with all five", () => {
    expect(nextRefresh(readOutsideRatings(FULL), "2026-11-20", now)).toBe(null);
  });

  it("asks a young film missing scores again in ten days", () => {
    expect(nextRefresh(two, "2026-11-20", now)?.getTime()).toBe(
      now.getTime() + REFRESH_EVERY_MS,
    );
    expect(nextRefresh(two, "2027-03-01", now)).not.toBe(null);
  });

  it("leaves an old or undated film as it is", () => {
    expect(nextRefresh(two, "1994-09-23", now)).toBe(null);
    expect(nextRefresh(two, null, now)).toBe(null);
    expect(nextRefresh([], "2010-01-01", now)).toBe(null);
  });
});

const DRAMA = 18;
const ROMANCE = 10749;
const ACTION = 28;

function film(id: number, over: Partial<RankedFilm> = {}): RankedFilm {
  return {
    genreIds: [DRAMA, ROMANCE],
    id,
    originalLanguage: "en",
    posterPath: `/p${id}.jpg`,
    releaseYear: 2000,
    title: `Film${id}`,
    voteAverage: 7.5,
    voteCount: 2_000,
    ...over,
  };
}

const kw = (id: number, name = `theme ${id}`): MovieKeyword => ({ id, name });

const source: SimilarSource = {
  genreIds: [DRAMA, ROMANCE],
  id: 1,
  keywords: [
    kw(10, "adultery"),
    kw(11, "secret love"),
    kw(12, "hong kong"),
    kw(13, "1960s"),
    kw(14, "neighbor"),
    kw(15, "loneliness"),
  ],
  originalLanguage: "zh",
  releaseYear: 2000,
};

function page(
  keyword: MovieKeyword,
  total: number,
  ids: number[],
): KeywordPage {
  return { keyword, results: ids.map((id) => film(id)), total };
}

describe("keywordWeight", () => {
  it("weighs rare themes above common ones and drops the near-universal", () => {
    expect(keywordWeight(kw(1, "rare"), 20)).toBeGreaterThan(
      keywordWeight(kw(2, "common"), 1_000),
    );
    expect(keywordWeight(kw(3, "everywhere"), 5_000)).toBe(0);
  });

  it("counts places and production facts for less", () => {
    const theme = keywordWeight(kw(1, "grief"), 100);
    expect(keywordWeight(kw(2, "vienna, austria"), 100)).toBeLessThan(theme);
    expect(keywordWeight(kw(3, "sequel"), 100)).toBeLessThan(theme);
  });
});

describe("rankSimilar", () => {
  const pages = [
    page(source.keywords[0]!, 60, [2, 3]),
    page(source.keywords[1]!, 40, [2, 3]),
    page(source.keywords[2]!, 300, [4]),
  ];
  const blockbuster = film(9, {
    genreIds: [ACTION, ROMANCE],
    voteCount: 40_000,
  });
  const recommendations = [blockbuster, film(3)];

  const run = (exclude = new Set<number>()) => {
    const candidates = gatherCandidates(
      source,
      pages,
      recommendations,
      exclude,
    );
    const keywords = new Map<number, MovieKeyword[]>([
      [2, [source.keywords[0]!, source.keywords[1]!]],
      [3, [source.keywords[0]!]],
      [4, [source.keywords[2]!]],
      [9, [kw(99, "superhero")]],
    ]);
    return rankSimilar(source, pages, candidates, keywords);
  };

  it("needs shared themes: a popular TMDB pick with none is left out", () => {
    const ids = run().map((f) => f.id);
    expect(ids).toContain(2);
    expect(ids).not.toContain(9);
  });

  it("lets TMDB's vote carry a single shared theme, but not a lone one", () => {
    const ids = run().map((f) => f.id);
    expect(ids).toContain(3);
    expect(ids).not.toContain(4);
  });

  it("puts the film sharing more themes first", () => {
    expect(run()[0]!.id).toBe(2);
  });

  it("leaves out excluded films (the collection, the director's row)", () => {
    expect(run(new Set([2])).map((f) => f.id)).not.toContain(2);
  });

  it("is stable: the same inputs give the same order", () => {
    expect(run().map((f) => f.id)).toEqual(run().map((f) => f.id));
  });

  it("falls back to TMDB's genre-checked list when themes find too few", () => {
    const bare: SimilarSource = { ...source, keywords: [] };
    const recs = [film(5), film(6), film(7, { genreIds: [ACTION] }), film(8)];
    const candidates = gatherCandidates(bare, [], recs, new Set());
    const ids = rankSimilar(bare, [], candidates, new Map()).map((f) => f.id);
    expect(ids).toEqual([5, 6, 8]);
  });
});

describe("rankCareerFilms", () => {
  it("ranks by a vote-weighted rating and drops unreleased or excluded films", () => {
    const films = [
      { ...film(1), voteAverage: 8.4, voteCount: 650 },
      { ...film(2), voteAverage: 8.2, voteCount: 9_000 },
      { ...film(3), voteAverage: 7.4, voteCount: 3_000 },
      { ...film(4), voteAverage: 0, voteCount: 0 },
      { ...film(5), voteAverage: 8.8, voteCount: 20_000 },
    ];
    expect(rankCareerFilms(films, new Set([5])).map((f) => f.id)).toEqual([
      2, 1, 3,
    ]);
  });
});

describe("seriesStem", () => {
  it("folds a franchise's titles to one stem", () => {
    expect(seriesStem("Transporter 3")).toBe(seriesStem("The Transporter"));
    expect(seriesStem("Inuyasha the Movie 4: Fire on the Mystic Island")).toBe(
      seriesStem("Inuyasha the Movie: Affections Touching Across Time"),
    );
    expect(seriesStem("Star Wars: The Rise of Skywalker")).toBe(
      seriesStem("Star Wars"),
    );
    expect(seriesStem("The Matrix Reloaded")).toBe(seriesStem("The Matrix"));
    expect(seriesStem("Before Sunset")).not.toBe(seriesStem("Casablanca"));
  });
});

describe("rankCareerFilms floor", () => {
  it("drops shorts far below the director's best-known film", () => {
    const films = [
      { ...film(1), voteCount: 5_000 },
      { ...film(2), voteCount: 60 },
      { ...film(3), voteCount: 400 },
    ];
    expect(rankCareerFilms(films, new Set()).map((f) => f.id)).toEqual([1, 3]);
  });
});

describe("rankCareerFilms series", () => {
  it("keeps one film per series in a person's row", () => {
    const films = [
      { ...film(1), title: "Police Story", voteCount: 2_000 },
      { ...film(2), title: "Police Story 2", voteCount: 900 },
      { ...film(3), title: "Hero", voteCount: 3_000 },
    ];
    expect(rankCareerFilms(films, new Set()).map((f) => f.id)).toEqual([3, 1]);
  });
});

describe("the movie's composition", () => {
  it("keeps every entrance on its own beat", () => {
    expect(FEATURE_BEAT).toBeGreaterThan(0);
    expect(Object.keys(FEATURE_MOTION.parts ?? {}).length).toBeGreaterThan(20);
    expect(onGrid(FEATURE_MOTION, FEATURE_BEAT)).toEqual([]);
    expect(onGrid(FEATURE_OPTIONS, FEATURE_BEAT)).toEqual([]);
  });

  it("opens its synopsis line by line and its cast from the foot, as it did", () => {
    const parts = FEATURE_MOTION.parts!;
    expect(parts.overview?.enter?.from).toMatchObject({ veil: "down" });
    expect(parts.person?.enter?.from).toMatchObject({ clip: expect.any(String) });
  });

  it("does not keep the other's time", () => {
    expect(FEATURE_BEAT).not.toBe(SERIAL_BEAT);
  });
});
