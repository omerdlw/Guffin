"use client";

import { type JSX, useEffect, useState } from "react";
import {
  useDockActions,
  useDockRegistration,
} from "@omerdlw/base-framework/dock";
import { tmdbImageUrl } from "@/lib/tmdb";
import { HOME_MODE_COOKIE, type Feature, type HomeMode } from "./model";
import { DockAction } from "@/design/dock/surface";
import { Segmented } from "@/design/primitives/segmented";

const MODES = [
  { icon: "solar:clapperboard-play-bold", key: "movies", label: "Movies" },
  { icon: "solar:tv-bold", key: "series", label: "Series" },
] as const satisfies readonly { icon: string; key: HomeMode; label: string }[];

const YEAR_SECONDS = 60 * 60 * 24 * 365;

const FALLBACK_ICON = "solar:clapperboard-play-bold";

const BLURB: Record<HomeMode, string> = {
  movies: "Films in theatres, trailers and what members love",
  series: "New episodes, returning shows and what to binge",
};

/** Remembers the last half of home the viewer was in. */
function remember(mode: HomeMode): void {
  document.cookie = `${HOME_MODE_COOKIE}=${mode}; path=/; max-age=${YEAR_SECONDS}; samesite=lax`;
}

const SETTLE_MS = 220;

/**
 * Follows a flag but lets a quick flip pass unnoticed, so the dock does not
 * redraw twice while the page is still restoring its scroll position.
 */
function useSettled(value: boolean): boolean {
  const [settled, setSettled] = useState(value);
  useEffect(() => {
    if (settled === value) return;
    const timer = setTimeout(() => setSettled(value), SETTLE_MS);
    return () => clearTimeout(timer);
  }, [settled, value]);
  return settled;
}

/**
 * The dock on home: a switch between the movie page and the series page,
 * wearing the title of the reel while the reel is on screen.
 */
export function HomeDock({
  film,
  mode,
  shown,
}: {
  film: Feature | null;
  mode: HomeMode;
  shown: boolean;
}): null {
  const { navigate } = useDockActions();
  const settled = useSettled(shown);

  const lead = settled ? film : null;
  const title = lead?.title ?? null;
  const poster = lead?.posterPath ?? null;
  const facts = lead
    ? [lead.year, ...lead.genres].filter(Boolean).join(" · ")
    : "";

  const config = {
    action: (
      <DockAction>
        <Segmented
          ariaLabel="Movies or series"
          className="h-control-md"
          items={MODES}
          onChange={(next: HomeMode) => {
            if (next === mode) return;
            remember(next);
            void navigate(`/?m=${next}`);
          }}
          value={mode}
          width="fill"
        />
      </DockAction>
    ),
    description: title ? facts || undefined : BLURB[mode],
    icon: (title && tmdbImageUrl("poster", poster, "w185")) || FALLBACK_ICON,
    path: "/",
    title: title ?? (mode === "series" ? "Series" : "Movies"),
  };

  useDockRegistration(config);
  return null;
}

export function ModeDock({ mode }: { mode: HomeMode }): JSX.Element {
  return <HomeDock film={null} mode={mode} shown={false} />;
}
