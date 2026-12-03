import type { JSX } from "react";
import { RouteLoading } from "@/ui";
import { TunnelSkeleton } from "@/features/spotlights/components/skeleton";

export default function Loading(): JSX.Element {
  return (
    <RouteLoading>
      <TunnelSkeleton />
    </RouteLoading>
  );
}
