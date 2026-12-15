"use client";

import type { ReactNode } from "react";

/** One episode of a season. */
export function EpisodeItem({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <li className={className}>
      {children}
    </li>
  );
}
