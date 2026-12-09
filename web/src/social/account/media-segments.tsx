"use client";

import type { JSX } from "react";
import { useRouter } from "next/navigation";
import { Segmented } from "@/design";

export type Media = "movies" | "series";

const ITEMS = [
  { key: "movies" as const, label: "Movies" },
  { key: "series" as const, label: "Series" },
];

/** Switches a page between its movie and series content (`?media=series`). */
export function MediaSegments({
  base,
  media,
}: {
  base: string;
  media: Media;
}): JSX.Element {
  const router = useRouter();
  return (
    <Segmented
      ariaLabel="Movies or series"
      items={ITEMS}
      onChange={(next) =>
        router.push(next === "movies" ? base : `${base}?media=series`)
      }
      value={media}
    />
  );
}
