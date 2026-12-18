import type { MetadataRoute } from "next";
import { report } from "@omerdlw/base-framework/utils";
import { getSitemapSources, type SitemapSources } from "@/server/sitemap";
import {
  accountHref,
  listHref,
  movieHref,
  seriesHref,
  SITE,
  TOP_100_HREF,
} from "@/lib/site";

type Entry = MetadataRoute.Sitemap[number];

/** Rebuilt at most every six hours; crawlers don't need it fresher. */
export const revalidate = 21600;

const PAGES: readonly [
  path: string,
  changeFrequency: Entry["changeFrequency"],
  priority: number,
][] = [
  ["", "daily", 1],
  [TOP_100_HREF, "weekly", 0.8],
  ["/discover", "daily", 0.7],
  ["/account", "weekly", 0.6],
  ["/privacy", "yearly", 0.3],
  ["/terms", "yearly", 0.3],
];

const EMPTY: SitemapSources = {
  lists: [],
  movies: [],
  profiles: [],
  series: [],
};

function entry(
  path: string,
  updatedAt: string | null,
  changeFrequency: Entry["changeFrequency"],
  priority: number,
): Entry {
  return {
    changeFrequency,
    ...(updatedAt && { lastModified: new Date(updatedAt) }),
    priority,
    url: `${SITE.url}${path}`,
  };
}

async function readSources(): Promise<SitemapSources> {
  try {
    return await getSitemapSources();
  } catch (error) {
    report("Sitemap", error, "warn");
    return EMPTY;
  }
}

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const now = new Date();
  const sources = await readSources();
  return [
    ...PAGES.map(([path, changeFrequency, priority]) => ({
      changeFrequency,
      lastModified: now,
      priority,
      url: `${SITE.url}${path}`,
    })),
    ...sources.movies.map((row) =>
      entry(movieHref(row.id), row.updatedAt, "weekly", 0.7),
    ),
    ...sources.series.map((row) =>
      entry(seriesHref(row.id), row.updatedAt, "weekly", 0.7),
    ),
    ...sources.profiles.map((row) =>
      entry(accountHref(row.username), row.updatedAt, "weekly", 0.5),
    ),
    ...sources.lists.map((row) =>
      entry(listHref(row.username, row.slug), row.updatedAt, "weekly", 0.4),
    ),
  ];
}
