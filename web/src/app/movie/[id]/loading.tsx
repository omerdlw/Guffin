import type { JSX } from "react";
import { RouteLoading } from "@/ui";
import { MovieSkeleton } from "@/features/movie/components/skeleton";

export default function MovieLoading(): JSX.Element {
  return (
    <RouteLoading>
      <MovieSkeleton />
    </RouteLoading>
  );
}
