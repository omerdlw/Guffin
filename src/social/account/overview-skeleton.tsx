"use client";

import type { JSX } from "react";
import { useSearchParams } from "next/navigation";
import {
  FilmOverviewSkeleton,
  SeriesOverviewSkeleton,
} from "@/social/account/skeleton";

export function OverviewSkeleton(): JSX.Element {
  const media = useSearchParams().get("media");
  return media === "series" ? (
    <SeriesOverviewSkeleton />
  ) : (
    <FilmOverviewSkeleton />
  );
}
