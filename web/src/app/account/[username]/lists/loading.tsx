import type { JSX } from "react";
import { AccountListsSkeleton } from "@/social/account/skeleton";

export default function Loading(): JSX.Element {
  return <AccountListsSkeleton />;
}
