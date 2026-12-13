import { describe, expect, it } from "vitest";
import { onGrid } from "@/motion/choreography/beat";
import {
  FEATURE_BEAT,
  SERIAL_MOTION,
  SERIAL_OPTIONS,
  SERIAL_BEAT,
} from "@/screen/detail/feature";
import { readOutsideRatings } from "@/lib/mdblist";
import { getSeries } from "@/screen/person/credits";
import {
  airSpan,
  parseSeasonNumber,
  parseSeriesId,
  seriesCertification,
  seriesDescription,
  seriesStatusFact,
} from "@/screen/series/model";
import {
  personDetailsSchema,
  seasonDetailsSchema,
  seriesDetailsSchema,
} from "@/server/tmdb/schemas";

const RAW = {
  id: 1396,
  name: "Breaking Bad",
  original_name: "Breaking Bad",
  first_air_date: "2008-01-20",
  last_air_date: "2013-09-29",
  status: "Ended",
  number_of_seasons: 5,
  number_of_episodes: 62,
  episode_run_time: [0, 45],
  poster_path: "/poster.jpg",
  backdrop_path: "/backdrop.jpg",
  created_by: [{ id: 66633, name: "Vince Gilligan", profile_path: null }],
  networks: [{ id: 174, name: "AMC", logo_path: "/amc.png" }],
  seasons: [
    { id: 1, name: "Specials", season_number: 0, episode_count: 0 },
    { id: 2, name: "Season 1", season_number: 1, episode_count: 7 },
  ],
  content_ratings: {
    results: [
      { iso_3166_1: "DE", rating: "16" },
      { iso_3166_1: "US", rating: "TV-MA" },
    ],
  },
  recommendations: {
    results: [
      { id: 60059, name: "Better Call Saul", first_air_date: "2015-02-08" },
    ],
  },
};

describe("seriesDetailsSchema", () => {
  const series = seriesDetailsSchema.parse(RAW);

  it("reads a show into the film-shaped fields the detail page shares", () => {
    expect(series).toMatchObject({
      firstAirYear: 2008,
      lastAirYear: 2013,
      posterPath: "/poster.jpg",
      runtimeMinutes: 45,
      title: "Breaking Bad",
    });
    expect(series.credits).toEqual({ cast: [], crew: [] });
    expect(series.creators.map((c) => c.name)).toEqual(["Vince Gilligan"]);
    expect(series.recommendations[0]).toMatchObject({
      firstAirYear: 2015,
      title: "Better Call Saul",
    });
  });

  it("drops an empty specials season", () => {
    expect(series.seasons.map((season) => season.name)).toEqual(["Season 1"]);
  });

  it("falls back on an unknown status", () => {
    expect(
      seriesDetailsSchema.parse({ ...RAW, status: "Cancelled?" }).status,
    ).toBe("Ended");
  });
});

describe("series model", () => {
  const series = seriesDetailsSchema.parse(RAW);

  it("parses only plain positive ids", () => {
    expect(parseSeriesId("1396")).toBe(1396);
    expect(parseSeriesId("0")).toBeNull();
    expect(parseSeriesId("12a")).toBeNull();
    expect(parseSeriesId("-3")).toBeNull();
  });

  it("spans the years an ended show aired and leaves a running one open", () => {
    expect(airSpan(series)).toBe("2008–2013");
    expect(airSpan({ ...series, status: "Returning Series" })).toBe("2008–");
    expect(airSpan({ ...series, lastAirYear: 2008 })).toBe("2008");
    expect(airSpan({ ...series, firstAirYear: null })).toBeNull();
  });

  it("describes the run and picks the US rating", () => {
    expect(seriesDescription(series)).toBe(
      "2008–2013 · 5 seasons · 62 episodes",
    );
    expect(seriesCertification(series)).toBe("TV-MA");
    expect(seriesStatusFact(series)).toBe("Ended");
    expect(seriesStatusFact({ ...series, status: "Canceled" })).toBe(
      "Canceled",
    );
  });
});

