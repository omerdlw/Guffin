import "server-only";
import { cache } from "react";
import { unstable_rethrow } from "next/navigation";
import { after } from "next/server";
import type { Result } from "@omerdlw/base-framework/result";
import { report } from "@omerdlw/base-framework/utils";
import { inArray } from "drizzle-orm";
import { getOptionalUser, getViewerSession } from "@/server/auth";
import { admin } from "@/server/db/client";
import { filmStats } from "@/server/db/schema";
import { getRedisClient } from "@/server/security";
import type {
  FeaturedMovie,
  FeaturedMoviePage,
  MovieDetails,
  SeriesDetails,
} from "@/lib/tmdb";
import { pickLogo } from "@/lib/tmdb";
import { readListKind } from "@/social/lists/model";
import {
  getMovieDetails,
  getMovieList,
  getSeriesDetails,
  getSeriesImages,
  getTrendingMovies,
} from "@/server/tmdb/client";
import type { TmdbError } from "@/server/tmdb/transport";
import { getSeriesShelves } from "./series-feed";
import { getTrailers } from "./trailer-feed";
import { formatWhole, toLogline } from "@/lib/format";
import {
  type Action,
  type ActivityEntry,
  type Circle,
  type Feature,
  FEATURE_LIMIT,
  type HomeFeed,
  type HomeMember,
  type HomeMode,
  type HomeTitle,
  mediaOf,
  type Media,
  type Member,
  MEMBER_LIMIT,
  type Picks,
  POPULAR_LIMIT,
  type ShowingFilm,
} from "./model";

interface MemberRow {
  avatar_url: string | null;
  display_name: string | null;
  username: string;
}

interface TitleRow {
  backdrop_path?: string | null;
  media: Media;
  poster_path: string | null;
  release_date: string | null;
  title: string;
  tmdb_id: number;
}

interface ActivityRow extends TitleRow {
  action: Action;
  at: string;
  author: MemberRow;
  id: string;
  rating: number | null;
}

interface PulseRow {
  computed_at?: string;
  counts: {
    events: number;
    lists: number;
    members: number;
    reviews: number;
    titles: number;
  };
  lists: {
    description: string;
    id: string;
    items_count: number;
    kind?: string;
    likes_count: number;
    owner: MemberRow;
    previews: (string | null)[];
    slug: string;
    title: string;
  }[];
  popular: (TitleRow & {
    faces: MemberRow[];
    members: number;
    rating: number | null;
    watchers: number;
  })[];
  reviewers: (MemberRow & {
    bio: string | null;
    followers: number;
    id: string;
    likes: number;
    reviews: number;
    watched: number;
  })[];
  reviews: (TitleRow & {
    author: MemberRow;
    content: string;
    created_at: string;
    id: string;
    likes_count: number;
    rating: number | null;
  })[];
  rising: (TitleRow & { lift: number; week: number })[];
  top_rated: (TitleRow & { rating: number; ratings: number })[];
}

interface SocialRow extends TitleRow {
  faces: MemberRow[];
  friends: number;
  rating?: number | null;
}

interface CircleRow {
  continuing: (Omit<TitleRow, "media"> & {
    aired: number;
    at: string | null;
    episode: number | null;
    season: number | null;
    watched: number;
  })[];
  followed: string[];
  following: number;
  friends: ActivityRow[];
  library: {
    films: number;
    reviews: number;
    series: number;
    watchlist: number;
  } | null;
  matches: (TitleRow & { faces: MemberRow[]; fans: number })[];
  seeds: { media: Media; title: string; tmdb_id: number }[];
  seen: number[];
  seen_series: number[];
  shared: SocialRow[];
  suggested: (MemberRow & {
    bio: string | null;
    followers: number;
    id: string;
    mutual: number;
    reviews: number;
    shared: number;
    via: MemberRow[];
    watched: number;
  })[];
  viewer: { display_name: string | null; username: string | null };
  waiting: SocialRow[];
}

interface FeatureCandidate {
  backdropPath: string;
  id: number;
  media: Media;
  social: PulseRow["popular"][number] | null;
  trending: number | null;
}

type PulseShelves = Pick<
  HomeFeed,
  "lists" | "popular" | "rated" | "reviews" | "rising"
>;

const LOGLINE_LENGTH = 180;

const LOGLINE_ENOUGH_LENGTH = 80;

