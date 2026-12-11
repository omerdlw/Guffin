"use client";

import type { JSX } from "react";
import { formatReleaseDay } from "@/lib/format";
import {
  CAPTION_CLASS,
  type FreshEpisode,
  type HomeTitle,
  POSTER_SIZES,
  type ReturningShow,
} from "./model";
import { Shelf, TitlePoster } from "./parts";

export const NEW_CHIP =
  "absolute top-2 right-2 z-10 rounded-full bg-content px-2 py-0.5 text-caption font-semibold tracking-label text-surface uppercase";

export function FreshCaption({
  episode,
}: {
  episode: FreshEpisode;
}): JSX.Element {
  return (
    <span className="flex min-w-0 flex-col gap-0.5">
      <span className={CAPTION_CLASS}>
        <span className="truncate text-content">
          S{episode.season} · E{episode.episode} ·{" "}
          <time dateTime={episode.airDate}>
            {formatReleaseDay(episode.airDate)}
          </time>
        </span>
      </span>
      {episode.name ? (
        <span className={CAPTION_CLASS}>
          <span className="truncate">{episode.name}</span>
        </span>
      ) : null}
    </span>
  );
}

export const WHAT: Record<
  ReturningShow["kind"],
  (show: ReturningShow) => string
> = {
  premiere: () => "Series premiere",
  return: (show) => `Returns with E${show.episode}`,
  season: (show) => `Season ${show.season} premiere`,
};

export function ReturningCaption({
  show,
}: {
  show: ReturningShow;
}): JSX.Element {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <time
        className="truncate font-zuume text-figure text-content uppercase tabular-nums"
        dateTime={show.airDate}
      >
        {formatReleaseDay(show.airDate)}
      </time>
      <span className="truncate text-footnote font-medium text-content-tertiary">
        {WHAT[show.kind](show)}
      </span>
    </span>
  );
}

/** A plain shelf of series posters. */
export function HomeSeriesShelf({
  text,
  title,
  titles,
}: {
  text?: string;
  title: string;
  titles: HomeTitle[];
}): JSX.Element | null {
  if (titles.length < 4) return null;
  return (
    <Shelf text={text} title={title}>
      {titles.map((entry) => (
        <TitlePoster key={entry.id} sizes={POSTER_SIZES} title={entry} />
      ))}
    </Shelf>
  );
}
