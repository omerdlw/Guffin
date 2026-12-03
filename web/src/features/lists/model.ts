import { recipe } from "@/ui";
import { WELL, WELL_HOVER } from "@/ui/tokens";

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
  summary: "px-1.5 pb-0.5 type-meta text-ink-muted",
} as const;
