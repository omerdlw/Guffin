import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import {
  OverviewSkeleton,
  AccountFrameSkeleton,
} from "@/social/account/skeleton";

export default function Loading(): JSX.Element {
  return (
    <RouteLoading>
      <AccountFrameSkeleton>
        <OverviewSkeleton />
      </AccountFrameSkeleton>
    </RouteLoading>
  );
}
