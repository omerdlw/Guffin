import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { PersonSkeleton } from "@/screen/person/skeleton";

export default function PersonLoading(): JSX.Element {
  return (
    <RouteLoading>
      <PersonSkeleton />
    </RouteLoading>
  );
}
