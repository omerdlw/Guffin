"use client";

import { type JSX, type ReactNode, useMemo, useState } from "react";
import {
  type AmbientPalette,
  useAmbientTheme,
} from "@omerdlw/base-framework/ambient";
import { useDockActions } from "@omerdlw/base-framework/dock";
import { usePage } from "@omerdlw/base-framework/kernel";
import {
  useArrival,
  useDeparture,
  useNavigationPayload,
} from "@omerdlw/base-framework/navigation";
import { ActionIcon, Button, useSurfacePreload } from "@/design";
import { MOVIE_HERO } from "@/design/tokens";
import { MovieAction } from "@/social/diary/movie-action";
import { DetailStage } from "@/screen/detail/stage";
import { FeatureStageRoot } from "@/screen/detail/feature";
import {
  describeReviewStats,
  useReviewsPager,
} from "@/social/reviews/controls";
import { tmdbImageUrl } from "@/lib/tmdb";
import { COLLECTION_ICONS, type MovieArtwork } from "./model";
import { detailSwatch } from "@/screen/detail/model";
import { watchProvidersSurface } from "@/screen/surfaces";
import { useMovieView, useReel } from "./context";
import {
  useBackdropContextMenu,
  useBackdropPath,
  usePinnedBackdrop,
} from "@/screen/detail/artwork";
const MOVIE_FALLBACK_ICON = "solar:clapperboard-play-bold";

export function MovieStage({
  board,
  children,
}: {
  board?: boolean;
  children: ReactNode;
}) {
  const { reel } = useReel();
  const light = reel ? tmdbImageUrl("backdrop", reel, "w300") : undefined;

  return (
    <DetailStage
      board={board}
      light={light}
      root={board ? undefined : FeatureStageRoot}
    >
      {children}
    </DetailStage>
  );
}

export function MoviePageChrome({
  description,
  hasProviders,
  movie,
  palette = null,
  releaseDate = null,
  reviews = false,
}: {
  description: string;
  hasProviders: boolean;
  movie: MovieArtwork;
  palette?: AmbientPalette | null;
  releaseDate?: string | null;
  reviews?: boolean;
}): null {
  const posterPath = movie.posterPath;
  const backdropPath = useBackdropPath("movie", movie.id, movie.backdropPath);
  const poster = tmdbImageUrl("poster", posterPath, "w500");
  const swatch = detailSwatch(backdropPath, posterPath);

  const defaultBackdrop = usePinnedBackdrop(
    "movie",
    movie.id,
    movie.backdropPath,
  );

  useBackdropContextMenu({
    fallback: defaultBackdrop,
    id: movie.id,
    kind: "movie",
  });

  const { openSurface } = useDockActions();
  useSurfacePreload(watchProvidersSurface);
  const pager = useReviewsPager();
  const board = reviews ? pager : null;
  const action = useMemo(
    () => (
      <MovieAction
        hasProviders={hasProviders}
        reviews={reviews}
        pager={board}
        movieId={movie.id}
        releaseDate={releaseDate}
        onOpenProviders={() =>
          void watchProvidersSurface.open(openSurface, {
            data: {
              movieId: movie.id,
              title: movie.title,
            },
          })
        }
        title={movie.title}
      />
    ),
    [
      board,
      hasProviders,
      reviews,
      movie.id,
      movie.title,
      openSurface,
      releaseDate,
    ],
  );

  const departure = useDeparture()?.href;
  const arrival = useArrival();

  usePage({
    title: movie.title,
    dock: {
      action,
      description:
        (board ? describeReviewStats(board.stats) : description) || undefined,
      icon: poster ?? MOVIE_FALLBACK_ICON,
      name: `movie-${movie.id}`,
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

export function AwardsAction(): JSX.Element {
  const { toggle, view } = useMovieView();
  const open = view === "awards";

  return (
    <Button
      aria-label="Awards"
      aria-pressed={open}
      className={MOVIE_HERO.actionTurn.awards}
      icon
      intent={open ? "accent" : "neutral"}
      onClick={() => toggle("awards")}
      shape="pill"
      size="lg"
      title="Awards"
    >
      <ActionIcon
        icon={open ? COLLECTION_ICONS.awards.on : COLLECTION_ICONS.awards.off}
      />
    </Button>
  );
}
