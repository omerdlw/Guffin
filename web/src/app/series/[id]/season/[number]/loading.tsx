import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { SeasonSkeleton } from "@/screen/series/skeleton";

export default function SeasonLoading(): JSX.Element {
  return (
    <RouteLoading>
      <SeasonSkeleton />
    </RouteLoading>
  );
}
