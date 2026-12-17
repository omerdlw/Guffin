import type { JSX } from "react";
import {
  cn,
  FILM_CONTAINER_CLASS,
  PAGE_CLASS,
  pageBodyClass,
  PERSON_HERO,
  personNameClass,
  POSTER_FRAME,
  VIEW_CLASS,
} from "@/design/tokens";
import { SIGNATURE_COUNT } from "./model";
import { BackdropSkeleton } from "@/design/primitives/backdrop";
import { DockClear } from "@/design/dock/control";
import {
  range,
  SkeletonBlock,
  SkeletonText,
} from "@/design/primitives/skeleton";

const NAME = "Firstname Surname";

const STATS = ["Films", "Career", "Wins"];

const STRIP_TICKS = 64;

export function PersonSkeleton(): JSX.Element {
  return (
    <main
      aria-busy="true"
      className={`person-page overflow-x-clip ${PAGE_CLASS}`}
      data-cinematic=""
      id="main"
    >
      <DockClear extra="2rem" />
      <span className="sr-only">Loading</span>
      <div className={FILM_CONTAINER_CLASS}>
        <BackdropSkeleton size="tall" />
        <div className={pageBodyClass(true, true)}>
          {/* the face and the titles come up out of the dark: nothing stands in */}
          <div aria-hidden="true" className={cn(PERSON_HERO.head, "invisible")}>
            <div className={PERSON_HERO.portrait}>
              <SkeletonBlock
                className={cn(PERSON_HERO.portraitFrame, "w-full")}
              />
            </div>
            <div className={cn(personNameClass(NAME), PERSON_HERO.name)}>
              <SkeletonBlock className="mx-auto h-[0.72em] w-[7.4em] rounded-tile" />
            </div>
            <SkeletonText
              className={PERSON_HERO.facts}
              text="Actor · Born January 1, 1970 · Somewhere, Country · Age 55"
            />
            <div className={PERSON_HERO.stats}>
              {STATS.map((label) => (
                <div className={PERSON_HERO.stat} key={label}>
                  <SkeletonBlock className="h-7 w-10 rounded-tile" />
                  <SkeletonText
                    className={PERSON_HERO.statLabel}
                    text={label}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className={cn(PERSON_HERO.strip, "flex flex-col gap-5")}>
            <div className="flex flex-col items-center gap-2">
              <SkeletonBlock className="h-4 w-20 rounded-tile" />
              <SkeletonBlock className="h-5 w-56 rounded-tile" />
            </div>
            <div className="flex h-28 items-end justify-between gap-0.75 sm:h-36">
              {range(STRIP_TICKS).map((index) => (
                <SkeletonBlock
                  className="max-w-4 min-w-0 flex-1 rounded-t-mark"
                  key={index}
                  style={{ height: `${20 + ((index * 37) % 80)}%` }}
                />
              ))}
            </div>
          </div>

          <div className={VIEW_CLASS}>
            <div className={PERSON_HERO.roles}>
              {range(SIGNATURE_COUNT).map((index) => (
                <div
                  className={cn(
                    "@container",
                    index % 2 === 1 && PERSON_HERO.roleDrop,
                  )}
                  key={index}
                >
                  <SkeletonBlock
                    className={`${POSTER_FRAME} w-full rounded-card`}
                  />
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
