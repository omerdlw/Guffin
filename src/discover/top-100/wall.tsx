"use client";

import type { JSX } from "react";
import { useDockActionClass } from "@omerdlw/base-framework/dock";
import { SPOTLIGHT } from "@/discover/top-100/classes";
import { tmdbImageUrl } from "@/lib/tmdb";
import { movieHref } from "@/lib/site";
import type { CanonFilm } from "./model";
import { ActionIcon, ActionLabel } from "@/design/dock/action";
import { Button, Link } from "@/design/primitives/button";
import { DockAction } from "@/design/dock/surface";
import { DockClear } from "@/design/dock/control";
import { Icon } from "@/design/primitives/icon";
import { Image } from "@/design/primitives/image";
import { Toggle } from "@/design/primitives/toggle";
import { cn } from "@/design/tokens";

export function WallAction({
  disabled,
  listed,
  onOpen,
  onToggle,
  seen,
  title,
}: {
  disabled: boolean;
  listed: boolean;
  onOpen: () => void;
  onToggle: (kind: "watched" | "watchlist") => void;
  seen: boolean;
  title: string;
}): JSX.Element {
  const actionClass = useDockActionClass();
  return (
    <DockAction>
      <div className="flex w-full gap-2">
        <Toggle
          pressed={seen}
          className={actionClass({
            className: "min-w-0 flex-1",
            isActive: seen,
          })}
          disabled={disabled}
          onClick={() => onToggle("watched")}
        >
          <ActionIcon icon={seen ? "solar:check-bold" : "solar:eye-bold"} />
          <ActionLabel>{seen ? "Watched" : "Mark watched"}</ActionLabel>
        </Toggle>
        {seen ? null : (
          <Toggle
            pressed={listed}
            className={actionClass({
              className: "min-w-0 flex-1",
              isActive: listed,
            })}
            disabled={disabled}
            onClick={() => onToggle("watchlist")}
          >
            <ActionIcon
              icon={listed ? "solar:bookmark-bold" : "solar:bookmark-linear"}
            />
            <ActionLabel>{listed ? "Saved" : "Watchlist"}</ActionLabel>
          </Toggle>
        )}
        <Button
          aria-label={`Open ${title}`}
          className={actionClass({ className: "w-12 shrink-0 px-0" })}
          onClick={onOpen}
          type="button"
        >
          <Icon icon="solar:arrow-right-up-linear" size={16} />
        </Button>
      </div>
    </DockAction>
  );
}

export function PlainWall({
  films,
  watched,
}: {
  films: CanonFilm[];
  watched: ReadonlySet<number>;
}): JSX.Element {
  return (
    <div
      className={`fixed inset-0 overflow-y-auto px-4 pt-10 ${SPOTLIGHT.wall} sm:px-8`}
    >
      <DockClear extra="3rem" />
      <ol className={`grid ${SPOTLIGHT.grid} gap-3`}>
        {films.map((entry) => {
          const src = tmdbImageUrl("poster", entry.posterPath, "w185");
          return (
            <li key={entry.id}>
              <Link
                className={cn(
                  "ui-fade block overflow-hidden",
                  watched.has(entry.id)
                    ? "opacity-100"
                    : "opacity-70 hover:opacity-100",
                )}
                href={movieHref(entry.id)}
              >
                <Image
                  alt={`No. ${entry.rank}: ${entry.title}`}
                  src={src}
                  wrapperClassName="aspect-poster h-auto"
                />
              </Link>
            </li>
          );
        })}
      </ol>
    </div>
  );
}
