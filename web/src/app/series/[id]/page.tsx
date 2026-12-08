import type { JSX } from "react";
import { notFound } from "next/navigation";
import { SeriesPageContent } from "@/screen/series/view";
import { parseSeriesId } from "@/screen/series/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getSeriesDetails } from "@/server/tmdb/client";
import { entityMetadata, SITE } from "@/lib/site";

interface SeriesPageProps {
  params: Promise<{ id: string }>;
}

export const generateMetadata = entityMetadata({
  label: "Series",
  parse: parseSeriesId,
  read: (id) => getSeriesDetails(id),
  share: (series) => ({
    description: series.overview ?? `${series.title} on ${SITE.name}`,
    image: tmdbImageUrl("poster", series.posterPath, "w500"),
    title: series.firstAirYear
      ? `${series.title} (${series.firstAirYear})`
      : series.title,
    type: "video.tv_show",
  }),
});

export default async function SeriesPage({
  params,
}: SeriesPageProps): Promise<JSX.Element> {
  const id = parseSeriesId((await params).id);
  if (id === null) notFound();
  return <SeriesPageContent id={id} />;
}
