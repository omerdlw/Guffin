"use client";

import { DetailIntermission } from "@/screen/detail/stage";
import { readableUrl } from "@/screen/detail/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import type { SeriesArtworkKey } from "./model";
import { useBackdropPath } from "@/screen/detail/artwork";
import { Backdrop } from "@/design/primitives/backdrop";

const PORTRAIT_IMAGE_SIZE = "original";

interface SeriesArtwork {
  id: number;
  backdropPath: string | null;
  title: string;
}

export function SeriesBackdropHero({
  artwork,
  portrait,
  series,
  tall = true,
}: {
  artwork: SeriesArtworkKey;
  portrait: string | null;
  series: SeriesArtwork;
  tall?: boolean;
}) {
  const path = useBackdropPath(artwork.kind, artwork.id, series.backdropPath);
  const src = tmdbImageUrl("backdrop", path, "original");
  if (!src) return null;
  return (
    <Backdrop
      portrait={tmdbImageUrl("poster", portrait, PORTRAIT_IMAGE_SIZE)}
      premiere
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
