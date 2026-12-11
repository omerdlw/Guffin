"use client";

import type { JSX } from "react";
import { useModal } from "@omerdlw/base-framework/modal";
import { Icon, MediaCard } from "@/design";
import { VideoModal } from "@/screen/detail/gallery";
import { RADIUS } from "@/design/tokens";
import { tmdbImageUrl } from "@/lib/tmdb";
import { formatReleaseDay } from "@/lib/format";
import { type Trailer, WIDE_ITEM_CLASS, WIDE_SIZES } from "./model";
import { Shelf } from "./parts";
import { PosterScrim } from "./scrim";

function TrailerCard({ trailer }: { trailer: Trailer }): JSX.Element {
  const [openVideo] = useModal(VideoModal);
  const day = trailer.publishedAt
    ? formatReleaseDay(trailer.publishedAt.slice(0, 10))
    : null;
  return (
    <MediaCard
      aspect="video"
      fallbackIcon="solar:video-frame-play-horizontal-bold"
      image={{
        crossOrigin: "anonymous",
        sizes: WIDE_SIZES,
        src: tmdbImageUrl("backdrop", trailer.backdropPath, "w780"),
      }}
      label={`Play the trailer for ${trailer.title}`}
      onClick={() => {
        void openVideo({
          key: trailer.videoKey,
          name: `${trailer.title}: ${trailer.name}`,
        });
      }}
      overlay={
        <>
          <div className="center pointer-events-none absolute inset-0 text-content">
            <Icon icon="solar:play-circle-bold" size={48} />
          </div>
          <PosterScrim className="flex min-w-0 flex-col gap-1 p-4 pt-20">
            <h3 className="truncate text-body font-semibold text-(--scrim-ink)">
              {trailer.title}
            </h3>
            <span className="flex min-h-5 min-w-0 items-center gap-1.5 text-footnote font-medium text-(--scrim-soft) tabular-nums">
              <span className="truncate">{trailer.name}</span>
              {day ? <span className="ml-auto shrink-0">{day}</span> : null}
            </span>
          </PosterScrim>
        </>
      }
      radius={RADIUS.card}
    />
  );
}

/** The newest official trailers for what is out or on its way. */
export function HomeTrailers({
  number,
  trailers,
}: {
  number?: number;
  trailers: Trailer[];
}): JSX.Element | null {
  if (trailers.length < 2) return null;
  return (
    <Shelf
      itemClassName={WIDE_ITEM_CLASS}
      label="Trailers"
      number={number}
      title="Latest trailers"
    >
      {trailers.map((trailer) => (
        <TrailerCard key={`${trailer.media}:${trailer.id}`} trailer={trailer} />
      ))}
    </Shelf>
  );
}
