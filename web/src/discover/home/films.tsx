"use client";

import { type JSX, useState } from "react";
import { DockLink, Icon, Segmented } from "@/design";
import { HOME, RADIUS, TONE } from "@/design/tokens";
import { AvatarStack } from "@/social/follows/social-proof";
import { formatCompact, formatReleaseDay } from "@/lib/format";
import { TOP_100_HREF, titleHref } from "@/lib/site";
import {
  CANON_LIMIT,
  CAPTION_CLASS,
  type HomeTitle,
  type Member,
  POPULAR_LIMIT,
  type PopularTitle,
  type RatedTitle,
  type RisingTitle,
  type ShowingFilm,
} from "./model";
import { HomeCount, HomePart, HomeSection, HomeSwap } from "./theme";
import { Chapter, TitleName, TitlePoster, useSlideCue } from "./parts";

type WatchShelf =
  "popular" | "rising" | "theatres" | "soon" | "trending" | "top";

/** The two series-only shelves need enough titles to fill a grid. */
const EXTRA_MIN = 4;

const WATCH_GRID =
  "grid grid-cols-3 gap-x-3 gap-y-8 sm:grid-cols-4 sm:gap-x-4 lg:grid-cols-6";
const WATCH_SIZES = "(min-width: 1024px) 15vw, (min-width: 640px) 22vw, 30vw";

const toAvatarPeople = (members: Member[]) =>
  members.map((member) => ({ ...member, id: member.username }));

function PopularCaption({ film }: { film: PopularTitle }): JSX.Element {
  return (
    <span className={CAPTION_CLASS}>
      {film.faces.length > 0 ? (
        <AvatarStack
          people={toAvatarPeople(film.faces.slice(0, 3))}
          round
          size={16}
        />
      ) : (
        <Icon icon="solar:eye-bold" size={12} />
      )}
      <span className="truncate">{formatCompact(film.members)}</span>
      {film.rating ? (
        <span className="ml-auto inline-flex shrink-0 items-center gap-0.5">
          <Icon className="text-rated" icon="solar:star-bold" size={11} />
          {film.rating.toFixed(1)}
        </span>
      ) : null}
    </span>
  );
}

function RisingCaption({ film }: { film: RisingTitle }): JSX.Element {
  return (
    <span className={CAPTION_CLASS}>
      <Icon icon="solar:eye-bold" size={12} />
      <span className="truncate">
        {formatCompact(film.week)} watching this week
      </span>
    </span>
  );
}

function Ticket({
  film,
  shelf,
}: {
  film: ShowingFilm;
  shelf: WatchShelf;
}): JSX.Element {
  const date = film.releaseDate ? formatReleaseDay(film.releaseDate) : null;
  const waiting = film.waiting > 0 ? formatCompact(film.waiting) : null;
  const big = date ?? waiting ?? "Now";
  const small =
    shelf === "theatres"
      ? "In theatres"
      : waiting
        ? `${waiting} want to see`
        : "Release day";

  return (
    <span className="flex min-w-0 flex-col gap-1">
      <span className="truncate font-zuume text-figure text-content uppercase tabular-nums">
        {big}
      </span>
      <span className="truncate text-footnote font-medium text-content-tertiary">
        {small}
      </span>
    </span>
  );
}

export function HomeWatch({
  number,
  popular,
  rising,
  soon,
  theatres,
  top = [],
  trending = [],
}: {
  number?: number;
  popular: PopularTitle[];
  rising: RisingTitle[];
  soon: ShowingFilm[];
  theatres: ShowingFilm[];
  top?: HomeTitle[];
  trending?: HomeTitle[];
}): JSX.Element | null {
  const films = {
    popular,
    rising,
    soon,
    theatres,
    top: top.length >= EXTRA_MIN ? top : [],
    trending: trending.length >= EXTRA_MIN ? trending : [],
  };
  const shelves = [
    { key: "popular" as const, label: "Popular" },
    { key: "rising" as const, label: "Rising" },
    { key: "theatres" as const, label: "In theatres" },
    { key: "soon" as const, label: "Coming soon" },
    { key: "trending" as const, label: "Trending" },
    { key: "top" as const, label: "Worth the binge" },
  ].filter((entry) => films[entry.key].length > 0);
  const [shelf, setShelf] = useState<WatchShelf>(shelves[0]?.key ?? "popular");
  const current = shelves.find((entry) => entry.key === shelf) ?? shelves[0];
  const cue = useSlideCue(current ? shelves.indexOf(current) : 0);
  if (!current) return null;

  return (
    <HomeSection className="flex w-full flex-col" cue="watch">
      <Chapter
        actions={
          shelves.length > 1 ? (
            <Segmented
              ariaLabel="Titles to watch"
              items={shelves}
              onChange={setShelf}
              value={current.key}
            />
          ) : null
        }
        chapter="watch"
        number={number}
      />
      <HomeSwap cue={cue} id={current.key}>
        <ul className={WATCH_GRID}>
          {current.key === "popular"
            ? popular.slice(0, POPULAR_LIMIT).map((film, index) => (
                <HomePart
                  as="li"
                  index={index}
                  key={`${film.media}:${film.id}`}
                  name="card"
                >
                  <TitlePoster
                    caption={<PopularCaption film={film} />}
                    radius={RADIUS.card}
                    sizes={WATCH_SIZES}
                    title={film}
                  />
                </HomePart>
              ))
            : current.key === "rising"
              ? rising.slice(0, POPULAR_LIMIT).map((film, index) => (
                  <HomePart
                    as="li"
                    index={index}
                    key={`${film.media}:${film.id}`}
                    name="card"
                  >
                    <TitlePoster
                      caption={<RisingCaption film={film} />}
                      radius={RADIUS.card}
                      sizes={WATCH_SIZES}
                      title={film}
                    />
                  </HomePart>
                ))
              : current.key === "trending" || current.key === "top"
                ? (current.key === "trending" ? trending : top)
                    .slice(0, POPULAR_LIMIT)
                    .map((film, index) => (
                      <HomePart
                        as="li"
                        index={index}
                        key={`${film.media}:${film.id}`}
                        name="card"
                      >
                        <TitlePoster
                          radius={RADIUS.card}
                          sizes={WATCH_SIZES}
                          title={film}
                        />
                      </HomePart>
                    ))
                : (current.key === "theatres" ? theatres : soon)
                    .slice(0, POPULAR_LIMIT)
                    .map((film, index) => (
                      <HomePart as="li" index={index} key={film.id} name="card">
                        <TitlePoster
                          caption={<Ticket film={film} shelf={current.key} />}
                          radius={RADIUS.card}
                          sizes={WATCH_SIZES}
                          title={film}
                        />
                      </HomePart>
                    ))}
        </ul>
      </HomeSwap>
    </HomeSection>
  );
}

