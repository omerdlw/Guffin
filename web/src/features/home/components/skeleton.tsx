"use client";

import type { JSX, ReactNode } from "react";
import {
  cn,
  DockClear,
  SKELETON,
  SkeletonBlock,
  SkeletonButton,
  SkeletonText,
} from "@/ui";
import {
  CONTAINER_CLASS,
  HEADLINE_BOX,
  HOME,
  MOVIE_HERO,
  PAGE_CLASS,
  REVIEW_POSTER,
  TONE,
} from "@/ui/tokens";
import { useAuth } from "@/features/auth/provider";
import { REVIEW_ROW } from "@/features/reviews/components/review-card";
import {
  CANON_LIMIT,
  CAPTION_CLASS,
  type ChapterKey,
  CHAPTERS,
  DIARY_LIMIT,
  FAN_LIMIT,
  FEATURE_LIMIT,
  LIST_LIMIT,
  MEMBER_LIMIT,
  POPULAR_LIMIT,
  REEL_BLEED,
  REEL_CLASS,
  REEL_MARK_BOX,
  REEL_MASK,
  WALL_COLUMNS,
  WALL_LIMIT,
} from "../model";

const range = (count: number) => Array.from({ length: count }, (_, i) => i);

function Bar({
  className,
  width,
}: {
  className?: string;
  width: string;
}): JSX.Element {
  return (
    <span className={cn("flex h-lh min-w-0 items-center", className)}>
      <SkeletonBlock
        className="h-[0.62em] max-w-full rounded-full"
        style={{ width }}
      />
    </span>
  );
}

function Lines({
  className,
  phone,
  widths,
}: {
  className?: string;
  phone?: readonly string[];
  widths: readonly string[];
}): JSX.Element {
  return (
    <div aria-hidden="true" className={className}>
      {widths.map((width, index) => (
        <Bar
          className={phone ? "max-sm:hidden" : undefined}
          key={index}
          width={width}
        />
      ))}
      {phone?.map((width, index) => (
        <Bar className="sm:hidden" key={`phone-${index}`} width={width} />
      ))}
    </div>
  );
}

function Circle({ size }: { size: number }): JSX.Element {
  return (
    <SkeletonBlock
      className="shrink-0 rounded-full"
      style={{ height: size, width: size }}
    />
  );
}

function Heading({
  actions,
  chapter,
  member,
  title,
}: {
  actions?: ReactNode;
  chapter: ChapterKey;
  member: boolean;
  title?: string;
}): JSX.Element {
  const entry = CHAPTERS[chapter];
  return (
    <div className="relative z-10 mb-8 flex flex-col gap-fib-4 sm:mb-10">
      <div className="flex flex-wrap items-end justify-between gap-x-6 gap-y-4">
        <SkeletonText
          as="h2"
          className={`${HEADLINE_BOX} min-w-0 font-zuume type-display-sm leading-none font-bold text-balance uppercase sm:type-display-md`}
          text={title ?? entry.title}
        />
        {actions ? <div className="max-w-full min-w-0">{actions}</div> : null}
      </div>
      {member ? null : (
        <SkeletonText
          as="p"
          className="max-w-copy type-copy text-pretty"
          text={entry.text}
        />
      )}
    </div>
  );
}

function Poster({
  caption,
  radius = "rounded-card",
}: {
  caption?: ReactNode;
  radius?: string;
}): JSX.Element {
  return (
    <div className="flex w-full min-w-0 flex-col gap-1.5">
      <SkeletonBlock className={cn("aspect-poster w-full", radius)} />
      {caption}
    </div>
  );
}

function FaceStack(): JSX.Element {
  return (
    <span className="flex shrink-0">
      {range(3).map((index) => (
        <span className="not-first:-ml-1" key={index}>
          <Circle size={16} />
        </span>
      ))}
    </span>
  );
}

