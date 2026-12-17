import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { TunnelSkeleton } from "@/discover/top-100/skeleton";

export default function Loading(): JSX.Element {
  return (
    <RouteLoading>
      <TunnelSkeleton />
    </RouteLoading>
  );
}
