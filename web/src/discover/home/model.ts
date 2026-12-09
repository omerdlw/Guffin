import { HOME, MASK_KEEP, shade } from "@/design/tokens";
import { tmdbImageUrl } from "@/lib/tmdb";
import type { ListKind } from "@/social/lists/model";

export interface HomeFilm {
  backdropPath: string | null;
  id: number;
  posterPath: string | null;
  title: string;
  year: number | null;
}

export interface Member {
  avatarUrl: string | null;
  displayName: string;
  username: string;
}

export interface Feature extends HomeFilm {
  backdropPath: string;
  genres: string[];
  logline: string | null;
  logo: { aspect: number; mono: boolean; path: string } | null;
  runtime: number | null;
  social: { faces: Member[]; rating: number | null; watchers: number } | null;
  trending: number | null;
}

export interface PopularFilm extends HomeFilm {
  faces: Member[];
  members: number;
  rating: number | null;
  watchers: number;
}

interface RisingFilm extends HomeFilm {
  lift: number;
  week: number;
}

export interface RatedFilm extends HomeFilm {
  rating: number;
  ratings: number;
}

export interface ShowingFilm extends HomeFilm {
  releaseDate: string | null;
  waiting: number;
}

export interface HomeReview {
  author: Member;
  content: string;
  createdAt: string;
  film: HomeFilm;
  id: string;
  likes: number;
  rating: number | null;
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

export interface FriendLog {
  author: Member;
  film: HomeFilm;
  id: string;
  liked: boolean;
  rating: number | null;
  reviewed: boolean;
  rewatch: boolean;
  watchedAt: string;
}

export interface RecentLog {
  author: Member;
  film: HomeFilm;
  id: string;
  rewatch: boolean;
  watchedAt: string;
}

interface SharedFilm extends HomeFilm {
  faces: Member[];
  friends: number;
}

export interface Picks {
  because: string;
  films: HomeFilm[];
}

interface Pulse {
  films: number;
  lists: number;
  logs: number;
  members: number;
  reviews: number;
}

export interface Circle {
  following: number;
  friends: FriendLog[];
  name: string;
  username: string | null;
  picks: Picks | null;
  shared: SharedFilm[];
}

export interface HomeFeed {
  circle: Circle | null;
  features: Feature[];
  lists: HomeList[];
  logged: RecentLog[];
  members: HomeMember[];
  popular: PopularFilm[];
  pulse: Pulse;
  rated: RatedFilm[];
  reviews: HomeReview[];
  rising: RisingFilm[];
  soon: ShowingFilm[];
  theatres: ShowingFilm[];
}

export const CHAPTERS = {
  log: {
    text: "Keep a diary of every film you watch, with the day you saw it.",
    title: "Just logged",
  },
  watch: {
    text: "Save the films you mean to see, so choosing tonight takes a minute.",
    title: "What to watch next",
  },
  rate: {
    text: "Half-star ratings that add up, film by film, to a portrait of your taste.",
    title: "The members’ canon",
  },
  review: {
    text: "Write a line or an essay, then read what everyone else made of it.",
    title: "Popular reviews",
  },
  lists: {
    text: "Rank your favourites or gather a season. Lists are made to be shared.",
    title: "Popular lists",
  },
  follow: {
    text: "Follow friends and critics, and see what they watched last night.",
    title: "Reviewers to follow",
  },
} as const;

export type ChapterKey = keyof typeof CHAPTERS;

export const DIARY_LIMIT = 8;

export const WALL_COLUMNS = 4;
export const WALL_LIMIT = WALL_COLUMNS * 3;

export const FAN_LIMIT = 5;

export const ROW_ITEM_CLASS =
  "w-[calc((100%-1.5rem)/3)] md:w-[calc((100%-2.25rem)/4)] lg:w-[calc((100%-3rem)/5)]";

export const POPULAR_LIMIT = 12;

export const FEATURE_LIMIT = 4;

export const MEMBER_LIMIT = 6;

export const CANON_LIMIT = 6;

export const LIST_LIMIT = 6;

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

export const TEXT_LINK_CLASS =
  "underline underline-offset-2 decoration-transparent hover:decoration-current";

export const CAPTION_CLASS =
  "flex min-h-5 min-w-0 items-center gap-1.5 type-meta font-medium text-role-meta tabular-nums";

export const ambientImage = (backdropPath: string | null) =>
  tmdbImageUrl("backdrop", backdropPath, "w300");