function Opening({ member }: { member: boolean }): JSX.Element {
  return (
    <div className={cn(REEL_CLASS, "relative flex flex-col justify-end")}>
      <div aria-hidden="true" className={cn(REEL_BLEED, "-bottom-24")}>
        <SkeletonBlock
          className="absolute inset-0 rounded-none"
          style={REEL_MASK}
        />
      </div>
      <div
        className={`relative z-10 grid w-full grid-cols-1 items-end gap-x-16 gap-y-10 ${HOME.reelGrid}`}
      >
        <div className="min-w-0">
          <div className={`flex ${HOME.reelCopy} flex-col`}>
            <div className={REEL_MARK_BOX}>
              <SkeletonText className={TONE.label} text="Trending · No. 1" />
              <SkeletonBlock
                className={`mt-fib-4 h-24 rounded-card sm:h-32 ${HOME.reelLogoGhost}`}
              />
            </div>
            <div className={cn(HOME.reelFacts, "mt-fib-5")}>
              <Bar width="2.5rem" />
              <Bar width="9rem" />
              <Bar width="3.5rem" />
            </div>
            <Lines
              className={HOME.reelLogline}
              phone={["100%", "100%", "70%"]}
              widths={["100%", "78%"]}
            />
            <div className="mt-fib-5 flex flex-wrap items-center gap-3">
              <SkeletonButton icon label="Open film" size="lg" />
              {member ? (
                <SkeletonButton icon label="Your diary" size="lg" />
              ) : (
                <SkeletonButton label="Start your diary · free" size="lg" />
              )}
            </div>
          </div>
        </div>
        <ol className={HOME.reelPicks}>
          {range(FEATURE_LIMIT).map((index) => (
            <li className="shrink-0 lg:shrink" key={index}>
              <span className="flex w-64 items-center gap-3 lg:w-full">
                <SkeletonBlock className="aspect-video w-20 shrink-0 rounded-thumb" />
                <span className="flex min-w-0 flex-1 flex-col gap-0.5">
                  <Bar className="type-control" width="8rem" />
                  <Bar className="type-meta" width="5rem" />
                </span>
              </span>
              <SkeletonBlock className="mt-2 block h-0.5 rounded-full" />
            </li>
          ))}
        </ol>
      </div>
    </div>
  );
}

function Diary({ member }: { member: boolean }): JSX.Element {
  const half = DIARY_LIMIT / 2;
  return (
    <section className="flex w-full flex-col">
      <Heading
        actions={
          <span
            className={`${TONE.label} inline-flex items-center gap-2 text-ink-muted`}
          >
            <Circle size={8} />
            <SkeletonText text="Live" />
          </span>
        }
        chapter="log"
        member={member}
      />
      <div className="grid grid-cols-1 gap-x-12 lg:grid-cols-2">
        {range(2).map((side) => (
          <ol
            className={`flex flex-col divide-y ${TONE.rules} border-y border-rule max-lg:not-first:border-t-0`}
            key={side}
          >
            {range(half).map((index) => (
              <li
                className={`grid ${HOME.diaryRow} items-center gap-x-4 py-3.5 sm:gap-x-5`}
                key={index}
              >
                <span className="flex flex-col items-center gap-1">
                  <SkeletonText
                    className="font-zuume type-display-xs leading-none font-bold tabular-nums"
                    text="28"
                  />
                  <SkeletonText
                    className="type-micro font-medium tracking-label uppercase"
                    text="Nov"
                  />
                </span>
                <Poster radius="rounded-thumb" />
                <div className="flex min-w-0 flex-col gap-1.5">
                  <Bar className="type-copy" width="10rem" />
                  <span className={CAPTION_CLASS}>
                    <Circle size={16} />
                    <Bar width="4.5rem" />
                  </span>
                </div>
              </li>
            ))}
          </ol>
        ))}
      </div>
    </section>
  );
}