describe("seasons", () => {
  it("parses a season number, rejecting specials (0)", () => {
    expect(parseSeasonNumber("0")).toBeNull();
    expect(parseSeasonNumber("12")).toBe(12);
    expect(parseSeasonNumber("01")).toBeNull();
    expect(parseSeasonNumber("-1")).toBeNull();
    expect(parseSeasonNumber("1x")).toBeNull();
  });

  it("reads a season with its episodes and credits", () => {
    const season = seasonDetailsSchema.parse({
      id: 3572,
      name: "Season 1",
      season_number: 1,
      air_date: "2008-01-20",
      episodes: [
        {
          id: 1,
          name: "Pilot",
          episode_number: 1,
          runtime: 58,
          still_path: "/still.jpg",
          vote_average: 8.1,
        },
        { id: 2, name: "Broken", episode_number: "x" },
      ],
    });
    expect(season.airYear).toBe(2008);
    expect(season.episodes).toHaveLength(1);
    expect(season.episodes[0]).toMatchObject({
      number: 1,
      runtimeMinutes: 58,
      stillPath: "/still.jpg",
    });
    expect(season.credits).toEqual({ cast: [], crew: [] });
  });
});

describe("a person's series credits", () => {
  const credit = (over: object) => ({
    id: 1,
    credit_id: "c",
    name: "Show",
    first_air_date: "2010-01-01",
    poster_path: "/p.jpg",
    vote_count: 10,
    episode_count: 3,
    genre_ids: [18],
    ...over,
  });
  const person = personDetailsSchema.parse({
    id: 7,
    name: "Someone",
    tv_credits: {
      cast: [
        credit({ id: 1, character: "Walter" }),
        credit({ id: 2, character: "Self", genre_ids: [18] }),
        credit({ id: 3, character: "Host", genre_ids: [10767] }),
        credit({ id: 4, character: "Archive Footage" }),
      ],
      crew: [credit({ id: 1, job: "Producer", department: "Production" })],
    },
  });

  it("drops talk shows, self appearances and archive footage", () => {
    expect(person.seriesCredits.cast.map((c) => c.id)).toEqual([1]);
    expect(person.seriesCredits.crew.map((c) => c.id)).toEqual([1]);
  });

  it("merges the roles of one show into a single entry", () => {
    expect(getSeries(person)).toEqual([
      {
        detail: "as Walter · Producer · 3 episodes",
        id: 1,
        impact: 10,
        posterPath: "/p.jpg",
        title: "Show",
        year: 2010,
      },
    ]);
  });
});

describe("series ratings", () => {
  const stored = [
    { source: "imdb", value: 8.9 },
    { source: "letterboxd", value: 4.1 },
    { source: "trakt", score: 91 },
    { source: "tomatoes", score: 96 },
  ];

  it("never reads Letterboxd for a series", () => {
    expect(
      readOutsideRatings(stored, "series").map((rating) => rating.source),
    ).toEqual(["imdb", "tomatoes", "trakt"]);
    expect(
      readOutsideRatings(stored, "movie").map((rating) => rating.source),
    ).toContain("letterboxd");
  });
});

describe("the series's composition", () => {
  it("keeps every entrance on its own beat", () => {
    expect(SERIAL_BEAT).toBeGreaterThan(0);
    expect(Object.keys(SERIAL_MOTION.parts ?? {}).length).toBeGreaterThan(20);
    expect(onGrid(SERIAL_MOTION, SERIAL_BEAT)).toEqual([]);
    expect(onGrid(SERIAL_OPTIONS, SERIAL_BEAT)).toEqual([]);
  });

  it("opens its synopsis line by line and its cast from the foot, as it did", () => {
    const parts = SERIAL_MOTION.parts!;
    expect(parts.overview?.enter?.from).toMatchObject({ veil: "down" });
    expect(parts.person?.enter?.from).toMatchObject({ clip: expect.any(String) });
  });

  it("does not keep the other's time", () => {
    expect(FEATURE_BEAT).not.toBe(SERIAL_BEAT);
  });
});
