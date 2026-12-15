import type { CSSProperties, JSX, ReactNode } from "react";
import {
  cn,
  COLUMNS_CLASS,
  DEAL_ITEM,
  FILM_CONTAINER_CLASS,
  HEADER_CLASS,
  HERO_HEADER_CLASS,
  MAIN_COLUMN_CLASS,
  MOVIE_HERO,
  PAGE_CLASS,
  pageBodyClass,
  TONE,
} from "@/design/tokens";
import { CAST, CAST_SEATS } from "@/screen/detail/model";
import { BackdropSkeleton } from "@/design/primitives/backdrop";
import { DockClear } from "@/design/dock/control";
import {
  range,
  SkeletonBlock,
  SkeletonCircle,
  SkeletonLines,
  SkeletonText,
} from "@/design/primitives/skeleton";
import { SegmentedSkeleton } from "@/design/primitives/segmented";
import { SkeletonButton } from "@/design/primitives/button";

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
          <BackdropSkeleton size={tall ? "tall" : "default"} />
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

/** The titles come up out of the dark, so nothing stands in for them. */
export function HeroHeadSkeleton(): JSX.Element {
  return <div aria-hidden="true" className={MOVIE_HERO.head} />;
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
          <SkeletonCircle size={18} />
          <SkeletonText
            as="h2"
            className={`min-w-0 ${TONE.label}`}
            split
            text={title}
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

export function DetailPostersSkeleton({
  title,
}: {
  title: string;
}): JSX.Element {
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
