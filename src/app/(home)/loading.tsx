import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { HomeSkeleton } from "@/discover/home/skeleton";

export default function HomeLoading(): JSX.Element {
  return (
    <RouteLoading>
      <HomeSkeleton />
    </RouteLoading>
  );
}
