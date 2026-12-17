"use client";

import type { JSX } from "react";
import { cn, TONE } from "@/design/tokens";
import { DetailPart } from "@/screen/detail/theme";
import { COLLECTION_ICONS } from "@/screen/movie/model";
import { RatingStars } from "@/social/reviews/rating";
import { useSeriesLog } from "./log-state";
import { isWatched } from "./progress";
import { Icon } from "@/design/primitives/icon";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Toggle } from "@/design/primitives/toggle";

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
    <DetailPart
      as="span"
      className="pointer-events-none absolute inset-0 z-10 flex items-center justify-center"
      name="stamp"
    >
      <Toggle
        aria-label={label}
        pressed={watched}
        className={cn(
          TONE.arrows,
          "pointer-events-auto flex h-11 cursor-pointer items-center justify-center gap-2 px-5 text-body font-medium ui-fade disabled:cursor-default disabled:opacity-60",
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
      >
        <ActionIcon
          icon={
            watched ? COLLECTION_ICONS.watched.on : COLLECTION_ICONS.watched.off
          }
          size={20}
        />
        <ActionLabel>{watched ? "Watched" : "Mark as watched"}</ActionLabel>
      </Toggle>
    </DetailPart>
  );
}
