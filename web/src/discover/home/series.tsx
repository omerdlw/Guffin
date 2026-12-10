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

const NEW_CHIP =
  "absolute top-2 right-2 z-10 rounded-full bg-content px-2 py-0.5 type-micro font-semibold tracking-label text-surface uppercase";

function FreshCaption({ episode }: { episode: FreshEpisode }): JSX.Element {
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

/** Episodes that aired this week, the ones you follow first. */
export function HomeFresh({
  episodes,
}: {
  episodes: FreshEpisode[];
}): JSX.Element | null {
  if (episodes.length < 3) return null;
  return (
    <Shelf
      text="Episodes that aired in the last week. The shows you are watching come first."
      title="Fresh episodes"
    >
      {episodes.map((episode) => (
        <TitlePoster
          caption={<FreshCaption episode={episode} />}
          detail={`S${episode.season} E${episode.episode}`}
          key={episode.id}
          overlay={
            episode.following ? <span className={NEW_CHIP}>New</span> : null
          }
          sizes={POSTER_SIZES}
          title={episode}
        />
      ))}
    </Shelf>
  );
}

const WHAT: Record<ReturningShow["kind"], (show: ReturningShow) => string> = {
  premiere: () => "Series premiere",
  return: (show) => `Returns with E${show.episode}`,
  season: (show) => `Season ${show.season} premiere`,
};

function ReturningCaption({ show }: { show: ReturningShow }): JSX.Element {
  return (
    <span className="flex min-w-0 flex-col gap-1">
      <time
        className="truncate font-zuume type-display-xs leading-none font-bold text-content uppercase tabular-nums"
        dateTime={show.airDate}
      >
        {formatReleaseDay(show.airDate)}
      </time>
      <span className="truncate type-meta font-medium text-content-tertiary">
        {WHAT[show.kind](show)}
      </span>
    </span>
  );
}

/** New seasons, premieres and returns that have a date on the calendar. */
export function HomeReturning({
  shows,
}: {
  shows: ReturningShow[];
}): JSX.Element | null {
  if (shows.length < 3) return null;
  return (
    <Shelf
      text="Shows with a new season or a premiere on the calendar, soonest first."
      title="Coming back"
    >
      {shows.map((show) => (
        <TitlePoster
          caption={<ReturningCaption show={show} />}
          detail={WHAT[show.kind](show)}
          key={show.id}
          sizes={POSTER_SIZES}
          title={show}
        />
      ))}
    </Shelf>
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
