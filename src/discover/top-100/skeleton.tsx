import type { JSX } from "react";

export function TunnelSkeleton(): JSX.Element {
  return (
    <main
      id="main"
      aria-busy="true"
      aria-label="Loading the Top 100"
      className="ui-scene relative h-dvh overflow-hidden bg-surface"
      data-cinematic
    />
  );
}
