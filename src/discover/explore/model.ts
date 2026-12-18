import { GENRE_NAMES } from "@/lib/tmdb";
import { readParam, type SearchParams } from "@/lib/http";
import type { CompanyFilm, CompanyPage } from "@/screen/company/model";

export const EXPLORE_HREF = "/discover";

export const EXPLORE_ICON = "solar:widget-bold";

export const EXPLORE_TITLE = "Discover";

export const EXPLORE_KINDS = [
  { key: "films", label: "Films" },
  { key: "series", label: "Series" },
] as const;

export type ExploreKind = (typeof EXPLORE_KINDS)[number]["key"];

export const EXPLORE_SORTS = [
  { key: "popular", label: "Popular" },
  { key: "rated", label: "Top rated" },
  { key: "newest", label: "Newest" },
] as const;

export type ExploreSort = (typeof EXPLORE_SORTS)[number]["key"];

export const EXPLORE_RATINGS = [6, 7, 8] as const;

export const EXPLORE_FIRST_DECADE = 1920;

/** Series genres differ from film genres on TMDB. */
const SERIES_GENRE_NAMES: Record<number, string> = {
  16: "Animation",
  18: "Drama",
  35: "Comedy",
  37: "Western",
  80: "Crime",
  99: "Documentary",
  9648: "Mystery",
  10751: "Family",
  10759: "Action & Adventure",
  10762: "Kids",
  10764: "Reality",
  10765: "Sci-Fi & Fantasy",
  10768: "War & Politics",
};

const byName = (names: Record<number, string>) =>
  Object.entries(names)
    .map(([id, name]) => ({ id: Number(id), name }))
    .sort((a, b) => a.name.localeCompare(b.name));

export const EXPLORE_GENRES: Record<
  ExploreKind,
  readonly { id: number; name: string }[]
> = {
  films: byName(GENRE_NAMES),
  series: byName(SERIES_GENRE_NAMES),
};

/** Common watch regions, shown first; any two-letter code works. */
export const EXPLORE_REGIONS = [
  "AU",
  "BR",
  "CA",
  "DE",
  "ES",
  "FR",
  "GB",
  "IN",
  "IT",
  "JP",
  "KR",
  "MX",
  "NL",
  "SE",
  "TR",
  "US",
] as const;

export interface ExploreFilters {
  decade: number | null;
  genre: number | null;
  kind: ExploreKind;
  provider: number | null;
  rating: number | null;
  region: string | null;
  sort: ExploreSort;
}

export const DEFAULT_EXPLORE_FILTERS: ExploreFilters = {
  decade: null,
  genre: null,
  kind: "films",
  provider: null,
  rating: null,
  region: null,
  sort: "popular",
};

export type ExploreTitle = CompanyFilm;

export type ExplorePage = CompanyPage;

export interface WatchPlatform {
  id: number;
  logoPath: string | null;
  name: string;
}

export function decadesUntil(year: number): number[] {
  const decades: number[] = [];
  for (
    let decade = Math.floor(year / 10) * 10;
    decade >= EXPLORE_FIRST_DECADE;
    decade -= 10
  ) {
    decades.push(decade);
  }
  return decades;
}

const ID = /^[1-9]\d{0,9}$/;

function readId(query: SearchParams, key: string): number | null {
  const value = readParam(query, key);
  return ID.test(value) ? Number(value) : null;
}

function readKey<K extends string>(
  query: SearchParams,
  key: string,
  options: readonly { key: K }[],
  fallback: K,
): K {
  const value = readParam(query, key);
  return options.find((option) => option.key === value)?.key ?? fallback;
}

/** Reads the filters a /discover address carries, dropping any that don't fit. */
export function readExploreFilters(query: SearchParams): ExploreFilters {
  const kind = readKey(query, "kind", EXPLORE_KINDS, "films");
  const genre = readId(query, "genre");
  const decade = readId(query, "decade");
  const rating = readId(query, "rating");
  const region = readParam(query, "region").toUpperCase();
  const validRegion = /^[A-Z]{2}$/.test(region) ? region : null;
  const provider = validRegion ? readId(query, "provider") : null;
  return {
    decade:
      decade !== null &&
      decade % 10 === 0 &&
      decade >= EXPLORE_FIRST_DECADE &&
      decade <= new Date().getUTCFullYear()
        ? decade
        : null,
    genre: EXPLORE_GENRES[kind].some((entry) => entry.id === genre)
      ? genre
      : null,
    kind,
    provider,
    rating: EXPLORE_RATINGS.some((value) => value === rating) ? rating : null,
    region: validRegion,
    sort: readKey(query, "sort", EXPLORE_SORTS, "popular"),
  };
}

/** The address for a set of filters, leaving out what is at its default. */
export function exploreHref(filters: ExploreFilters): string {
  const params = new URLSearchParams();
  if (filters.kind !== "films") params.set("kind", filters.kind);
  if (filters.genre !== null) params.set("genre", String(filters.genre));
  if (filters.decade !== null) params.set("decade", String(filters.decade));
  if (filters.rating !== null) params.set("rating", String(filters.rating));
  if (filters.region !== null) params.set("region", filters.region);
  if (filters.provider !== null && filters.region !== null) {
    params.set("provider", String(filters.provider));
  }
  if (filters.sort !== "popular") params.set("sort", filters.sort);
  const query = params.toString();
  return query ? `${EXPLORE_HREF}?${query}` : EXPLORE_HREF;
}
