import { type CSSProperties, Fragment, type JSX, type ReactNode } from "react";
import {
  BACKDROP_HERO_TALL_MASK,
  BackdropHeroSkeleton,
  cn,
  DockClear,
  SegmentedSkeleton,
  SKELETON,
  SkeletonBlock,
  SkeletonButton,
  SkeletonLines,
  SkeletonText,
} from "@/ui";
import {
  BACKDROP_HERO_SHORT,
  BACKDROP_HERO_TALL,
  COLUMNS_CLASS,
  DEAL_ITEM,
  FILM_CONTAINER_CLASS,
  HEADER_CLASS,
  HEADLINE_BOX,
  HEADLINE_TYPE,
  HERO_HEADER_CLASS,
  MAIN_COLUMN_CLASS,
  marqueeClass,
  MOVIE_HERO,
  PAGE_CLASS,
  pageBodyClass,
  TONE,
} from "@/ui/tokens";
import { POSTER_STACK_SLOTS } from "@/features/lists/components/poster-stack";
import { CAST } from "@/features/movie/model";
import { CAST_SEATS, TITLE_LIMITS } from "@/features/movie/model";
import { REVIEW_ROW } from "@/features/reviews/components/review-card";
import { REVIEWS_PAGE_SIZE } from "@/features/reviews/model";

export const range = (count: number) =>
  Array.from({ length: count }, (_, index) => index);

function Circle({ size }: { size: number }): JSX.Element {
  return (
    <SkeletonBlock
      className="shrink-0 rounded-full"
      style={{ height: size, width: size }}
    />
  );
}

function Letters({ text }: { text: string }): JSX.Element {
  return (
    <>
      {text.split(" ").map((word, index) => (
        <Fragment key={index}>
          {index > 0 ? " " : null}
          <span className="inline-block whitespace-nowrap">
            {[...word].map((letter, at) => (
              <span className="inline-block" key={at}>
                {letter}
              </span>
            ))}
          </span>
        </Fragment>
      ))}
    </>
  );
}

export function DetailHeadingSkeleton({
  actions,
  progress = false,
  title,
}: {
  actions?: ReactNode;
  progress?: boolean;
  title: string;
}): JSX.Element {
  return (
    <div aria-hidden="true" className="relative z-10 mb-4">
      <div className="flex min-h-8 w-full flex-wrap items-center gap-x-4 gap-y-2">
        <div className="flex min-w-0 shrink-0 items-center gap-2.5">
          <Circle size={18} />
          <SkeletonText
            as="h2"
            className={`min-w-0 ${TONE.label}`}
            text={<Letters text={title} />}
          />
        </div>
        <div className="relative h-2 min-w-6 flex-1">
          <SkeletonBlock
            className={cn(
              "absolute inset-x-0 top-1/2",
              progress ? "h-1 -translate-y-1/2 rounded-full" : "h-px",
            )}
          />
        </div>
        {actions ? (
          <div className="ml-auto max-w-full min-w-0">{actions}</div>
        ) : null}
      </div>
    </div>
  );
}

