import { isKeyOf, readParam, type SearchParams } from "@/lib/http";
import { SORT_PARAM } from "@/social/account/model";

export const QUERY_PARAM = "q";

const GENRE_PARAM = "genre";

const DECADE_PARAM = "decade";

const ANY = "any";

export const QUERY_MAX = 100;

export interface ToolbarField {
  fallback: string;
  key: string;
  label: string;
  options: { label: string; value: string }[];
  value: string;
}

export interface TitleFilters {
  decade: number | null;
  genre: number | null;
  query: string;
}

export interface TitleFacets {
  decades: number[];
  genres: { id: number; label: string }[];
}

export function readQuery(query: SearchParams): string {
  return readParam(query, QUERY_PARAM).slice(0, QUERY_MAX);
}

export function readSort<S extends string>(
  query: SearchParams,
  sorts: Record<S, string>,
  fallback: S,
): S {
  const value = readParam(query, SORT_PARAM);
  return isKeyOf(sorts, value) ? (value as S) : fallback;
}

function readNumber(query: SearchParams, key: string): number | null {
  const value = Number(readParam(query, key));
  return Number.isInteger(value) && value > 0 ? value : null;
}

export function readTitleFilters(query: SearchParams): TitleFilters {
  const decade = readNumber(query, DECADE_PARAM);
  return {
    decade: decade !== null && decade % 10 === 0 ? decade : null,
    genre: readNumber(query, GENRE_PARAM),
    query: readQuery(query),
  };
}

export const isNarrowed = (filters: TitleFilters): boolean =>
  filters.query !== "" || filters.genre !== null || filters.decade !== null;

export function titleFields<S extends string>({
  facets,
  fallback,
  filters,
  sort,
  sorts,
}: {
  facets: TitleFacets;
  fallback: S;
  filters: TitleFilters;
  sort: S;
  sorts: Record<S, string>;
}): ToolbarField[] {
  return [
    {
      fallback: ANY,
      key: GENRE_PARAM,
      label: "Genre",
      options: [
        { label: "Any genre", value: ANY },
        ...facets.genres.map((genre) => ({
          label: genre.label,
          value: String(genre.id),
        })),
      ],
      value: filters.genre === null ? ANY : String(filters.genre),
    },
    {
      fallback: ANY,
      key: DECADE_PARAM,
      label: "Decade",
      options: [
        { label: "Any decade", value: ANY },
        ...facets.decades.map((decade) => ({
          label: `${decade}s`,
          value: String(decade),
        })),
      ],
      value: filters.decade === null ? ANY : String(filters.decade),
    },
    sortField(sorts, sort, fallback),
  ];
}

export function sortField<S extends string>(
  sorts: Record<S, string>,
  sort: S,
  fallback: S,
): ToolbarField {
  return {
    fallback,
    key: SORT_PARAM,
    label: "Order",
    options: (Object.keys(sorts) as S[]).map((value) => ({
      label: sorts[value],
      value,
    })),
    value: sort,
  };
}

export const LIBRARY_PAGE_SIZE = 36;

export type LibraryKind = "likes" | "watched" | "watchlist";

export const LIBRARY_SORTS = {
  added_desc: "Recently added",
  added_asc: "Added first",
  release_desc: "Newest release",
  release_asc: "Oldest release",
  title: "A–Z",
} as const;

export type LibrarySort = keyof typeof LIBRARY_SORTS;

export const WATCHED_SORTS = {
  ...LIBRARY_SORTS,
  added_desc: "Recently watched",
  added_asc: "Watched first",
} as const satisfies Record<LibrarySort, string>;

export interface LibraryFilters extends TitleFilters {
  sort: LibrarySort;
}

export interface LibraryItem {
  pinned: boolean;
  posterPath: string | null;
  title: string;
  tmdbId: number;
  year: string | null;
}

export interface LibraryPage {
  items: LibraryItem[];
  next: number | null;
}

export const LIBRARY_COPY: Record<LibraryKind, { empty: string; own: string }> =
  {
    likes: {
      empty: "No liked films yet",
      own: "Films you like show up here. Pin up to five as favorites.",
    },
    watched: {
      empty: "No watched films yet",
      own: "Films you mark as watched show up here",
    },
    watchlist: {
      empty: "The watchlist is empty",
      own: "Films you save for later show up here",
    },
  };

export type Media = "movies" | "series";

export function readMedia(query: SearchParams): Media {
  return readParam(query, "media") === "series" ? "series" : "movies";
}

export type SeriesSegment = "completed" | "watching";

export type SeriesShelfKind = "likes" | "watchlist";

export function readSeriesSegment(query: SearchParams): SeriesSegment {
  return readParam(query, "show") === "completed" ? "completed" : "watching";
}
