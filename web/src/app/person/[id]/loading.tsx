import type { JSX } from "react";
import { RouteLoading } from "@/ui";
import { PersonSkeleton } from "@/features/person/components/skeleton";

export default function PersonLoading(): JSX.Element {
  return (
    <RouteLoading>
      <PersonSkeleton />
    </RouteLoading>
  );
}
