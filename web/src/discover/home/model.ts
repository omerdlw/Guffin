import { HOME, MASK_KEEP, shade } from "@/design/tokens";
import { tmdbImageUrl } from "@/lib/tmdb";
import type { ListKind } from "@/social/lists/model";

export type Media = "movie" | "series";

/** The two halves of the home page. Each one is a whole page of its own. */
export type HomeMode = "movies" | "series";

export const HOME_MODE_COOKIE = "home-mode";

export const modeOf = (value: string | null | undefined): HomeMode | null =>
  value === "movies" || value === "series" ? value : null;

export const mediaOf = (mode: HomeMode): Media =>
  mode === "series" ? "series" : "movie";

export interface HomeTitle {
  backdropPath: string | null;
  id: number;
  media: Media;
  posterPath: string | null;
  title: string;
  year: number | null;
}

export interface Member {
  avatarUrl: string | null;
  displayName: string;
  username: string;
}

export interface Feature extends HomeTitle {
  backdropPath: string;
  genres: string[];
  logline: string | null;
  logo: { aspect: number; mono: boolean; path: string } | null;
  runtime: number | null;
  seasons: number | null;
  social: { faces: Member[]; rating: number | null; watchers: number } | null;
  trending: number | null;
}

export interface PopularTitle extends HomeTitle {
  faces: Member[];
  members: number;
  rating: number | null;
  watchers: number;
}

export interface RisingTitle extends HomeTitle {
  lift: number;
  week: number;
}

export interface RatedTitle extends HomeTitle {
  rating: number;
  ratings: number;
}

export interface ShowingFilm extends HomeTitle {
  releaseDate: string | null;
  waiting: number;
}

export interface HomeReview {
  author: Member;
  content: string;
  createdAt: string;
  id: string;
  likes: number;
  rating: number | null;
  subject: HomeTitle;
}

export interface HomeList {
  description: string;
  id: string;
  films: number;
  kind: ListKind;
  likes: number;
  owner: Member;
  previews: (string | null)[];
  slug: string;
  title: string;
}

export interface HomeMember extends Member {
  bio: string | null;
  followers: number;
  id: string;
  reason: string;
  reviews: number;
  watched: number;
}

export type Action =
  | "finished"
  | "liked"
  | "rated"
  | "reviewed"
  | "wants"
  | "watched"
  | "watching";

export interface ActivityEntry {
  action: Action;
  at: string;
  author: Member;
  id: string;
  rating: number | null;
  subject: HomeTitle;
}

export interface SeriesProgress extends HomeTitle {
  aired: number;
  at: string | null;
  episode: number | null;
  season: number | null;
  watched: number;
}

export interface SocialTitle extends HomeTitle {
  faces: Member[];
  friends: number;
  rating: number | null;
}

export interface MatchTitle extends HomeTitle {
  faces: Member[];
  fans: number;
}

export interface Library {
  films: number;
  reviews: number;
  series: number;
  watchlist: number;
}

export interface Picks {
  because: string;
  titles: HomeTitle[];
}

interface Pulse {
  events: number;
  lists: number;
  members: number;
  reviews: number;
  titles: number;
}

export interface Circle {
  activity: ActivityEntry[];
  continuing: SeriesProgress[];
  following: number;
  library: Library | null;
  matches: MatchTitle[];
  name: string;
  picks: Picks | null;
  shared: SocialTitle[];
  username: string | null;
  waiting: SocialTitle[];
}

export interface Trailer extends HomeTitle {
  name: string;
  publishedAt: string | null;
  videoKey: string;
}

/** A new episode that has just aired. */
export interface FreshEpisode extends HomeTitle {
  airDate: string;
  episode: number;
  following: boolean;
  name: string | null;
  season: number;
}

/** A series with a premiere, a new season or a return on the calendar. */
export interface ReturningShow extends HomeTitle {
  airDate: string;
  episode: number;
  kind: "premiere" | "return" | "season";
  season: number;
}

export interface HomeFeed {
  circle: Circle | null;
  features: Feature[];
  fresh: FreshEpisode[];
  mode: HomeMode;
  returning: ReturningShow[];
  top: HomeTitle[];
  trailers: Trailer[];
  trending: HomeTitle[];
  lists: HomeList[];
  live: ActivityEntry[];
  members: HomeMember[];
  popular: PopularTitle[];
  pulse: Pulse;
  rated: RatedTitle[];
  reviews: HomeReview[];
  rising: RisingTitle[];
  soon: ShowingFilm[];
  theatres: ShowingFilm[];
}

export const CHAPTERS = {
  live: {
    label: "Happening now",
    text: "See what members are watching, rating and adding to their shelves right now.",
    title: "Happening now",
  },
  watch: {
    label: "What to watch",
    text: "Save the films and series you mean to see, so choosing tonight takes a minute.",
    title: "What to watch next",
  },
  rate: {
    label: "The canon",
    text: "Half-star ratings that add up, title by title, to a portrait of your taste.",
    title: "The members’ canon",
  },
  review: {
    label: "Reviews",
    text: "Write a line or an essay, then read what everyone else made of it.",
    title: "Popular reviews",
  },
  lists: {
    label: "Community",
    text: "Rank your favourites or gather a season. Lists are made to be shared.",
    title: "Popular lists",
  },
  follow: {
    label: "Community",
    text: "Follow friends and critics, and see what they watched last night.",
    title: "Reviewers to follow",
  },
} as const;

