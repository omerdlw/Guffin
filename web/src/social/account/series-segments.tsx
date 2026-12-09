"use client";

import type { JSX } from "react";
import { useRouter } from "next/navigation";
import { Segmented } from "@/design";

const ITEMS = [
  { key: "watching" as const, label: "Watching" },
  { key: "completed" as const, label: "Completed" },
];

export function SeriesSegments({
  base,
  segment,
}: {
  base: string;
  segment: "completed" | "watching";
}): JSX.Element {
  const router = useRouter();
  return (
    <Segmented
      ariaLabel="Series"
      items={ITEMS}
      onChange={(next) =>
        router.push(next === "watching" ? base : `${base}?show=${next}`)
      }
      value={segment}
    />
  );
}