const EMPTY_PULSE: PulseRow = {
  counts: { events: 0, lists: 0, members: 0, reviews: 0, titles: 0 },
  lists: [],
  popular: [],
  reviewers: [],
  reviews: [],
  rising: [],
  top_rated: [],
};

const PULSE_STALE_MS = 30 * 60_000;

const PULSE_LOCK_KEY = "home:pulse:lock";

const PULSE_LOCK_SECONDS = 180;

const FEATURE_SPARE_CANDIDATES = 2;

const FEATURE_GENRE_LIMIT = 3;

const REVIEW_LIMIT = 8;

const PICKS_MIN_TITLES = 4;

const PICKS_RANK_CONSTANT = 10;

const ROW_LIMIT = 16;

const SHOWING_LIMIT = 20;

const TRAILER_CANDIDATES = 30;

const RISING_LIMIT = 10;

const SEED_LIMIT = 3;

const THEATRES_MIN_VOTES = 25;

const SHARED_NAMES = 2;

const keyOf = (media: Media, id: number) => `${media}:${id}`;

function fuseRankings<T>(
  lists: readonly (readonly T[])[],
  key: (item: T) => string,
  k = 60,
): { item: T; score: number }[] {
  const scores = new Map<string, { item: T; score: number }>();
  for (const list of lists) {
    list.forEach((item, rank) => {
      const id = key(item);
      const entry = scores.get(id) ?? { item, score: 0 };
      entry.score += 1 / (k + rank + 1);
      scores.set(id, entry);
    });
  }
  return [...scores.values()].sort((a, b) => b.score - a.score);
}

const rotate = <T>(items: readonly T[], by: number): T[] => [
  ...items.slice(by),
  ...items.slice(0, by),
];

function takeUnseen<T extends { id: number; media: Media }>(
  items: readonly T[],
  shown: Set<string>,
  limit: number,
): T[] {
  const kept = items
    .filter((item) => !shown.has(keyOf(item.media, item.id)))
    .slice(0, limit);
  kept.forEach((item) => shown.add(keyOf(item.media, item.id)));
  return kept;
}

const yearOf = (date: string | null | undefined): number | null => {
  const year = Number(date?.slice(0, 4));
  return Number.isFinite(year) && year > 0 ? year : null;
};

const featureLogline = (overview: string | null | undefined) =>
  toLogline(overview, LOGLINE_LENGTH, LOGLINE_ENOUGH_LENGTH);

const resultsOf = (
  outcome: Result<FeaturedMoviePage, TmdbError>,
): FeaturedMovie[] => (outcome.success ? outcome.data.results : []);

const toMember = (row: MemberRow): Member => ({
  avatarUrl: row.avatar_url,
  displayName: row.display_name || row.username,
  username: row.username,
});

const toTitle = (row: TitleRow): HomeTitle => ({
  backdropPath: row.backdrop_path ?? null,
  id: row.tmdb_id,
  media: row.media,
  posterPath: row.poster_path,
  title: row.title,
  year: yearOf(row.release_date),
});

const fromTmdb = (movie: FeaturedMovie): HomeTitle => ({
  backdropPath: movie.backdropPath,
  id: movie.id,
  media: "movie",
  posterPath: movie.posterPath,
  title: movie.title,
  year: movie.releaseYear,
});

const toActivity = (row: ActivityRow): ActivityEntry => ({
  action: row.action,
  at: row.at,
  author: toMember(row.author),
  id: row.id,
  rating: row.rating,
  subject: toTitle(row),
});

const toIsoDate = (time: number) => new Date(time).toISOString().slice(0, 10);

function uniqueMovies(movies: readonly FeaturedMovie[]): FeaturedMovie[] {
  const seen = new Set<number>();
  return movies.filter((movie) => {
    if (seen.has(movie.id)) return false;
    seen.add(movie.id);
    return true;
  });
}

const firstName = (member: MemberRow) =>
  (member.display_name || member.username).split(/\s+/)[0] ?? member.username;

function suggestionReason(row: CircleRow["suggested"][number]): string {
  if (row.via.length > 0 && row.mutual >= 2) {
    const names = row.via.slice(0, SHARED_NAMES).map(firstName);
    const rest = row.mutual - names.length;
    return rest > 0
      ? `Followed by ${names.join(", ")} + ${rest}`
      : `Followed by ${names.join(" and ")}`;
  }
  if (row.shared > 0) return `${formatWhole(row.shared)} titles in common`;
  return `Followed by ${row.mutual} you follow`;
}

