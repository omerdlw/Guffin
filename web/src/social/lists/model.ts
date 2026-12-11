import { recipe } from "@/design";
import { WELL, WELL_HOVER } from "@/design/tokens";
import type { TitleFilters } from "@/social/account/model";
import { pluralize } from "@/lib/format";
import { movieHref, seriesHref } from "@/lib/site";

/**
 * A list holds films or series, never both: TMDB ids repeat across the two, so
 * the kind is fixed when the list is made.
 */
export type ListKind = "movie" | "series";

export const LIST_KINDS: Record<
  ListKind,
  {
    all: string;
    emptyHint: string;
    fallbackIcon: string;
    href: (id: number) => string;
    label: string;
    noun: string;
    nouns: string;
    tagline: string;
  }
> = {
  movie: {
    all: "All films",
    emptyHint: "Add films from any film page with “Add to list”",
    fallbackIcon: "solar:clapperboard-play-bold",
    href: movieHref,
    label: "Films",
    noun: "film",
    nouns: "films",
    tagline: "Gather films under one title",
  },
  series: {
    all: "All series",
    emptyHint: "Add series from any series page with “Add to list”",
    fallbackIcon: "solar:tv-bold",
    href: seriesHref,
    label: "Series",
    noun: "series",
    nouns: "series",
    tagline: "Gather series under one title",
  },
};

export function countTitles(count: number, kind: ListKind): string {
  const { noun, nouns } = LIST_KINDS[kind];
  return pluralize(count, noun, nouns);
}

export function readListKind(value: unknown): ListKind {
  return value === "series" ? "series" : "movie";
}

export interface MovieListSummary {
  description?: string | null;
  id: string;
  isPrivate: boolean;
  itemsCount: number;
  posterPath: string | null;
  previewPosters?: (string | null)[];
  title: string;
}

export interface ListDraft {
  description: string;
  isPrivate: boolean;
  isRanked: boolean;
  kind: ListKind;
  title: string;
}

export interface PopularList {
  description: string;
  id: string;
  itemsCount: number;
  kind: ListKind;
  likesCount: number;
  owner: { avatarUrl: string | null; displayName: string; username: string };
  previews: (string | null)[];
  reviewsCount: number;
  slug: string;
  title: string;
}

export interface ListOrderItem {
  posterPath: string | null;
  title: string;
  tmdbId: number;
  year: string | null;
}

export interface ListFormData {
  /** The kind a new list starts as; an existing list keeps its own. */
  kind?: ListKind;
  list?: {
    description: string;
    id: string;
    isPrivate: boolean;
    isRanked: boolean;
    itemsCount?: number;
    kind: ListKind;
    slug: string;
    title: string;
  };
  username: string;
}

export const LIST_TITLE_MAX = 120;

export const LIST_DESCRIPTION_MAX = 2000;

export function previewPosters(list: MovieListSummary): string[] {
  const posters = list.previewPosters?.length
    ? list.previewPosters
    : list.posterPath
      ? [list.posterPath]
      : [];
  return posters.filter((poster): poster is string => Boolean(poster));
}

export const listRowVariants = recipe({
  base: "liquid-touch group relative isolate flex h-auto w-full cursor-pointer items-center gap-3 rounded-card p-2 pr-3 text-left select-none outline-none disabled:cursor-wait",
  variants: {
    chosen: {
      false: `${WELL} ${WELL_HOVER} text-content-secondary hover:text-content`,
      true: "bg-accent-fill text-content ring-1 ring-accent-border ring-inset hover:bg-accent-fill-hover",
    },
  },
  defaultVariants: { chosen: false },
});

export const listMarkVariants = recipe({
  base: "center size-7 shrink-0 rounded-full",
  variants: {
    chosen: {
      false:
        "text-content-tertiary ring-1 ring-border-strong ring-inset group-hover:text-content",
      true: "bg-accent text-content-inverse shadow-(--lift)",
    },
  },
  defaultVariants: { chosen: false },
});

export const LIST_PICKER = {
  fan: "relative grid h-14 w-18 shrink-0 place-items-center",
  leaf: "col-start-1 row-start-1 aspect-poster h-12 overflow-hidden rounded-thumb shadow-(--lift) ring-1 ring-border ring-inset rotate-[calc(var(--fan)*7deg)] [translate:calc(var(--fan)*42%)_0]",
  summary: "px-1.5 pb-0.5 text-footnote text-content-tertiary",
} as const;

export const LISTS_PAGE_SIZE = 24;

export const LIST_ITEMS_PAGE_SIZE = 36;

export const LIST_PREVIEW_SHOWN = 6;

export const LIST_COMMENTS_SHOWN = 50;

export const LIST_SORTS = {
  updated: "Recently updated",
  newest: "Newest",
  likes: "Most liked",
  items: "Most titles",
  title: "A–Z",
} as const;

export const ENTRY_SORTS = {
  position: "List order",
  added: "Recently added",
  title: "A–Z",
  release_desc: "Newest release",
  release_asc: "Oldest release",
} as const;

export type ListSort = keyof typeof LIST_SORTS;

export type EntrySort = keyof typeof ENTRY_SORTS;

export interface EntryFilters extends TitleFilters {
  sort: EntrySort;
}

export interface AccountList {
  description: string;
  id: string;
  isPrivate: boolean;
  isRanked: boolean;
  kind: ListKind;
  itemsCount: number;
  likesCount: number;
  previews: (string | null)[];
  reviewsCount: number;
  slug: string;
  title: string;
  updatedAt: string;
}

export interface ListsPage {
  items: AccountList[];
  next: number | null;
}

export interface ListDetail extends Omit<AccountList, "previews"> {
  liked: boolean;
  posterPath: string | null;
}

export interface ListEntry {
  place: number;
  posterPath: string | null;
  title: string;
  tmdbId: number;
  year: string | null;
}

export interface ListEntriesPage {
  items: ListEntry[];
  next: number | null;
}

export interface ListComment {
  author: {
    avatarUrl: string | null;
    displayName: string;
    id: string;
    username: string;
  };
  content: string;
  createdAt: string;
  id: string;
  liked: boolean;
  likesCount: number;
}

export const DEFAULT_ENTRY_FILTERS: EntryFilters = {
  decade: null,
  genre: null,
  query: "",
  sort: "position",
};

export interface ListPreviewData {
  description: string;
  id: string;
  itemsCount: number;
  kind: ListKind;
  likesCount: number;
  owner: { avatarUrl: string | null; displayName: string; username: string };
  reviewsCount: number | null;
  slug: string;
  title: string;
}