export function DetailFrameSkeleton({
  after,
  backdrop = true,
  className,
  header,
  hero = false,
  main,
  tall = false,
}: {
  after?: ReactNode;
  backdrop?: boolean;
  className: string;
  header: ReactNode;
  hero?: boolean;
  main: ReactNode;
  tall?: boolean;
}): JSX.Element {
  return (
    <main
      aria-busy="true"
      className={`${className} overflow-x-clip ${PAGE_CLASS}`}
      data-cinematic=""
      id="main"
    >
      <DockClear extra="2rem" />
      <span className="sr-only">Loading</span>
      <div className={FILM_CONTAINER_CLASS}>
        {backdrop ? (
          <div className="relative">
            <BackdropHeroSkeleton
              className={tall ? BACKDROP_HERO_TALL : undefined}
              mask={tall ? BACKDROP_HERO_TALL_MASK : undefined}
            />
          </div>
        ) : null}
        <div className={pageBodyClass(backdrop, tall)}>
          <div className={COLUMNS_CLASS}>
            <header className={hero ? HERO_HEADER_CLASS : HEADER_CLASS}>
              {header}
            </header>
            <div className={MAIN_COLUMN_CLASS}>{main}</div>
          </div>
          {after}
        </div>
      </div>
    </main>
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

export function CreditsSkeleton({
  facts,
}: {
  facts: readonly (readonly [label: string, value: string])[];
}): JSX.Element {
  return (
    <div aria-hidden="true" className={MOVIE_HERO.credits}>
      {facts.map(([label, value]) => (
        <div className={MOVIE_HERO.credit} key={label}>
          <SkeletonText className={MOVIE_HERO.creditLabel} text={label} />
          <SkeletonBlock
            className="h-5 rounded-full"
            style={{ width: value }}
          />
        </div>
      ))}
    </div>
  );
}

export function PeopleSkeleton(): JSX.Element {
  return (
    <section className={CAST.section}>
      <div className="flex flex-col gap-3">
        <div className={CAST.stack}>
          {CAST_SEATS.map((seat, index) => (
            <div
              className={CAST.seat}
              data-lead={index === 0 ? "" : undefined}
              key={index}
              style={{ "--grow": "2.86", order: seat.order } as CSSProperties}
            >
              <SkeletonBlock className={cn(CAST.holder, "rounded-sheet")} />
            </div>
          ))}
        </div>
        <div className={CAST.foot}>
          <div className={CAST.roll}>
            <SkeletonLines
              className="flex w-full flex-col gap-1 sm:hidden *:justify-center"
              widths={["100%", "60%"]}
            />
            <SkeletonLines
              className="w-full max-sm:hidden *:justify-center"
              widths={["24rem"]}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

export function StillsSkeleton({
  labels,
  title,
  wall = false,
}: {
  labels?: readonly string[];
  title: string;
  wall?: boolean;
}): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <DetailHeadingSkeleton
        actions={
          labels ? (
            <div className="flex items-center gap-2">
              <SegmentedSkeleton labels={labels} />
              {wall ? <SkeletonButton size="sm" /> : null}
            </div>
          ) : undefined
        }
        title={title}
      />
      <div className="deal-still">
        <div className="deal-row flex overflow-hidden">
          {range(4).map((index) => (
            <div className={DEAL_ITEM} key={index}>
              <SkeletonBlock className="aspect-video w-full rounded-card" />
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

export function PostersSkeleton({ title }: { title: string }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <DetailHeadingSkeleton title={title} />
      <div className="deal-poster">
        <div className="deal-row flex overflow-hidden">
          {range(7).map((index) => (
            <div className={DEAL_ITEM} key={index}>
              <SkeletonBlock className="aspect-poster w-full rounded-card" />
            </div>
          ))}
        </div>
      </div>
    </section>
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
          <Circle size={32} />
          <SkeletonText className="type-base font-medium" text="Account name" />
          <span className="ml-auto flex items-center gap-1">
            {range(5).map((index) => (
              <Circle key={index} size={14} />
            ))}
          </span>
        </div>
        <SkeletonLines className="max-w-prose type-copy" widths={lines} />
        <div className="flex items-center gap-x-fib-2 type-meta">
          <SkeletonText className="tabular-nums" text="Nov 16" />
          <Circle size={14} />
        </div>
      </div>
    </li>
  );
}

export function DigestSkeleton({
  more = true,
}: {
  more?: boolean;
}): JSX.Element {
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

export function PopularListsSkeleton(): JSX.Element {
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
                <Circle size={16} />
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
        <div className="relative">
          <BackdropHeroSkeleton className={BACKDROP_HERO_SHORT} />
        </div>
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

export function PosterStackSkeleton(): JSX.Element {
  return (
    <div className="flex w-full rounded-thumb">
      {range(POSTER_STACK_SLOTS).map((slot) => (
        <div
          className={`${SKELETON.solid} relative aspect-poster w-[28%] shrink-0 rounded-thumb not-first:ml-[-10%]`}
          key={slot}
          style={{ zIndex: POSTER_STACK_SLOTS - slot }}
        >
          <span className="absolute inset-0 rounded-[inherit] ring-1 ring-edge-hover ring-inset" />
        </div>
      ))}
    </div>
  );
}
