import type { JSX } from "react";
import { RouteLoading } from "@/app/_route/boundary";
import { CompanySkeleton } from "@/screen/company/skeleton";

export default function NetworkLoading(): JSX.Element {
  return (
    <RouteLoading>
      <CompanySkeleton />
    </RouteLoading>
  );
}
