"use client";

import type { JSX } from "react";
import { cn, RADIUS } from "@/design/tokens";
import { tmdbImageUrl } from "@/lib/tmdb";
import { episodeKey, type SeasonCard, type SeriesLog } from "./log-model";
import { type Cursor, isWatched } from "./progress";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";
import { SURFACE_SCROLL, SurfacePart } from "@/design/dock/surface";

/*
 * Three to a row and a short last row centred, so the grid stays symmetric
 * about the card's middle whatever the count.
 */
const GRID = "flex flex-wrap justify-center gap-2";
const CELL = "min-w-0 basis-[calc((100%-1rem)/3)]";

type Ratings = SeriesLog["ratings"];

/*
 * Your own score, in the corner across from the check, so a glance down the
 * grid reads both: what you have seen, and what you thought of it.
 */
function Score({ value }: { value: number }): JSX.Element {
  const shown = value.toFixed(1);
  return (
    <span
      aria-label={`Rated ${shown} of 5`}
      className="pointer-events-none absolute top-1.5 inset-s-1.5 flex items-center gap-0.5 rounded-full bg-surface/75 py-0.5 ps-1 pe-1.5 text-caption font-semibold text-content tabular-nums"
      role="img"
    >
      <Icon className="shrink-0 text-rated" icon="solar:star-bold" size={12} />
      {shown}
    </span>
  );
}

function Tile({
  checked,
  index,
  label,
  onClick,
  rating,
  still,
  sub,
}: {
  checked: boolean;
  index: number;
  label: string;
  onClick: () => void;
  rating: number | undefined;
  still: string | null;
  sub?: string;
}): JSX.Element {
  return (
    <SurfacePart as="li" className={CELL} index={index} name="row">
      <MediaCard
        aspect="video"
        fallbackIcon="solar:tv-bold"
        image={{
          sizes: "180px",
          src: tmdbImageUrl("backdrop", still, "w300"),
        }}
        label={label}
        onClick={onClick}
        overlay={
          <>
            <div
              aria-hidden="true"
              className={cn(
                "pointer-events-none absolute inset-0",
                checked ? "bg-surface/55" : "bg-surface/20",
              )}
            />
            <div className="pointer-events-none absolute inset-x-0 bottom-0 flex flex-col gap-0.5 bg-linear-to-t from-surface/85 to-transparent p-2 pt-6 text-left">
              <span className="truncate text-footnote font-semibold text-content tabular-nums">
                {label}
              </span>
              {sub ? (
                <span className="truncate text-caption text-content/80 tabular-nums">
                  {sub}
                </span>
              ) : null}
            </div>
            {checked ? (
              <Icon
                aria-label="Watched"
                className="pointer-events-none absolute top-1.5 inset-e-1.5 text-content"
                icon="solar:check-bold"
                size={18}
              />
            ) : null}
            {rating === undefined ? null : <Score value={rating} />}
          </>
        }
        radius={RADIUS.card}
        tooltip={label}
      />
    </SurfacePart>
  );
}

export function watchedIn(cursor: Cursor, card: SeasonCard): number {
  return card.episodes.filter((episode) =>
    isWatched(cursor, card.season, episode.number),
  ).length;
}

/** The first step: every season, with how much of it has been seen. */
export function SeasonGrid({
  cursor,
  onOpen,
  ratings,
  seasons,
}: {
  cursor: Cursor;
  onOpen: (season: SeasonCard) => void;
  ratings: Ratings;
  seasons: readonly SeasonCard[];
}): JSX.Element {
  return (
    <div className={cn(SURFACE_SCROLL, "max-h-scroll-lg")}>
      <ul className={GRID}>
        {seasons.map((season, index) => {
          const watched = watchedIn(cursor, season);
          return (
            <Tile
              checked={watched === season.episodes.length}
              index={index}
              key={season.season}
              label={season.name}
              onClick={() => onOpen(season)}
              rating={ratings.season[season.season]}
              still={season.still}
              sub={`${watched} of ${season.episodes.length} watched`}
            />
          );
        })}
      </ul>
    </div>
  );
}

/** The second step: one season's episodes; a pick means "watched through here". */
export function EpisodeGrid({
  card,
  cursor,
  onPick,
  ratings,
}: {
  card: SeasonCard;
  cursor: Cursor;
  ratings: Ratings;
  onPick: (episode: number) => void;
}): JSX.Element {
  return (
    <div className={cn(SURFACE_SCROLL, "max-h-scroll-lg")}>
      <ul className={GRID}>
        {card.episodes.map((episode, index) => (
          <Tile
            checked={isWatched(cursor, card.season, episode.number)}
            index={index}
            key={episode.number}
            label={`Episode ${episode.number}`}
            onClick={() => onPick(episode.number)}
            rating={ratings.episode[episodeKey(card.season, episode.number)]}
            still={episode.still}
            sub={episode.name}
          />
        ))}
      </ul>
    </div>
  );
}