function Manifesto(): JSX.Element {
  return (
    <section
      className={`grid w-full grid-cols-1 items-center gap-x-16 gap-y-12 ${HOME.manifesto}`}
    >
      <div className="flex min-w-0 flex-col items-start gap-fib-5">
        <SkeletonText as="p" className={TONE.label} text="The film diary" />
        <h2 className="text-balance">
          <SkeletonText
            className={`${HEADLINE_BOX} block font-zuume type-display-md leading-none font-bold uppercase sm:type-display-lg`}
            text="Every film you’ve seen."
          />
          <SkeletonText
            className={`${HEADLINE_BOX} block font-zuume type-display-md leading-none font-bold uppercase sm:type-display-lg`}
            text="Every one you’re about to."
          />
        </h2>
        <SkeletonText
          as="p"
          className="max-w-synopsis type-base text-pretty sm:type-prose"
          text="Log what you watch, rate it, write about it and keep lists worth sharing. Your life in film, kept in one diary."
        />
        <div className="flex flex-wrap items-center gap-x-6 gap-y-4">
          <SkeletonButton label="Start your diary · it’s free" size="lg" />
          <SkeletonText className={TONE.label} text="Explore the top 100" />
        </div>
        <div className="mt-fib-3 w-full border-t border-rule pt-fib-5">
          <div className="flex items-stretch divide-x divide-line">
            {["Members", "Public lists"].map((label) => (
              <div
                className="flex flex-col gap-1 px-5 first:pl-0 sm:px-7"
                key={label}
              >
                <SkeletonText className={MOVIE_HERO.scoreValue} text="1.2K" />
                <SkeletonText className={MOVIE_HERO.scoreLabel} text={label} />
              </div>
            ))}
          </div>
        </div>
      </div>
      <div
        className={`${HOME.wall} relative min-w-0 overflow-hidden mask-y-from-80%`}
      >
        <div className="absolute inset-0 grid grid-cols-4 gap-3">
          {range(WALL_COLUMNS).map((column) => (
            <div
              className="flex min-w-0 flex-col gap-3 self-center even:-translate-y-[9%] odd:translate-y-[9%]"
              key={column}
            >
              {range(WALL_LIMIT / WALL_COLUMNS).map((index) => (
                <SkeletonBlock
                  className="aspect-poster w-full shrink-0 rounded-tile"
                  key={index}
                />
              ))}
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function Watch({ member }: { member: boolean }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <Heading
        actions={
          <SkeletonBlock
            className={`h-control-sm ${HOME.watchActionsGhost} rounded-full`}
          />
        }
        chapter="watch"
        member={member}
      />
      <ul className="grid grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-6">
        {range(POPULAR_LIMIT).map((index) => (
          <li key={index}>
            <Poster
              caption={
                <span className={CAPTION_CLASS}>
                  <FaceStack />
                  <Bar width="1.5rem" />
                  <Bar className="ml-auto shrink-0" width="1.6rem" />
                </span>
              }
            />
          </li>
        ))}
      </ul>
    </section>
  );
}

function Byline(): JSX.Element {
  return (
    <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1.5 type-control">
      <span className="flex min-w-0 items-center gap-2">
        <Circle size={20} />
        <Bar width="6rem" />
      </span>
      <Bar className="type-meta" width="4.5rem" />
      <Bar className="type-meta" width="3.5rem" />
    </div>
  );
}

function Reviews({ member }: { member: boolean }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <Heading chapter="review" member={member} />
      <div className="grid grid-cols-1 gap-x-16 gap-y-14 lg:grid-cols-[minmax(0,1.25fr)_minmax(0,1fr)]">
        <article className="flex min-w-0 flex-col gap-8">
          <SkeletonBlock className="aspect-video w-full rounded-panel" />
          <div className="flex flex-col gap-6">
            <Lines
              className="max-w-quote type-heading font-medium"
              phone={["100%", "100%", "100%", "100%", "100%", "45%"]}
              widths={["100%", "100%", "100%", "62%"]}
            />
            <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
              <Byline />
              <Bar className="type-meta" width="2.25rem" />
              <SkeletonText
                className="type-meta font-medium"
                text="Read review"
              />
            </div>
          </div>
        </article>
        <ul className="flex flex-col">
          {range(3).map((index) => (
            <li className={REVIEW_ROW} key={index}>
              <div className="flex min-w-0 gap-fib-3 sm:gap-fib-4">
                <div className={`shrink-0 self-start ${REVIEW_POSTER}`}>
                  <Poster radius="rounded-tile" />
                </div>
                <div className="flex min-w-0 flex-1 flex-col gap-fib-3">
                  <div className="flex min-w-0 flex-col gap-1">
                    <Bar className="type-base" width="10rem" />
                    <div className="flex min-w-0 items-center gap-x-fib-3">
                      <Bar className="type-meta" width="4.5rem" />
                      <Bar className="type-meta" width="6rem" />
                      <Bar className="type-meta" width="4rem" />
                    </div>
                  </div>
                  <Lines
                    className="max-w-prose type-body leading-6"
                    widths={["100%", "100%", "100%", "48%"]}
                  />
                  <div className="flex items-center gap-5">
                    <Bar className="type-meta" width="2.25rem" />
                    <SkeletonText
                      className="type-meta font-medium"
                      text="Read"
                    />
                  </div>
                </div>
              </div>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}

function Canon({ member }: { member: boolean }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <Heading
        actions={<SkeletonText className={TONE.label} text="The top 100" />}
        chapter="rate"
        member={member}
      />
      <div
        className={`grid grid-cols-1 items-center gap-x-16 gap-y-10 ${HOME.canonGrid}`}
      >
        <div className="flex min-w-0 items-end gap-fib-5 sm:gap-fib-6">
          <div className="w-36 shrink-0 sm:w-44 lg:w-52">
            <Poster />
          </div>
          <div className="flex min-w-0 flex-col items-start gap-fib-3">
            <SkeletonText className={TONE.label} text="No. 1 with members" />
            <Bar className="type-display-sm sm:type-display-md" width="12rem" />
            <Bar className="type-meta" width="7rem" />
            <SkeletonText
              className="mt-fib-3 font-zuume type-display-md leading-none font-bold tabular-nums sm:type-display-lg"
              text="4.50"
            />
          </div>
        </div>
        <ol
          className={`flex flex-col divide-y ${TONE.rules} border-y border-rule`}
        >
          {range(CANON_LIMIT - 1).map((index) => (
            <li
              className={`grid ${HOME.rankRow} items-center gap-x-4 py-3.5`}
              key={index}
            >
              <SkeletonText
                className="text-right font-zuume type-display-xs leading-none font-bold tabular-nums"
                text={String(index + 2)}
              />
              <Poster radius="rounded-thumb" />
              <div className="flex min-w-0 flex-col gap-1">
                <Bar className="type-copy" width="9.5rem" />
                <Bar className="type-meta" width="5rem" />
              </div>
              <span className="flex items-center gap-1.5">
                <SkeletonText
                  className="font-zuume type-display-xs leading-none font-bold tabular-nums"
                  text="4.50"
                />
                <Circle size={14} />
              </span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}

function PosterStack(): JSX.Element {
  return (
    <div className="flex w-full rounded-thumb">
      {range(5).map((slot) => (
        <div
          className={`${SKELETON.solid} relative aspect-poster w-[28%] shrink-0 rounded-thumb not-first:-ml-[10%]`}
          key={slot}
          style={{ zIndex: 5 - slot }}
        >
          <span className="absolute inset-0 rounded-[inherit] ring-1 ring-edge-hover ring-inset" />
        </div>
      ))}
    </div>
  );
}

function Lists({ member }: { member: boolean }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <Heading chapter="lists" member={member} />
      <ul className="grid grid-cols-1 gap-x-8 gap-y-12 sm:grid-cols-2 lg:grid-cols-3">
        {range(LIST_LIMIT).map((index) => (
          <li className="flex min-w-0 flex-col gap-4" key={index}>
            <PosterStack />
            <div className="flex min-w-0 flex-col gap-1.5">
              <Bar className="type-title font-semibold" width="70%" />
              <Lines className="type-body" widths={["82%"]} />
            </div>
            <div className="flex min-w-0 items-center gap-x-4 type-control">
              <span className="flex min-w-0 items-center gap-2">
                <Circle size={20} />
                <Bar width="5.5rem" />
              </span>
              <Bar className="shrink-0" width="3.25rem" />
              <Bar className="shrink-0" width="1.75rem" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Members({ member }: { member: boolean }): JSX.Element {
  return (
    <section className="flex w-full flex-col">
      <Heading
        chapter="follow"
        member={member}
        title={member ? "People you may know" : "Reviewers to follow"}
      />
      <ul className="grid grid-cols-2 gap-x-6 gap-y-10 sm:grid-cols-3 lg:grid-cols-6">
        {range(MEMBER_LIMIT).map((index) => (
          <li
            className="flex min-w-0 flex-col items-center gap-3 text-center"
            key={index}
          >
            <Circle size={72} />
            <div className="flex w-full min-w-0 flex-col items-center gap-0.5">
              <Bar className="type-copy font-semibold" width="6.5rem" />
              <Bar className="type-meta" width="5rem" />
            </div>
            <Lines
              className="flex min-h-8 flex-col items-center type-meta"
              widths={["8.5rem", "5.5rem"]}
            />
            <Bar className="type-meta" width="8rem" />
            <div className="mt-auto w-full max-w-36">
              <SkeletonButton className="w-full" label="Follow" size="sm" />
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}

function Join(): JSX.Element {
  return (
    <section className="flex w-full flex-col items-center text-center">
      <div className="mb-fib-7 flex items-start justify-center gap-2 sm:gap-3">
        {range(FAN_LIMIT).map((index) => (
          <div className={HOME.fanPoster} key={index}>
            <span className={cn("block", HOME.fanTilt[index])}>
              <Poster />
            </span>
          </div>
        ))}
      </div>
      <div className="flex flex-col items-center gap-fib-5">
        <SkeletonText as="p" className={TONE.label} text="Roll credits" />
        <SkeletonText
          as="h2"
          className={`${HEADLINE_BOX} font-zuume type-display-lg leading-none font-bold text-balance uppercase sm:type-display-xl lg:type-display-2xl`}
          text="Start your diary tonight"
        />
        <SkeletonText
          as="p"
          className="max-w-synopsis type-base text-pretty sm:type-prose"
          text="Join 1,000 members who keep track of what they watch. It’s free, and your first film takes a minute to log."
        />
        <div className="mt-fib-2">
          <SkeletonButton label="Create your account" size="lg" />
        </div>
      </div>
    </section>
  );
}

export function HomeSkeleton(): JSX.Element {
  const auth = useAuth();
  const member = auth.isAuthenticated;

  return (
    <main
      aria-busy="true"
      className={`home-page overflow-x-clip ${PAGE_CLASS}`}
      id="main"
    >
      <DockClear extra="2rem" />
      <span className="sr-only">Loading</span>
      <div className={CONTAINER_CLASS}>
        <Opening member={member} />
        <div className={HOME.chapters}>
          {member ? null : <Manifesto />}
          <Diary member={member} />
          <Watch member={member} />
          <Canon member={member} />
          <Reviews member={member} />
          <Lists member={member} />
          <Members member={member} />
          {member ? null : <Join />}
        </div>
      </div>
    </main>
  );
}
