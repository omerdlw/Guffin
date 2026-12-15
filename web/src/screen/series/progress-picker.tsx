"use client";

import { type JSX, useState } from "react";
import { cn, RADIUS } from "@/design/tokens";
import { tmdbImageUrl } from "@/lib/tmdb";
import type { ProgressRequest, SeasonCard } from "./log-model";
import { type Cursor, isWatched } from "./progress";
import { Button } from "@/design/primitives/button";
import { Icon } from "@/design/primitives/icon";
import { MediaCard } from "@/design/primitives/media-card";

const GRID = "grid grid-cols-3 gap-2";
const VIEWPORT = "max-h-80 overflow-y-auto scrollbar-none";

/** Is this episode watched, or about to be if `selection` is saved? */
function covered(
  cursor: Cursor,
  selection: ProgressRequest | null,
  season: number,
  episode: number,
): boolean {
  const watched = isWatched(cursor, season, episode);
  if (!selection) return watched;
  switch (selection.kind) {
    case "series":
      return true;
    case "season":
      return watched || season <= selection.season;
    case "episode":
      return (
        watched ||
        season < selection.season ||
        (season === selection.season && episode <= selection.episode)
      );
    case "unmark":
      return (
        watched &&
        (season < selection.season ||
          (season === selection.season && episode < selection.episode))
      );
  }
}

function Tile({
  checked,
  label,
  onClick,
  picked,
  still,
  sub,
}: {
  checked: boolean;
  label: string;
  onClick: () => void;
  picked: boolean;
  still: string | null;
  sub?: string;
}): JSX.Element {
  return (
    <li className="min-w-0">
      <MediaCard
        aspect="video"
        aria-pressed={picked}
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
                className="pointer-events-none absolute top-1.5 right-1.5 text-content"
                icon="solar:check-bold"
                size={18}
              />
            ) : null}
            {picked ? (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 rounded-[inherit] ring-2 ring-content ring-inset"
              />
            ) : null}
          </>
        }
        radius={RADIUS.card}
        tooltip={label}
      />
    </li>
  );
}

/**
 * Season cards; a season opens into its episode cards. Choosing a card says
 * "watched through here" and everything before it is marked with it.
 */
export function ProgressPicker({
  cursor,
  onSelect,
  seasons,
  selection,
  start = null,
}: {
  cursor: Cursor;
  onSelect: (selection: ProgressRequest | null) => void;
  seasons: readonly SeasonCard[];
  selection: ProgressRequest | null;
  /** Open straight into this season (the season page). */
  start?: number | null;
}): JSX.Element | null {
  const [open, setOpen] = useState<number | null>(start);
  const toggle = (next: ProgressRequest) =>
    onSelect(JSON.stringify(selection) === JSON.stringify(next) ? null : next);

  const current = seasons.find((entry) => entry.season === open) ?? null;

  if (current) {
    const watchedHere = current.episodes.some((episode) =>
      isWatched(cursor, current.season, episode.number),
    );
    return (
      <div className="flex w-full flex-col gap-3 p-3">
        <div className="flex items-center gap-2">
          {start === null ? (
            <Button
              aria-label="Back to seasons"
              icon
              intent="neutral"
              onClick={() => setOpen(null)}
              shape="pill"
              size="sm"
            >
              <Icon icon="solar:alt-arrow-left-linear" size={16} />
            </Button>
          ) : null}
          <span className="min-w-0 flex-1 truncate text-body font-semibold text-content">
            {current.name}
          </span>
          {watchedHere ? (
            <Button
              intent={selection?.kind === "unmark" ? "accent" : "neutral"}
              onClick={() =>
                toggle({
                  episode: current.episodes[0]!.number,
                  kind: "unmark",
                  season: current.season,
                })
              }
              shape="pill"
              size="sm"
            >
              Unwatch
            </Button>
          ) : null}
          <Button
            intent={
              selection?.kind === "season" &&
              selection.season === current.season
                ? "accent"
                : "neutral"
            }
            onClick={() => toggle({ kind: "season", season: current.season })}
            shape="pill"
            size="sm"
          >
            Whole season
          </Button>
        </div>
        <div className={VIEWPORT}>
          <ul className={GRID}>
            {current.episodes.map((episode) => (
              <Tile
                checked={covered(
                  cursor,
                  selection,
                  current.season,
                  episode.number,
                )}
                key={episode.number}
                label={`Episode ${episode.number}`}
                onClick={() =>
                  toggle({
                    episode: episode.number,
                    kind: "episode",
                    season: current.season,
                  })
                }
                picked={
                  selection?.kind === "episode" &&
                  selection.season === current.season &&
                  selection.episode === episode.number
                }
                still={episode.still}
                sub={episode.name}
              />
            ))}
          </ul>
        </div>
      </div>
    );
  }

  if (seasons.length === 0) return null;
  return (
    <div className="flex w-full flex-col gap-3 p-3">
      <div className="flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-semibold text-content">
          Watched through
        </span>
        <Button
          intent={selection?.kind === "series" ? "accent" : "neutral"}
          onClick={() => toggle({ kind: "series" })}
          shape="pill"
          size="sm"
        >
          All seasons
        </Button>
      </div>
      <div className={VIEWPORT}>
        <ul className={GRID}>
          {seasons.map((season) => {
            const watched = season.episodes.filter((episode) =>
              covered(cursor, selection, season.season, episode.number),
            ).length;
            const done = watched === season.episodes.length;
            return (
              <Tile
                checked={done}
                key={season.season}
                label={season.name}
                onClick={() => setOpen(season.season)}
                picked={
                  (selection?.kind === "season" &&
                    selection.season === season.season) ||
                  (selection?.kind === "episode" &&
                    selection.season === season.season)
                }
                still={season.still}
                sub={`${watched} / ${season.episodes.length} watched`}
              />
            );
          })}
        </ul>
      </div>
    </div>
  );
}
