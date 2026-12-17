import type { JSX } from "react";
import { range, SKELETON } from "@/design/primitives/skeleton";

const POSTER_STACK_SLOTS = 5;

export function PosterStackSkeleton(): JSX.Element {
  return (
    <div className="flex w-full rounded-thumb">
      {range(POSTER_STACK_SLOTS).map((slot) => (
        <div
          className={`${SKELETON.solid} relative aspect-poster w-[28%] shrink-0 rounded-thumb not-first:ml-[-10%]`}
          key={slot}
          style={{ zIndex: POSTER_STACK_SLOTS - slot }}
        >
          <span className="absolute inset-0 rounded-[inherit] ring-1 ring-border-strong ring-inset" />
        </div>
      ))}
    </div>
  );
}
