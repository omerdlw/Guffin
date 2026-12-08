"use client";

import { Backdrop } from "@/design";
import { DetailIntermission } from "@/screen/detail/stage";
import { readableUrl } from "@/screen/detail/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import type { SeriesArtworkKey } from "./model";
import { useBackdropPath } from "@/screen/detail/artwork";

const PORTRAIT_IMAGE_SIZE = "original";

interface SeriesArtwork {
  id: number;
  backdropPath: string | null;
  posterPath: string | null;
  title: string;
}

export function SeriesBackdropHero({
  artwork,
  series,
  tall = true,
}: {
  artwork: SeriesArtworkKey;
  series: SeriesArtwork;
  tall?: boolean;
}) {
  const path = useBackdropPath(artwork.kind, artwork.id, series.backdropPath);
  const posterPath = series.posterPath;
  const src = tmdbImageUrl("backdrop", path, "original");
  if (!src) return null;
  return (
    <Backdrop
      portrait={tmdbImageUrl("poster", posterPath, PORTRAIT_IMAGE_SIZE)}
      size={tall ? "tall" : "short"}
      src={src}
    />
  );
}

export function SeriesProjection({
  artwork,
  series,
}: {
  artwork: SeriesArtworkKey;
  series: SeriesArtwork;
}) {
  const path = useBackdropPath(artwork.kind, artwork.id, series.backdropPath);
  return (
    <DetailIntermission
      image={readableUrl(tmdbImageUrl("backdrop", path, "original"))}
      title={series.title}
    />
  );
}
