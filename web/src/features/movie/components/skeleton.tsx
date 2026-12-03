import type { JSX } from "react";
import { SkeletonBlock, SkeletonButton } from "@/ui";
import { DETAIL, MOVIE_HERO } from "@/ui/tokens";
import {
  CreditsSkeleton,
  DetailFrameSkeleton,
  DigestSkeleton,
  PeopleSkeleton,
  PopularListsSkeleton,
  PostersSkeleton,
  StillsSkeleton,
} from "@/features/detail-page/components/skeleton";

const MOVIE_FACTS = [
  ["Director", "7.5rem"],
  ["Writers", "9.75rem"],
  ["Released", "8.5rem"],
  ["Language", "3.75rem"],
  ["Budget", "2rem"],
  ["Revenue", "3.75rem"],
] as const;

export function MovieSkeleton(): JSX.Element {
  return (
    <DetailFrameSkeleton
      after={
        <>
          <DigestSkeleton />
          <PopularListsSkeleton />
          <PostersSkeleton title="More like this" />
        </>
      }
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
          <StillsSkeleton
            labels={["Clips", "Featurettes", "Trailers"]}
            title="Videos"
          />
        </>
      }
      tall
    />
  );
}

const HERO_SYNOPSIS = ["100%", "100%", "100%", "56%"];

function HeroSkeleton(): JSX.Element {
  return (
    <>
      <div className={MOVIE_HERO.head}>
        <SkeletonBlock className={`${DETAIL.logo} h-24 w-80 rounded-card`} />
        <SkeletonBlock
          className={`${MOVIE_HERO.facts} h-6 w-72 rounded-full`}
        />
        <div aria-hidden="true" className={MOVIE_HERO.scores}>
          {["Guffin", "TMDB"].map((label) => (
            <div className={MOVIE_HERO.score} key={label}>
              <SkeletonBlock className="h-7 w-12 rounded-full" />
              <SkeletonBlock className="h-3 w-10 rounded-full" />
            </div>
          ))}
        </div>
        <div aria-hidden="true" className={MOVIE_HERO.actions}>
          <span className={MOVIE_HERO.actionGroup}>
            <SkeletonButton icon size="lg" />
          </span>
          <span className={MOVIE_HERO.actionGroup}>
            <SkeletonButton icon label="Watchlist" size="lg" />
            <SkeletonButton icon label="Watched" size="lg" />
          </span>
        </div>
      </div>
      <SkeletonBlock
        className={`${MOVIE_HERO.tagline} h-5 w-64 rounded-full`}
      />
      <div
        aria-hidden="true"
        className={`${MOVIE_HERO.synopsis} flex w-full flex-col items-center gap-2`}
      >
        {HERO_SYNOPSIS.map((width, index) => (
          <SkeletonBlock
            className="h-4 rounded-full"
            key={index}
            style={{ width }}
          />
        ))}
      </div>
      <CreditsSkeleton facts={MOVIE_FACTS} />
    </>
  );
}
