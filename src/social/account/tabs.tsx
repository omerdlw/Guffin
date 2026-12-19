"use client";

import type { JSX } from "react";
import { usePathname } from "next/navigation";
import { cn } from "@/design/tokens";
import { DockLink } from "@/design/dock/link";
import { accountHref } from "@/lib/site";
import { cursorProps } from "@/motion/cursor/props";
import { ACCOUNT_TABS } from "./classes";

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
] as const;

export function AccountTabs({ username }: { username: string }): JSX.Element {
  const pathname = usePathname();
  const base = accountHref(username);
  const current = decodeURIComponent(pathname)
    .slice(decodeURIComponent(base).length + 1)
    .split("/")[0];

  return (
    <nav
      aria-label="Profile sections"
      className={ACCOUNT_TABS.frame}
      data-part="tabs"
    >
      <ul className={ACCOUNT_TABS.list}>
        {SECTIONS.map(({ key, label }) => {
          const chosen = key === current;
          return (
            <li className={ACCOUNT_TABS.cell} key={key}>
              <DockLink
                aria-current={chosen ? "page" : undefined}
                className={cn(
                  ACCOUNT_TABS.item,
                  chosen
                    ? "bg-fill-hover text-content"
                    : "text-content-tertiary hover:text-content",
                )}
                href={key ? `${base}/${key}` : base}
                {...cursorProps({ fit: "snug" })}
              >
                {label}
              </DockLink>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
