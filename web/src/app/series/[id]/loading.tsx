import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { SeriesSkeleton } from "@/screen/series/skeleton";

export default function SeriesLoading(): JSX.Element {
  return (
    <RouteLoading>
      <SeriesSkeleton />
    </RouteLoading>
  );
}
