import type { JSX } from "react";
import {
  BackdropSkeleton,
  DockClear,
  range,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonButton,
  SkeletonLines,
  SkeletonText,
} from "@/design";
import {
  DETAIL,
  FILM_CONTAINER_CLASS,
  HEADLINE_BOX,
  HEADLINE_TYPE,
  marqueeClass,
  MOVIE_HERO,
  PAGE_CLASS,
  pageBodyClass,
  TONE,
} from "@/design/tokens";
import { TITLE_LIMITS } from "@/screen/detail/model";
import { REVIEW_ROW } from "@/social/reviews/card";
import { REVIEWS_PAGE_SIZE } from "@/social/reviews/model";
import {
  CreditsSkeleton,
  PeopleSkeleton,
  StillsSkeleton,
  DetailFrameSkeleton,
} from "@/screen/detail/skeleton";
import { DetailHeadingSkeleton } from "@/screen/detail/skeleton";
import { DetailPostersSkeleton } from "@/screen/detail/skeleton";
import { PosterStackSkeleton } from "@/social/lists/skeleton";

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
          <DetailPostersSkeleton title="More like this" />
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

function TitleSkeleton({
  className = `${HEADLINE_BOX} ${HEADLINE_TYPE}`,
  width = "58%",
}: {
  className?: string;
  width?: string;
}): JSX.Element {
  return (
    <div aria-hidden="true" className={className}>
      <div className="flex h-lh items-center">
        <SkeletonBlock className="h-[0.72em] rounded-card" style={{ width }} />
      </div>
    </div>
  );
}

const DIGEST_LINES = [
  ["62%"],
  ["100%", "100%", "100%", "100%", "100%", "100%", "48%"],
  ["74%"],
  ["100%", "100%", "100%", "56%"],
] as const;

function ReviewCardSkeleton({
  lines,
}: {
  lines: readonly string[];
}): JSX.Element {
  return (
    <li className={REVIEW_ROW}>
      <div className="flex min-w-0 flex-col gap-fib-3">
        <div className="flex min-w-0 items-center gap-x-fib-3">
          <SkeletonCircle size={32} />
          <SkeletonText className="type-base font-medium" text="Account name" />
          <span className="ml-auto flex items-center gap-1">
            {range(5).map((index) => (
              <SkeletonCircle key={index} size={14} />
            ))}
          </span>
        </div>
        <SkeletonLines className="max-w-prose type-copy" widths={lines} />
        <div className="flex items-center gap-x-fib-2 type-meta">
          <SkeletonText className="tabular-nums" text="Nov 16" />
          <SkeletonCircle size={14} />
        </div>
      </div>
    </li>
  );
}

function DigestSkeleton({ more = true }: { more?: boolean }): JSX.Element {
  return (
    <div className="grid w-full gap-x-10 gap-y-12 lg:grid-cols-2">
      {["Popular Reviews", "Recent Reviews"].map((title) => (
        <section className="flex w-full min-w-0 flex-col" key={title}>
          <DetailHeadingSkeleton
            actions={
              more ? (
                <SkeletonText className={TONE.label} text="More" />
              ) : undefined
            }
            title={title}
          />
          <ul className="flex flex-col">
            {DIGEST_LINES.map((lines, index) => (
              <ReviewCardSkeleton key={index} lines={lines} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

function PopularListsSkeleton(): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <DetailHeadingSkeleton title="Popular Lists" />
      <ul className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {range(3).map((index) => (
          <li className="flex min-w-0 flex-col gap-fib-3" key={index}>
            <PosterStackSkeleton />
            <div className="flex min-w-0 flex-col gap-1.5">
              <SkeletonLines
                className="type-title font-semibold"
                widths={["12rem"]}
              />
              <span className="flex min-w-0 items-center gap-2 type-control">
                <SkeletonCircle size={16} />
                <SkeletonLines widths={["8rem"]} />
              </span>
            </div>
            <SkeletonLines className="type-body" widths={["100%", "60%"]} />
            <SkeletonLines className="type-meta" widths={["5rem"]} />
          </li>
        ))}
      </ul>
    </section>
  );
}

const BOARD_LINES = [
  ["62%"],
  ["100%", "100%", "100%", "48%"],
  ["74%"],
  ["100%", "56%"],
  ["40%"],
] as const;

export function ReviewsPageSkeleton(): JSX.Element {
  return (
    <main
      aria-busy="true"
      className={`movie-page overflow-x-clip ${PAGE_CLASS}`}
      data-cinematic=""
      id="main"
    >
      <DockClear extra="2rem" />
      <span className="sr-only">Loading</span>
      <div className={FILM_CONTAINER_CLASS}>
        <BackdropSkeleton size="short" />
        <div
          className={`${pageBodyClass(true, "short")} mx-auto max-w-3xl items-center`}
        >
          <header className="relative flex w-full min-w-0 flex-col items-center text-center">
            <TitleSkeleton
              className={`${marqueeClass("Film title", TITLE_LIMITS)} flex w-full flex-col items-center`}
              width="3.6em"
            />
          </header>
          <div className="flex w-full min-w-0 flex-col">
            <section className="flex w-full flex-col">
              <div className="mb-6 grid w-full grid-cols-2 gap-3">
                <SkeletonBlock className="h-control-md w-full rounded-full" />
                <SkeletonBlock className="h-control-md w-full rounded-full" />
              </div>
              <ul className="flex flex-col">
                {range(REVIEWS_PAGE_SIZE).map((index) => (
                  <ReviewCardSkeleton
                    key={index}
                    lines={BOARD_LINES[index % BOARD_LINES.length]!}
                  />
                ))}
              </ul>
            </section>
          </div>
        </div>
      </div>
    </main>
  );
}