function selectMembers(
  pulse: PulseRow,
  circle: CircleRow | null,
): HomeMember[] {
  const self = circle?.viewer.username ?? null;
  const suggested: HomeMember[] = (circle?.suggested ?? []).map((row) => ({
    ...toMember(row),
    bio: row.bio,
    followers: row.followers,
    id: row.id,
    reason: suggestionReason(row),
    reviews: row.reviews,
    watched: row.watched,
  }));
  const followed = new Set(circle?.followed ?? []);
  const reviewers: HomeMember[] = pulse.reviewers
    .filter((row) => row.username !== self && !followed.has(row.id))
    .map((row) => ({
      ...toMember(row),
      bio: row.bio,
      followers: row.followers,
      id: row.id,
      reason: `${formatWhole(row.likes)} likes this month`,
      reviews: row.reviews,
      watched: row.watched,
    }));
  const taken = new Set(suggested.map((member) => member.id));
  return [
    ...suggested,
    ...reviewers.filter((member) => !taken.has(member.id)),
  ].slice(0, MEMBER_LIMIT);
}

function pickShowing(
  {
    playing,
    upcoming,
  }: { playing: FeaturedMovie[]; upcoming: FeaturedMovie[] },
  minVotes: number,
  today: string,
): { soon: FeaturedMovie[]; theatres: FeaturedMovie[] } {
  const byPopularity = (a: FeaturedMovie, b: FeaturedMovie) =>
    b.popularity - a.popularity;
  const releasedBy = (movie: FeaturedMovie) => movie.releaseDate ?? "";

  const theatres = uniqueMovies(playing)
    .filter(
      (movie) =>
        movie.posterPath &&
        movie.voteCount >= minVotes &&
        releasedBy(movie) <= today,
    )
    .sort(byPopularity)
    .slice(0, SHOWING_LIMIT)
    .sort((a, b) => releasedBy(b).localeCompare(releasedBy(a)));
  const soon = uniqueMovies(upcoming)
    .filter((movie) => movie.posterPath && releasedBy(movie) > today)
    .sort(byPopularity)
    .slice(0, SHOWING_LIMIT)
    .sort((a, b) => releasedBy(a).localeCompare(releasedBy(b)));

  return { soon, theatres };
}

function mergeFeatureCandidates(
  trending: readonly { backdropPath: string | null; id: number }[],
  popular: PulseRow["popular"],
  media: Media,
): FeatureCandidate[] {
  const world: FeatureCandidate[] = trending.map((title, rank) => ({
    backdropPath: title.backdropPath ?? "",
    id: title.id,
    media,
    social: null,
    trending: rank + 1,
  }));
  const members: FeatureCandidate[] = popular
    .filter((title) => title.media === media)
    .map((title) => ({
      backdropPath: title.backdrop_path ?? "",
      id: title.tmdb_id,
      media: title.media,
      social: title,
      trending: null,
    }));
  const find = (list: FeatureCandidate[], candidate: FeatureCandidate) =>
    list.find(
      (other) => other.media === candidate.media && other.id === candidate.id,
    );

  const fused = fuseRankings([world, members], (c) => keyOf(c.media, c.id))
    .map(({ item }) => ({
      ...item,
      social: item.social ?? find(members, item)?.social ?? null,
      trending: item.trending ?? find(world, item)?.trending ?? null,
      backdropPath:
        item.backdropPath || find(members, item)?.backdropPath || "",
    }))
    .filter((candidate) => candidate.backdropPath);

  return fused.slice(0, FEATURE_LIMIT + FEATURE_SPARE_CANDIDATES);
}

type FeatureSource =
  | { media: "movie"; movie: MovieDetails }
  | { media: "series"; series: SeriesDetails };

function toFeature(
  candidate: FeatureCandidate,
  source: FeatureSource,
): Feature | null {
  const detail = source.media === "movie" ? source.movie : source.series;
  const backdropPath = detail.backdropPath ?? candidate.backdropPath;
  if (!backdropPath) return null;
  const { social } = candidate;
  return {
    backdropPath,
    genres: detail.genres.slice(0, FEATURE_GENRE_LIMIT).map(({ name }) => name),
    id: detail.id,
    logline: featureLogline(detail.overview),
    logo: pickLogo(detail.images.logos),
    media: source.media,
    posterPath: detail.posterPath,
    runtime: detail.runtimeMinutes,
    seasons: source.media === "series" ? source.series.seasonCount : null,
    social: social
      ? {
          faces: social.faces.map(toMember),
          rating: social.rating,
          watchers: social.members,
        }
      : null,
    title: detail.title,
    trending: candidate.trending,
    year:
      source.media === "movie"
        ? source.movie.releaseYear
        : source.series.firstAirYear,
  };
}

