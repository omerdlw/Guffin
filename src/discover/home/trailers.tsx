"use client";

import { type JSX, useState } from "react";
import { useModal } from "@omerdlw/base-framework/modal";
import { VideoModal } from "@/screen/detail/video.modal";
import { RADIUS } from "@/design/tokens";
import { HOME } from "@/discover/home/classes";
import { tmdbImageUrl } from "@/lib/tmdb";
import { formatReleaseDay } from "@/lib/format";
import { type Trailer, WIDE_SIZES } from "./model";
import { ChapterHead } from "./parts";
import { HomePart, HomeSection, HomeSwap } from "./theme";
import { PosterScrim } from "@/design/primitives/poster-scrim";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import { MediaCard } from "@/design/primitives/media-card";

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

const POOL = 6;

const dayOf = (trailer: Trailer) =>
  trailer.publishedAt
    ? formatReleaseDay(trailer.publishedAt.slice(0, 10))
    : null;

function Entry({
  onChoose,
  trailer,
}: {
  onChoose: () => void;
  trailer: Trailer;
}): JSX.Element {
  const day = dayOf(trailer);
  return (
    <Button
      aria-label={`Feature the trailer for ${trailer.title}`}
      className={HOME.trailerEntry}
      onClick={onChoose}
    >
      <span className="relative block aspect-video w-28 shrink-0 overflow-hidden rounded-thumb bg-surface-raised">
        <Image
          alt=""
          className="object-cover"
          sizes="112px"
          src={tmdbImageUrl("backdrop", trailer.backdropPath, "w300")!}
          wrapperClassName="absolute inset-0"
        />
      </span>
      <span className="flex min-w-0 flex-1 flex-col gap-0.5">
        <span className="truncate text-body font-semibold text-content-secondary group-hover:text-content">
          {trailer.title}
        </span>
        <span className="truncate text-footnote text-content-tertiary">
          {trailer.name}
        </span>
        {day ? (
          <span className="text-footnote text-content-quaternary tabular-nums">
            {day}
          </span>
        ) : null}
      </span>
    </Button>
  );
}

/** One trailer on the big screen, the next four beside it. */
export function HomeTrailers({
  trailers,
}: {
  trailers: Trailer[];
}): JSX.Element | null {
  const [chosen, setChosen] = useState(0);
  if (trailers.length < 2) return null;
  const pool = trailers.slice(0, POOL);
  const feature = pool[chosen] ?? pool[0]!;
  const key = `${feature.media}:${feature.id}`;

  return (
    <HomeSection className="flex w-full flex-col" cue="screen">
      <ChapterHead title="Latest trailers" />
      <div className={HOME.trailers}>
        <HomeSwap cue="slides" id={key}>
          <HomePart name="projection">
            <TrailerCard trailer={feature} />
          </HomePart>
        </HomeSwap>
        <ul className="flex flex-col justify-between gap-2">
          {pool.map((trailer, index) =>
            index === chosen ? null : (
              <HomePart
                as="li"
                index={index}
                key={`${trailer.media}:${trailer.id}`}
                name="entry"
              >
                <Entry onChoose={() => setChosen(index)} trailer={trailer} />
              </HomePart>
            ),
          )}
        </ul>
      </div>
    </HomeSection>
  );
}
