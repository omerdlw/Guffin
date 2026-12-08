import { recipe } from "@/design";
import { WELL, WELL_HOVER } from "@/design/tokens";
import type { TitleFilters } from "@/social/account/model";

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
  title: string;
}

export interface PopularList {
  description: string;
  id: string;
  itemsCount: number;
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
  list?: {
    description: string;
    id: string;
    isPrivate: boolean;
    isRanked: boolean;
    itemsCount?: number;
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
      false: `${WELL} ${WELL_HOVER} text-ink-body hover:text-ink`,
      true: "bg-chosen text-ink ring-1 ring-chosen-edge-hover ring-inset hover:bg-chosen-hover",
    },
  },
  defaultVariants: { chosen: false },
});

export const listMarkVariants = recipe({
  base: "center size-7 shrink-0 rounded-full",
  variants: {
    chosen: {
      false:
        "text-ink-muted ring-1 ring-edge-hover ring-inset group-hover:text-ink",
      true: "bg-grade text-on-accent shadow-(--lift)",
    },
  },
  defaultVariants: { chosen: false },
});

export const LIST_PICKER = {
  fan: "relative grid h-14 w-18 shrink-0 place-items-center",
  leaf: "col-start-1 row-start-1 aspect-poster h-12 overflow-hidden rounded-thumb shadow-(--lift) ring-1 ring-edge ring-inset rotate-[calc(var(--fan)*7deg)] [translate:calc(var(--fan)*42%)_0]",
  summary: "px-1.5 pb-0.5 type-meta text-role-meta",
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
  likesCount: number;
  owner: { avatarUrl: string | null; displayName: string; username: string };
  reviewsCount: number | null;
  slug: string;
  title: string;
}
