import type { JSX } from "react";
import { RouteLoading } from "@/ui";
import { CompanySkeleton } from "@/features/company/components/skeleton";

export default function CompanyLoading(): JSX.Element {
  return (
    <RouteLoading>
      <CompanySkeleton />
    </RouteLoading>
  );
}