function toPulseShelves(pulse: PulseRow): PulseShelves {
  const shown = new Set<string>();
  const popular = takeUnseen(
    pulse.popular
      .filter((row) => row.poster_path)
      .map((row) => ({
        ...toTitle(row),
        faces: row.faces.map(toMember),
        members: row.members,
        rating: row.rating,
        watchers: row.watchers,
      })),
    shown,
    POPULAR_LIMIT,
  );
  const rising = takeUnseen(
    pulse.rising
      .filter((row) => row.lift >= 1 && row.poster_path)
      .map((row) => ({
        ...toTitle(row),
        lift: row.lift,
        week: row.week,
      })),
    shown,
    RISING_LIMIT,
  );

  return {
    lists: pulse.lists.map((row) => ({
      description: row.description,
      films: row.items_count,
      id: row.id,
      kind: readListKind(row.kind),
      likes: row.likes_count,
      owner: toMember(row.owner),
      previews: row.previews,
      slug: row.slug,
      title: row.title,
    })),
    popular,
    rated: pulse.top_rated
      .filter((row) => row.poster_path)
      .slice(0, ROW_LIMIT)
      .sort((a, b) => b.rating - a.rating || b.ratings - a.ratings)
      .map((row) => ({
        ...toTitle(row),
        rating: row.rating,
        ratings: row.ratings,
      })),
    reviews: pulse.reviews.slice(0, REVIEW_LIMIT).map((row) => ({
      author: toMember(row.author),
      content: row.content,
      createdAt: row.created_at,
      id: row.id,
      likes: row.likes_count,
      rating: row.rating,
      subject: toTitle(row),
    })),
    rising,
  };
}

async function recompute(): Promise<void> {
  const redis = getRedisClient();
  if (redis) {
    const acquired = await redis
      .set(PULSE_LOCK_KEY, 1, { ex: PULSE_LOCK_SECONDS, nx: true })
      .catch(() => "OK");
    if (!acquired) return;
  }
  await admin().call("refresh_home_pulse");
}

function recomputeLater(): void {
  after(() =>
    recompute().catch((error: unknown) => report("Home pulse refresh", error)),
  );
}

async function getPulse(media: Media): Promise<PulseRow> {
  try {
    const data = (await admin().call("get_home_pulse", {
      p_media: media,
    })) as PulseRow | null;
    const at = data?.computed_at ? Date.parse(data.computed_at) : NaN;
    if (!data || !Number.isFinite(at)) {
      recomputeLater();
      return EMPTY_PULSE;
    }
    if (Date.now() - at > PULSE_STALE_MS) recomputeLater();
    return { ...EMPTY_PULSE, ...data };
  } catch (error) {
    unstable_rethrow(error);
    report("Home pulse read", error);
    return EMPTY_PULSE;
  }
}

async function getCircle(): Promise<CircleRow | null> {
  try {
    if (!(await getOptionalUser())) return null;
    const session = await getViewerSession();
    return (
      ((await session.call("get_home_circle")) as CircleRow | null) ?? null
    );
  } catch (error) {
    unstable_rethrow(error);
    report("Home circle read", error);
    return null;
  }
}

async function getLive(): Promise<ActivityEntry[]> {
  try {
    const rows = (await admin().call("get_home_live")) as ActivityRow[] | null;
    return (rows ?? []).map(toActivity);
  } catch (error) {
    unstable_rethrow(error);
    report("Home live read", error);
    return [];
  }
}

async function getWaiting(ids: number[]): Promise<Map<number, number>> {
  const waiting = new Map<number, number>();
  if (ids.length === 0) return waiting;
  try {
    const { db } = await getViewerSession();
    const data = await db
      .select({
        tmdbId: filmStats.tmdbId,
        watchlistCount: filmStats.watchlistCount,
      })
      .from(filmStats)
      .where(inArray(filmStats.tmdbId, ids));
    for (const row of data) {
      if (row.tmdbId !== null) waiting.set(row.tmdbId, row.watchlistCount ?? 0);
    }
  } catch (error) {
    unstable_rethrow(error);
    report("Home film stats read", error);
  }
  return waiting;
}

