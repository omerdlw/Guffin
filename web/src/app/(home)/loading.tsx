import type { JSX } from "react";
import { RouteLoading } from "@/ui";
import { HomeSkeleton } from "@/features/home/components/skeleton";

export default function HomeLoading(): JSX.Element {
  return (
    <RouteLoading>
      <HomeSkeleton />
    </RouteLoading>
  );
}
