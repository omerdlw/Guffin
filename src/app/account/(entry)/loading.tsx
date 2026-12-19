import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import {
  AccountFrameSkeleton,
  FilmOverviewSkeleton,
} from "@/social/account/skeleton";

export default function Loading(): JSX.Element {
  return (
    <RouteLoading>
      <AccountFrameSkeleton>
        <FilmOverviewSkeleton />
      </AccountFrameSkeleton>
    </RouteLoading>
  );
}
