"use client";

import type { JSX } from "react";
import { cn, Icon } from "@/design";
import { TONE } from "@/design/tokens";
import { COLLECTION_ICONS } from "@/screen/movie/model";
import { RatingStars } from "@/social/reviews/rating";
import { useSeriesLog } from "./log-state";
import { isWatched } from "./progress";

/** Read-only mark for a season card: watched check and the season's score. */
export function SeasonBadge({
  last,
  season,
}: {
  last: number;
  season: number;
}): JSX.Element | null {
  const { log } = useSeriesLog();
  const watched = last > 0 && isWatched(log.cursor, season, last);
  const rating = log.ratings.season[season] ?? null;
  if (!watched && rating === null) return null;
  return (
    <span className="pointer-events-none absolute top-2 right-2 flex items-center gap-1.5 rounded-full bg-surface/70 px-2 py-1 text-content">
      {rating === null ? null : <RatingStars rating={rating} size={11} />}
      {watched ? (
        <Icon
          aria-label="Watched"
          icon={COLLECTION_ICONS.watched.on}
          size={14}
        />
      ) : null}
    </span>
  );
}

/** Corner toggle on an episode still: logs it as watched, or unmarks it. */
export function EpisodeMark({
  episode,
  name,
  season,
}: {
  episode: number;
  name: string;
  season: number;
}): JSX.Element {
  const { busy, isLoaded, log, mark, ready } = useSeriesLog();
  const watched = isWatched(log.cursor, season, episode);
  const label = watched
    ? `Unmark ${name} as watched`
    : `Mark ${name} as watched`;

  return (
    <span className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center">
      <button
        aria-label={label}
        aria-pressed={watched}
        className={cn(
          TONE.arrows,
          "pointer-events-auto flex h-11 cursor-pointer items-center justify-center gap-2 px-5 type-control font-medium ui-fade disabled:cursor-default disabled:opacity-60",
          !watched && "text-content/80",
        )}
        disabled={!ready || !isLoaded || busy}
        onClick={() =>
          void mark(
            watched
              ? { episode, kind: "unmark", season }
              : { episode, kind: "episode", season },
          )
        }
        type="button"
      >
        <Icon
          icon={
            watched ? COLLECTION_ICONS.watched.on : COLLECTION_ICONS.watched.off
          }
          size={20}
        />
        {watched ? "Watched" : "Mark as watched"}
      </button>
    </span>
  );
}