async function getFeatures(
  trending: readonly { backdropPath: string | null; id: number }[],
  pulse: PulseRow,
  media: Media,
): Promise<Feature[]> {
  const candidates = mergeFeatureCandidates(trending, pulse.popular, media);
  const details = await Promise.all(
    candidates.map((candidate) =>
      candidate.media === "series"
        ? getSeriesDetails(candidate.id).then((outcome) =>
            outcome.success
              ? ({ media: "series", series: outcome.data } as const)
              : null,
          )
        : getMovieDetails(candidate.id).then((outcome) =>
            outcome.success
              ? ({ media: "movie", movie: outcome.data } as const)
              : null,
          ),
    ),
  );
  return candidates
    .flatMap((candidate, index) => {
      const source = details[index];
      const feature = source ? toFeature(candidate, source) : null;
      return feature ? [feature] : [];
    })
    .slice(0, FEATURE_LIMIT);
}

interface Recommendation {
  backdropPath: string | null;
  id: number;
  posterPath: string | null;
  title: string;
  year: number | null;
}

async function recommendationsFor(seed: {
  media: Media;
  tmdb_id: number;
}): Promise<Recommendation[]> {
  if (seed.media === "series") {
    const outcome = await getSeriesDetails(seed.tmdb_id);
    return outcome.success
      ? outcome.data.recommendations.map((series) => ({
          backdropPath: series.backdropPath,
          id: series.id,
          posterPath: series.posterPath,
          title: series.title,
          year: series.firstAirYear,
        }))
      : [];
  }
  const outcome = await getMovieDetails(seed.tmdb_id);
  return outcome.success
    ? outcome.data.recommendations.map((movie) => ({
        backdropPath: movie.backdropPath,
        id: movie.id,
        posterPath: movie.posterPath,
        title: movie.title,
        year: movie.releaseYear,
      }))
    : [];
}

async function getPicks(
  circle: CircleRow,
  media: Media,
): Promise<Picks | null> {
  const seeds = circle.seeds
    .filter((seed) => seed.media === media)
    .slice(0, SEED_LIMIT);
  if (seeds.length === 0) return null;
  const seenMovies = new Set([
    ...circle.seen,
    ...circle.seeds.filter((s) => s.media === "movie").map((s) => s.tmdb_id),
  ]);
  const seenSeries = new Set([
    ...circle.seen_series,
    ...circle.seeds.filter((s) => s.media === "series").map((s) => s.tmdb_id),
  ]);
  const lists = (await Promise.all(seeds.map(recommendationsFor))).map(
    (recommendations, index) => {
      const media = seeds[index]!.media;
      const seen = media === "series" ? seenSeries : seenMovies;
      return recommendations
        .filter((title) => title.posterPath && !seen.has(title.id))
        .map((title) => ({ ...title, media }));
    },
  );
  const titles = fuseRankings(
    lists,
    (title) => keyOf(title.media, title.id),
    PICKS_RANK_CONSTANT,
  )
    .slice(0, ROW_LIMIT)
    .map(({ item }) => item);
  if (titles.length < PICKS_MIN_TITLES) return null;
  const lead = seeds.find((_, i) => lists[i]!.length > 0) ?? seeds[0]!;
  return { because: lead.title, titles };
}

const toSocial = (row: SocialRow) => ({
  ...toTitle(row),
  faces: row.faces.map(toMember),
  friends: row.friends,
  rating: row.rating ?? null,
});

/** A random textless backdrop of a series, the way its own page picks one. */
async function randomBackdrop(
  id: number,
  fallback: string | null,
): Promise<string | null> {
  const images = await getSeriesImages(id).catch(() => null);
  const pool = images?.success
    ? images.data.backdrops.filter((image) => !image.language)
    : [];
  if (pool.length === 0) return fallback;
  return pool[Math.floor(Math.random() * pool.length)]!.filePath;
}

async function getCircleFeed(
  circle: CircleRow | null,
  media: Media,
): Promise<Circle | null> {
  if (!circle) return null;
  const ofMode = (row: { media: Media }) => row.media === media;
  return {
    activity: circle.friends.filter(ofMode).map(toActivity),
    continuing:
      media === "series"
        ? await Promise.all(
            circle.continuing.map(async (row) => {
              const title = toTitle({ ...row, media: "series" });
              return {
                ...title,
                aired: row.aired,
                at: row.at,
                backdropPath: await randomBackdrop(
                  row.tmdb_id,
                  title.backdropPath,
                ),
                episode: row.episode,
                season: row.season,
                watched: row.watched,
              };
            }),
          )
        : [],
    following: circle.following,
    library: circle.library,
    matches: circle.matches.filter(ofMode).map((row) => ({
      ...toTitle(row),
      faces: row.faces.map(toMember),
      fans: row.fans,
    })),
    name: circle.viewer.display_name || circle.viewer.username || "",
    picks: await getPicks(circle, media),
    shared: circle.shared.filter(ofMode).map(toSocial),
    username: circle.viewer.username,
    waiting: circle.waiting.filter(ofMode).map(toSocial),
  };
}

