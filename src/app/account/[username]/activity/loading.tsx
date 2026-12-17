import type { JSX } from "react";
import { ActivitySkeleton } from "@/social/account/skeleton";

export default function Loading(): JSX.Element {
  return <ActivitySkeleton />;
}
