import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { MovieSkeleton } from "@/screen/movie/skeleton";

export default function MovieLoading(): JSX.Element {
  return (
    <RouteLoading>
      <MovieSkeleton />
    </RouteLoading>
  );
}