type ModeShelves = Pick<
  HomeFeed,
  | "features"
  | "fresh"
  | "returning"
  | "soon"
  | "theatres"
  | "top"
  | "trailers"
  | "trending"
>;

const NO_SHELVES: ModeShelves = {
  features: [],
  fresh: [],
  returning: [],
  soon: [],
  theatres: [],
  top: [],
  trailers: [],
  trending: [],
};

/** Changes the lead every half hour, so going back shows the same page. */
const LEAD_TURN_MS = 30 * 60_000;

const shuffled = <T>(items: readonly T[]): T[] =>
  rotate(
    items,
    items.length ? Math.floor(Date.now() / LEAD_TURN_MS) % items.length : 0,
  );

async function getMovieShelves(pulse: PulseRow): Promise<ModeShelves> {
  const [week, playing, playingNext, upcoming, upcomingNext, upcomingLast] =
    await Promise.all([
      getTrendingMovies("week"),
      getMovieList("now_playing"),
      getMovieList("now_playing", { page: 2 }),
      getMovieList("upcoming"),
      getMovieList("upcoming", { page: 2 }),
      getMovieList("upcoming", { page: 3 }),
    ]);
  const { soon, theatres } = pickShowing(
    {
      playing: [...resultsOf(playing), ...resultsOf(playingNext)],
      upcoming: [
        ...resultsOf(upcoming),
        ...resultsOf(upcomingNext),
        ...resultsOf(upcomingLast),
      ],
    },
    THEATRES_MIN_VOTES,
    toIsoDate(Date.now()),
  );
  const [features, waiting, trailers] = await Promise.all([
    getFeatures(uniqueMovies(resultsOf(week)), pulse, "movie"),
    getWaiting([...theatres, ...soon].map((movie) => movie.id)),
    getTrailers(
      uniqueMovies([...soon, ...theatres])
        .sort((a, b) => b.popularity - a.popularity)
        .slice(0, TRAILER_CANDIDATES)
        .map(fromTmdb),
    ),
  ]);
  const toShowing = (movie: FeaturedMovie): ShowingFilm => ({
    ...fromTmdb(movie),
    releaseDate: movie.releaseDate,
    waiting: waiting.get(movie.id) ?? 0,
  });
  return {
    ...NO_SHELVES,
    features: shuffled(features),
    soon: soon.map(toShowing),
    theatres: theatres.map(toShowing),
    trailers,
  };
}

async function getSeriesHome(
  pulse: PulseRow,
  following: ReadonlySet<number>,
): Promise<ModeShelves> {
  const shelves = await getSeriesShelves(following);
  const [features, trailers] = await Promise.all([
    getFeatures(shelves.trending, pulse, "series"),
    getTrailers(
      [...shelves.returning, ...shelves.trending, ...shelves.fresh]
        .filter((title) => title.backdropPath)
        .slice(0, TRAILER_CANDIDATES),
    ),
  ]);
  return { ...NO_SHELVES, ...shelves, features: shuffled(features), trailers };
}

export const getHomeFeed = cache(
  async (mode: HomeMode = "movies"): Promise<HomeFeed> => {
    const media = mediaOf(mode);
    const [pulse, circleRow, rawLive] = await Promise.all([
      getPulse(media),
      getCircle(),
      getLive(),
    ]);
    const following = new Set(circleRow?.continuing.map((row) => row.tmdb_id));

    const [circle, shelves] = await Promise.all([
      getCircleFeed(circleRow, media),
      mode === "series"
        ? getSeriesHome(pulse, following)
        : getMovieShelves(pulse),
    ]);

    return {
      ...toPulseShelves(pulse),
      ...shelves,
      circle,
      live: rawLive.filter((entry) => entry.subject.media === media),
      members: selectMembers(pulse, circleRow),
      mode,
      pulse: pulse.counts,
    };
  },
);
