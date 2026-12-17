"use client";

import type { JSX } from "react";
import { type Aired, ringState } from "./progress";
import { useStoredSeriesLog } from "./log-state";
import { ProgressIcon } from "@/design/dock/progress-icon";

/** Dock icon: the poster, ringed with watch progress once there is some. */
export function SeriesDockIcon({
  aired,
  poster,
  seriesId,
}: {
  aired?: readonly Aired[];
  poster: string;
  seriesId: number;
}): JSX.Element {
  const log = useStoredSeriesLog(seriesId);
  let ring: { done: boolean; percent: number } | null = null;
  if (log) {
    if (aired) ring = ringState(aired, log.cursor);
    else if (log.airedTotal > 0 && log.watchedCount > 0)
      ring = {
        done: log.completed,
        percent: Math.floor((log.watchedCount / log.airedTotal) * 100),
      };
  }
  if (!ring)
    return (
      <div
        className="size-12 shrink-0 rounded-tile bg-cover bg-center bg-no-repeat"
        style={{ backgroundImage: `url("${poster}")` }}
      />
    );
  return <ProgressIcon done={ring.done} percent={ring.percent} src={poster} />;
}
