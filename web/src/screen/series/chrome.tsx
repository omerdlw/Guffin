"use client";

import { useState } from "react";
import {
  type AmbientPalette,
  useAmbientTheme,
} from "@omerdlw/base-framework/ambient";
import { usePage } from "@omerdlw/base-framework/kernel";
import {
  useArrival,
  useDeparture,
  useNavigationPayload,
} from "@omerdlw/base-framework/navigation";
import { detailSwatch } from "@/screen/detail/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { SERIES_FALLBACK_ICON, type SeriesArtworkKey } from "./model";
import {
  useBackdropContextMenu,
  useBackdropPath,
  usePinnedBackdrop,
} from "@/screen/detail/artwork";

export function SeriesPageChrome({
  artwork,
  description,
  name,
  palette = null,
  poster,
  series,
  title,
}: {
  artwork: SeriesArtworkKey;
  description: string;
  name?: string;
  palette?: AmbientPalette | null;
  poster?: string | null;
  title?: string;
  series: {
    backdropPath: string | null;
    id: number;
    posterPath: string | null;
    title: string;
  };
}): null {
  const backdropPath = useBackdropPath(
    artwork.kind,
    artwork.id,
    series.backdropPath,
  );
  const posterPath = series.posterPath;
  const defaultBackdrop = usePinnedBackdrop(
    artwork.kind,
    artwork.id,
    series.backdropPath,
  );
  useBackdropContextMenu({
    fallback: defaultBackdrop,
    id: artwork.id,
    kind: artwork.kind,
  });
  const swatch = detailSwatch(backdropPath, posterPath);
  const departure = useDeparture()?.href;
  const arrival = useArrival();

  usePage({
    title: title ?? series.title,
    dock: {
      description: description || undefined,
      icon:
        tmdbImageUrl("poster", poster ?? series.posterPath, "w500") ??
        SERIES_FALLBACK_ICON,
      name: name ?? `series-${series.id}`,
      targetPath: departure,
    },
  });
  const [inherited] = useState(() => arrival?.payload.palette ?? undefined);
  const { palette: lit } = useAmbientTheme({
    image: swatch,
    initialPalette: palette?.source === swatch ? palette : inherited,
  });
  useNavigationPayload("palette", lit);

  return null;
}
