import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { ExploreSkeleton } from "@/discover/explore/skeleton";

export default function Loading(): JSX.Element {
  return (
    <RouteLoading>
      <ExploreSkeleton />
    </RouteLoading>
  );
}