export type ChapterKey = keyof typeof CHAPTERS;

export const WALL_COLUMNS = 4;
export const WALL_LIMIT = WALL_COLUMNS * 3;

export const FAN_LIMIT = 5;

export const ROW_ITEM_CLASS =
  "w-[calc((100%-1.5rem)/3)] md:w-[calc((100%-2.25rem)/4)] lg:w-[calc((100%-3rem)/5)]";

export const POPULAR_LIMIT = 12;

export const FEATURE_LIMIT = 4;

export const MEMBER_LIMIT = 6;

export const CANON_LIMIT = 6;

export const LIST_LIMIT = 3;

const REEL_MASK_IMAGE = [
  `linear-gradient(to bottom, ${MASK_KEEP} 0%, ${MASK_KEEP} 58%, ${shade(0.55)} 80%, transparent 100%)`,
  `linear-gradient(to right, ${shade(0.5)} 0%, ${MASK_KEEP} 46%, ${MASK_KEEP} 94%, ${shade(0.7)} 100%)`,
].join(", ");

export const REEL_MASK = {
  maskComposite: "intersect",
  maskImage: REEL_MASK_IMAGE,
  maskRepeat: "no-repeat",
  WebkitMaskComposite: "source-in",
  WebkitMaskImage: REEL_MASK_IMAGE,
  WebkitMaskRepeat: "no-repeat",
} as const;

export const REEL_BLEED =
  "pointer-events-none absolute top-0 left-1/2 w-screen -translate-x-1/2";

export const REEL_MARK_BOX =
  "flex min-h-40 flex-col items-start justify-end sm:min-h-56 lg:min-h-64";

export const REEL_CLASS = `${HOME.reel} pt-28`;

export const POSTER_SIZES =
  "(min-width: 1024px) 18vw, (min-width: 768px) 22vw, 30vw";

export const WIDE_ITEM_CLASS =
  "w-[calc((100%-0.75rem)/1.25)] md:w-[calc((100%-0.75rem)/2)] lg:w-[calc((100%-1.5rem)/3)]";

export const WIDE_SIZES =
  "(min-width: 1024px) 30vw, (min-width: 768px) 46vw, 80vw";

export const TEXT_LINK_CLASS = "link-draw";

export const CAPTION_CLASS =
  "flex min-h-5 min-w-0 items-center gap-1.5 text-footnote font-medium text-content-tertiary tabular-nums";

export const ambientImage = (backdropPath: string | null) =>
  tmdbImageUrl("backdrop", backdropPath, "w300");

export type ChapterId =
  "for-you" | "tv" | "trailers" | "watch" | "canon" | "reviews" | "community";

export type ForYouTab =
  "friends" | "now" | "waiting" | "shared" | "matches" | "picks";

export type TvTab = "fresh" | "returning";

export const FOR_YOU_MIN = 4;
export const TV_MIN = 3;
export const TRAILER_MIN = 2;
/** The two series-only shelves of the watch chapter need this many titles. */
export const EXTRA_MIN = 4;

/** The sources that have enough titles to fill a row, in tab order. */
export function forYouTabs(feed: HomeFeed): ForYouTab[] {
  const { circle } = feed;
  const tabs: ForYouTab[] = [];
  if (circle && circle.activity.length >= FOR_YOU_MIN) tabs.push("friends");
  else if (feed.live.length >= FOR_YOU_MIN) tabs.push("now");
  if (circle) {
    if (circle.waiting.length >= FOR_YOU_MIN) tabs.push("waiting");
    if (circle.shared.length >= FOR_YOU_MIN) tabs.push("shared");
    if (circle.matches.length >= FOR_YOU_MIN) tabs.push("matches");
    if ((circle.picks?.titles.length ?? 0) >= FOR_YOU_MIN) tabs.push("picks");
  }
  return tabs;
}

export function tvTabs(feed: HomeFeed): TvTab[] {
  if (feed.mode !== "series") return [];
  const tabs: TvTab[] = [];
  if (feed.fresh.length >= TV_MIN) tabs.push("fresh");
  if (feed.returning.length >= TV_MIN) tabs.push("returning");
  return tabs;
}

/** Which chapters exist, in order. The view numbers them by position. */
export function chapterOrder(feed: HomeFeed): ChapterId[] {
  const order: ChapterId[] = [];
  if (forYouTabs(feed).length > 0) order.push("for-you");
  if (tvTabs(feed).length > 0) order.push("tv");
  if (feed.trailers.length >= TRAILER_MIN) order.push("trailers");
  const shelves: HomeTitle[][] = [
    feed.popular,
    feed.rising,
    feed.soon,
    feed.theatres,
  ];
  if (feed.mode === "series") {
    if (feed.trending.length >= EXTRA_MIN) shelves.push(feed.trending);
    if (feed.top.length >= EXTRA_MIN) shelves.push(feed.top);
  }
  if (shelves.some((shelf) => shelf.length > 0)) order.push("watch");
  if (feed.rated.length > 0) order.push("canon");
  if (feed.reviews.length > 0) order.push("reviews");
  if (feed.lists.length > 0 || feed.members.length > 0) order.push("community");
  return order;
}
