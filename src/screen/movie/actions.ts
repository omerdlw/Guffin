"use server";
import "server-only";
import { action, TMDB_ID } from "@/server/action";
import { getMovieDetails, getSeriesDetails } from "@/server/tmdb/client";
import { type ActionResult, fail, ok } from "@/lib/result";
import { uniqueBy } from "@/lib/array";
import type { ProviderEntry, RegionProviders } from "./model";

type WatchProvidersResult = ActionResult<{
  regions: Record<string, RegionProviders>;
}>;

type Provider = {
  displayPriority: number;
  logoPath: string | null;
  name: string;
  providerId: number;
};

const REGION_CODE_PATTERN = /^[A-Z]{2}$/;

const sanitizeProviderLink = (value: string | null | undefined) =>
  typeof value === "string" && value.startsWith("https://www.themoviedb.org/")
    ? value
    : null;

const providerEntries = (
  ...groups: readonly (readonly Provider[])[]
): ProviderEntry[] => {
  const sorted = groups
    .flat()
    .sort((a, b) => a.displayPriority - b.displayPriority);
  return uniqueBy(sorted, (p) => p.providerId).map((p) => ({
    id: p.providerId,
    logoPath: p.logoPath,
    name: p.name,
  }));
};

type RegionalSource = Record<
  string,
  {
    ads: readonly Provider[];
    buy: readonly Provider[];
    flatrate: readonly Provider[];
    free: readonly Provider[];
    link: string | null;
    rent: readonly Provider[];
  }
>;

function toRegions(source: RegionalSource): Record<string, RegionProviders> {
  const regions: Record<string, RegionProviders> = {};
  for (const [code, value] of Object.entries(source)) {
    if (!REGION_CODE_PATTERN.test(code)) continue;
    const region: RegionProviders = {
      buy: providerEntries(value.buy),
      free: providerEntries(value.free, value.ads),
      link: sanitizeProviderLink(value.link),
      rent: providerEntries(value.rent),
      stream: providerEntries(value.flatrate),
    };
    if (
      region.buy.length +
        region.free.length +
        region.rent.length +
        region.stream.length >
      0
    ) {
      regions[code] = region;
    }
  }

  return regions;
}

export const getWatchProvidersAction = action(
  {
    fallback: "Couldn't load where to watch. Please try again",
    input: [TMDB_ID],
    name: "WatchProviders read",
  },
  async ([tmdbId]): Promise<WatchProvidersResult> => {
    const result = await getMovieDetails(tmdbId);
    if (!result.success)
      return fail("Couldn't load this movie. Please try again");
    return ok({ regions: toRegions(result.data.watchProviders) });
  },
);

export const getSeriesWatchProvidersAction = action(
  {
    fallback: "Couldn't load where to watch. Please try again",
    input: [TMDB_ID],
    name: "SeriesWatchProviders read",
  },
  async ([tmdbId]): Promise<WatchProvidersResult> => {
    const result = await getSeriesDetails(tmdbId);
    if (!result.success)
      return fail("Couldn't load this series. Please try again");
    return ok({ regions: toRegions(result.data.watchProviders) });
  },
);
