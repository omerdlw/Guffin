import type { JSX } from "react";
import { cn, PAGE_CLASS, POSTER_FRAME } from "@/design/tokens";
import { DockClear } from "@/design/dock/control";
import {
  range,
  SkeletonBlock,
  SkeletonText,
} from "@/design/primitives/skeleton";
import { EXPLORE } from "./classes";
import { EXPLORE_TITLE } from "./model";

const FILTERS = 6;

const TILES = 18;

export function ExploreSkeleton(): JSX.Element {
  return (
    <main aria-busy="true" className={PAGE_CLASS} id="main">
      <DockClear extra="2rem" />
      <span className="sr-only">Loading</span>
      <div aria-hidden="true" className={EXPLORE.shell}>
        <SkeletonText as="h1" className={EXPLORE.title} text={EXPLORE_TITLE} />
        <SkeletonText
          as="p"
          className={EXPLORE.intro}
          text="Films and series by genre, decade, rating and where to watch."
        />
        <div className={EXPLORE.filters}>
          {range(FILTERS).map((index) => (
            <SkeletonBlock
              className="h-control-sm w-28 rounded-full"
              key={index}
            />
          ))}
        </div>
        <SkeletonText className={EXPLORE.count} text="10,000 films" />
        <div className={EXPLORE.grid}>
          {range(TILES).map((index) => (
            <SkeletonBlock
              className={cn(`${POSTER_FRAME} w-full rounded-tile`)}
              key={index}
            />
          ))}
        </div>
      </div>
    </main>
  );
}
