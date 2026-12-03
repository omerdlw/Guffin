import type { JSX } from "react";
import {
  BACKDROP_HERO_TALL_MASK,
  cn,
  DockClear,
  SKELETON,
  SkeletonBlock,
  SkeletonText,
} from "@/ui";
import {
  BACKDROP_HERO_TALL,
  COMPANY_HERO,
  FILM_CONTAINER_CLASS,
  PAGE_CLASS,
  pageBodyClass,
  POSTER_FRAME,
  VIEW_CLASS,
} from "@/ui/tokens";
import { range } from "@/features/detail-page/components/skeleton";

const STATS = ["Films", "Since"];

const ROW_TILES = 6;

export function CompanySkeleton(): JSX.Element {
  return (
    <main
      aria-busy="true"
      className={`overflow-x-clip ${PAGE_CLASS}`}
      data-cinematic=""
      id="main"
    >
      <DockClear extra="2rem" />
      <span className="sr-only">Loading</span>
      <div className={FILM_CONTAINER_CLASS}>
        <div aria-hidden="true" className="relative">
          <div
            className={cn(BACKDROP_HERO_TALL, "relative")}
            style={BACKDROP_HERO_TALL_MASK}
          >
            <div className={cn(SKELETON.block, "absolute inset-0")} />
          </div>
        </div>
        <div aria-hidden="true" className={pageBodyClass(true, true)}>
          <div className={COMPANY_HERO.head}>
            <SkeletonBlock className="h-24 w-48 rounded-card lg:h-32 lg:w-64" />
            <SkeletonText className={COMPANY_HERO.name} text="Studio Name" />
            <SkeletonText
              className={COMPANY_HERO.facts}
              text="Somewhere, Country · Part of A Parent"
            />
            <div className={COMPANY_HERO.stats}>
              {STATS.map((label) => (
                <div className={COMPANY_HERO.stat} key={label}>
                  <SkeletonBlock className="h-7 w-12 rounded-tile" />
                  <SkeletonText
                    className={COMPANY_HERO.statLabel}
                    text={label}
                  />
                </div>
              ))}
            </div>
          </div>
          <div className={VIEW_CLASS}>
            <div className="grid grid-cols-3 gap-fib-3 sm:grid-cols-4 lg:grid-cols-6">
              {range(ROW_TILES).map((index) => (
                <SkeletonBlock
                  className={cn(
                    `${POSTER_FRAME} w-full rounded-card`,
                    index >= 3 && "max-sm:hidden",
                    index >= 4 && "max-lg:hidden",
                  )}
                  key={index}
                />
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
