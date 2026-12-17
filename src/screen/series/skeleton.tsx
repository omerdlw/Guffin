import type { JSX } from "react";
import { MOVIE_HERO } from "@/design/tokens";
import {
  CreditsSkeleton,
  DetailFrameSkeleton,
  HeroHeadSkeleton,
  PeopleSkeleton,
  StillsSkeleton,
} from "@/screen/detail/skeleton";
import { SeasonRailSkeleton } from "./seasons";
import { DetailPostersSkeleton } from "@/screen/detail/skeleton";
import { SkeletonBlock } from "@/design/primitives/skeleton";

const SERIES_FACTS = [
  ["Creator", "7.5rem"],
  ["Network", "5rem"],
  ["Premiered", "8.5rem"],
  ["Seasons", "6rem"],
  ["Language", "3.75rem"],
] as const;

const SYNOPSIS = ["100%", "100%", "100%", "56%"];

function HeroSkeleton(): JSX.Element {
  return (
    <>
      <HeroHeadSkeleton />
      <div
        aria-hidden="true"
        className={`${MOVIE_HERO.synopsis} invisible flex w-full flex-col items-center gap-2`}
      >
        {SYNOPSIS.map((width, index) => (
          <SkeletonBlock
            className="h-4 rounded-full"
            key={index}
            style={{ width }}
          />
        ))}
      </div>
      <div className="mt-14 w-full">
        <SeasonRailSkeleton count={4} />
      </div>
      <CreditsSkeleton facts={SERIES_FACTS} />
    </>
  );
}

export function SeriesSkeleton(): JSX.Element {
  return (
    <DetailFrameSkeleton
      after={<DetailPostersSkeleton title="More like this" />}
      className="movie-page"
      header={<HeroSkeleton />}
      hero
      main={
        <>
          <PeopleSkeleton />
          <StillsSkeleton
            labels={["Backdrops 64", "Posters 120"]}
            title="Gallery"
            wall
          />
        </>
      }
      tall
    />
  );
}

const EPISODES = 2;

function SeasonHeroSkeleton(): JSX.Element {
  return (
    <>
      <HeroHeadSkeleton />
      <div
        aria-hidden="true"
        className={`${MOVIE_HERO.synopsis} invisible flex w-full flex-col items-center gap-2`}
      >
        {SYNOPSIS.map((width, index) => (
          <SkeletonBlock
            className="h-4 rounded-full"
            key={index}
            style={{ width }}
          />
        ))}
      </div>
    </>
  );
}

export function SeasonSkeleton(): JSX.Element {
  return (
    <DetailFrameSkeleton
      after={<DetailPostersSkeleton title="Other seasons" />}
      className="movie-page"
      header={<SeasonHeroSkeleton />}
      hero
      main={
        <div
          aria-hidden="true"
          className="flex w-full flex-col items-center gap-22"
        >
          {Array.from({ length: EPISODES }, (_, index) => (
            <div
              className="flex w-full flex-col items-center gap-8"
              key={index}
            >
              <SkeletonBlock className="h-10 w-64 rounded-card" />
              <SkeletonBlock className="h-5 w-56 rounded-full" />
              <SkeletonBlock className="aspect-video w-full rounded-card" />
              <SkeletonBlock className="h-4 w-full rounded-full" />
              <SkeletonBlock className="h-4 w-3/4 rounded-full" />
            </div>
          ))}
        </div>
      }
      tall
    />
  );
}
