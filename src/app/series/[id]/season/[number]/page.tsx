import type { JSX } from "react";
import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SeasonPageContent } from "@/screen/series/season";
import { parseSeasonNumber, parseSeriesId } from "@/screen/series/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { getSeasonDetails, getSeriesDetails } from "@/server/tmdb/client";
import { SITE, shareMetadata } from "@/lib/site";

interface SeasonPageProps {
  params: Promise<{ id: string; number: string }>;
}

export async function generateMetadata({
  params,
}: SeasonPageProps): Promise<Metadata> {
  const raw = await params;
  const id = parseSeriesId(raw.id);
  const number = parseSeasonNumber(raw.number);
  if (id === null || number === null) return { title: `Season · ${SITE.name}` };

  const [series, season] = await Promise.all([
    getSeriesDetails(id),
    getSeasonDetails(id, number),
  ]);
  if (!series.success || !season.success) {
    return { title: `Season · ${SITE.name}` };
  }
  return shareMetadata({
    description:
      season.data.overview ??
      series.data.overview ??
      `${series.data.title} on ${SITE.name}`,
    image: tmdbImageUrl(
      "poster",
      season.data.posterPath ?? series.data.posterPath,
      "w500",
    ),
    title: `${series.data.title} · ${season.data.name}`,
    type: "video.tv_show",
  });
}

export default async function SeasonPage({
  params,
}: SeasonPageProps): Promise<JSX.Element> {
  const raw = await params;
  const id = parseSeriesId(raw.id);
  const number = parseSeasonNumber(raw.number);
  if (id === null || number === null) notFound();
  return <SeasonPageContent id={id} number={number} />;
}
