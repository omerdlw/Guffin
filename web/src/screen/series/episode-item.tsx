"use client";

import type { ReactNode } from "react";
import { useArrival } from "@/motion/choreography/arrival";

/**
 * One episode of a season. While its pieces are still coming in it is marked
 * `data-arriving`, so a pointer resting on its still does not cut the
 * entrance short with a hover.
 */
export function EpisodeItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  const arrival = useArrival();
  return (
    <li className={className} ref={arrival}>
      {children}
    </li>
  );
}
