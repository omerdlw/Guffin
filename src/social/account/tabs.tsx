"use client";

import type { JSX } from "react";
import { usePathname } from "next/navigation";
import { PageNav } from "@/social/pagination";
import { Z_INDEX } from "@/design/tokens";
import { accountHref } from "@/lib/site";

const SECTIONS = [
  { key: "", label: "Overview" },
  { key: "activity", label: "Activity" },
  { key: "movies", label: "Movies" },
  { key: "series", label: "Series" },
  { key: "diary", label: "Diary" },
  { key: "reviews", label: "Reviews" },
  { key: "watchlist", label: "Watchlist" },
  { key: "lists", label: "Lists" },
  { key: "likes", label: "Likes" },
  { key: "stats", label: "Stats" },
] as const;

export function AccountTabs({ username }: { username: string }): JSX.Element {
  const pathname = usePathname();
  const base = accountHref(username);
  const current = decodeURIComponent(pathname)
    .slice(decodeURIComponent(base).length + 1)
    .split("/")[0];
  const items = SECTIONS.map((section) => ({
    current: section.key === current,
    href: section.key ? `${base}/${section.key}` : base,
    key: section.key || "overview",
    label: section.label,
  }));

  return (
    <div
      className="pointer-events-none fixed inset-x-0 top-0 flex justify-center px-4 pt-8 sm:px-6"
      data-part="tabs"
      style={{ zIndex: Z_INDEX.PAGE_NAV }}
    >
      <PageNav
        className="pointer-events-auto"
        items={items}
        label="Profile sections"
      />
    </div>
  );
}