function Score({
  className,
  film,
}: {
  className: string;
  film: RatedTitle;
}): JSX.Element {
  return (
    <span className="flex shrink-0 items-center gap-1.5">
      <HomeCount
        className={`font-zuume text-content tabular-nums ${className}`}
        format={(value) => value.toFixed(2)}
        part="figure"
        value={film.rating}
      />
      <Icon className="text-rated" icon="solar:star-bold" size={14} />
    </span>
  );
}

function Crown({ film }: { film: RatedTitle }): JSX.Element {
  return (
    <HomePart className="flex min-w-0 items-end gap-8 sm:gap-14" name="crown">
      <div className="w-36 shrink-0 sm:w-44 lg:w-52">
        <TitlePoster
          radius={RADIUS.card}
          sizes="(min-width: 1024px) 208px, 176px"
          title={film}
        />
      </div>
      <div className="flex min-w-0 flex-col items-start gap-3">
        <span className={`${TONE.label} text-accent`}>No. 1 with members</span>
        <DockLink
          className="line-clamp-3 text-heading font-semibold text-balance text-content underline decoration-transparent underline-offset-2 hover:decoration-current"
          href={titleHref(film.media, film.id)}
        >
          {film.title}
        </DockLink>
        <span className="text-footnote text-content-tertiary tabular-nums">
          {[film.year, `${formatCompact(film.ratings)} ratings`]
            .filter(Boolean)
            .join(" · ")}
        </span>
        <span className="mt-3">
          <Score className="text-display-md" film={film} />
        </span>
      </div>
    </HomePart>
  );
}

function Rank({
  film,
  index,
}: {
  film: RatedTitle;
  index: number;
}): JSX.Element {
  return (
    <HomePart
      as="li"
      className={`grid ${HOME.rankRow} items-center gap-x-4 py-3.5`}
      index={index}
      name="rank"
    >
      <span className="text-right font-zuume text-figure text-content-quaternary tabular-nums">
        {index + 1}
      </span>
      <TitlePoster radius={RADIUS.thumb} sizes="48px" title={film} />
      <div className="flex min-w-0 flex-col gap-1">
        <TitleName className="text-callout" title={film} />
        <span className="text-footnote text-content-tertiary tabular-nums">
          {formatCompact(film.ratings)} ratings
        </span>
      </div>
      <Score className="text-figure" film={film} />
    </HomePart>
  );
}

export function HomeCanon({
  films,
  number,
}: {
  films: RatedTitle[];
  number?: number;
}): JSX.Element | null {
  if (films.length === 0) return null;
  const [crown, ...rest] = films.slice(0, CANON_LIMIT);

  return (
    <HomeSection className="flex w-full flex-col" cue="canon">
      <Chapter
        actions={
          <DockLink
            className="inline-flex items-center gap-1.5"
            href={TOP_100_HREF}
            variant="label"
          >
            The top 100
            <Icon icon="solar:alt-arrow-right-linear" size={14} />
          </DockLink>
        }
        chapter="rate"
        number={number}
      />
      <div
        className={`grid grid-cols-1 items-center gap-x-16 gap-y-10 ${HOME.canonGrid}`}
      >
        <Crown film={crown!} />
        <ol
          className={`flex flex-col divide-y ${TONE.rules} border-y border-border`}
        >
          {rest.map((film, index) => (
            <Rank
              film={film}
              index={index + 1}
              key={`${film.media}:${film.id}`}
            />
          ))}
        </ol>
      </div>
    </HomeSection>
  );
}
