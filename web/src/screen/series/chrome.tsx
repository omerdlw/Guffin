"use client";

import { useMemo, useState } from "react";
import {
  type AmbientPalette,
  useAmbientTheme,
} from "@omerdlw/base-framework/ambient";
import {
  useDockActionClass,
  useDockActions,
  useDockTheme,
} from "@omerdlw/base-framework/dock";
import { usePage } from "@omerdlw/base-framework/kernel";
import {
  ActionIcon,
  ActionLabel,
  Button,
  DockAction,
  useSurfacePreload,
} from "@/design";
import { watchProvidersSurface } from "@/screen/surfaces";
import {
  useArrival,
  useDeparture,
  useNavigationPayload,
} from "@omerdlw/base-framework/navigation";
import { detailSwatch } from "@/screen/detail/model";
import { tmdbImageUrl } from "@/lib/tmdb";
import { SeriesDockIcon } from "./dock-icon";
import type { Aired } from "./progress";
import { SERIES_FALLBACK_ICON, type SeriesArtworkKey } from "./model";
import {
  useBackdropContextMenu,
  useBackdropPath,
  usePinnedBackdrop,
} from "@/screen/detail/artwork";

export function SeriesPageChrome({
  aired,
  artwork,
  description,
  hasProviders = false,
  name,
  palette = null,
  poster,
  series,
  title,
}: {
  aired?: readonly Aired[];
  artwork: SeriesArtworkKey;
  description: string;
  hasProviders?: boolean;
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
  const { openSurface } = useDockActions();
  const actionClass = useDockActionClass();
  const { slots } = useDockTheme();
  useSurfacePreload(watchProvidersSurface);
  const action = useMemo(
    () =>
      hasProviders ? (
        <DockAction>
          <Button
            className={actionClass({ className: "w-full" })}
            onClick={() =>
              void watchProvidersSurface.open(openSurface, {
                data: {
                  kind: "series",
                  movieId: series.id,
                  title: series.title,
                },
              })
            }
            type="button"
          >
            <ActionIcon icon="solar:tv-bold" />
            <ActionLabel className={slots.actionLabel}>
              Where to watch?
            </ActionLabel>
          </Button>
        </DockAction>
      ) : undefined,
    [actionClass, hasProviders, openSurface, series.id, series.title, slots],
  );
  const departure = useDeparture()?.href;
  const arrival = useArrival();

  const posterUrl = tmdbImageUrl("poster", poster ?? series.posterPath, "w500");
  const icon = useMemo(
    () =>
      posterUrl ? (
        <SeriesDockIcon aired={aired} poster={posterUrl} seriesId={series.id} />
      ) : (
        SERIES_FALLBACK_ICON
      ),
    [aired, posterUrl, series.id],
  );

  usePage({
    title: title ?? series.title,
    dock: {
      action,
      description: description || undefined,
      icon,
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
