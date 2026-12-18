import type { JSX } from "react";
import type { Metadata } from "next";
import { EXPLORE_TITLE, readExploreFilters } from "@/discover/explore/model";
import { readFirstExplorePage } from "@/discover/explore/queries";
import { ExploreView } from "@/discover/explore/view";
import type { SearchParams } from "@/lib/http";
import { shareMetadata } from "@/lib/site";

interface DiscoverPageProps {
  searchParams: Promise<SearchParams>;
}

export function generateMetadata(): Metadata {
  return shareMetadata({
    description:
      "Find films and series by genre, decade, rating and where to watch.",
    image: null,
    title: EXPLORE_TITLE,
  });
}

export default async function DiscoverPage({
  searchParams,
}: DiscoverPageProps): Promise<JSX.Element> {
  const filters = readExploreFilters(await searchParams);
  const page = await readFirstExplorePage(filters);
  return <ExploreView filters={filters} page={page} />;
}
