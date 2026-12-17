"use client";

import { type JSX, useEffect, useRef, useState, useTransition } from "react";
import { usePathname, useRouter } from "next/navigation";
import { PageNav } from "@/social/pagination";
import { QUERY_PARAM } from "@/social/account/model";
import { Z_INDEX } from "@/design/tokens";
import { accountHref } from "@/lib/site";
import { Input } from "@/design/primitives/input";
import { Select } from "@/design/primitives/select";

const TYPING_MS = 300;

export interface ToolbarField {
  fallback: string;
  key: string;
  label: string;
  options: { label: string; value: string }[];
  value: string;
}

export function ListsToolbar({
  base,
  fields,
  keep,
  label,
  placeholder,
  query,
}: {
  base: string;
  fields: ToolbarField[];
  /** Params the page itself owns (like `media`) that a search must not drop. */
  keep?: Record<string, string>;
  label: string;
  placeholder: string;
  query: string;
}): JSX.Element {
  const router = useRouter();
  const [, startTransition] = useTransition();
  const servedValues = Object.fromEntries(
    fields.map((field) => [field.key, field.value]),
  );
  const servedKey = JSON.stringify([query, servedValues]);
  const [chosen, setChosen] = useState({ query, values: servedValues });
  const [served, setServed] = useState(servedKey);
  if (served !== servedKey) {
    setServed(servedKey);
    setChosen({ query, values: servedValues });
  }
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const go = (next: typeof chosen) => {
    const params = new URLSearchParams(keep);
    const text = next.query.trim();
    if (text) params.set(QUERY_PARAM, text);
    for (const field of fields) {
      const value = next.values[field.key];
      if (value && value !== field.fallback) params.set(field.key, value);
    }
    const search = params.toString();
    const href = search ? `${base}?${search}` : base;
    startTransition(() => router.replace(href, { scroll: false }));
  };

  const type = (text: string) => {
    const next = { ...chosen, query: text };
    setChosen(next);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => go(next), TYPING_MS);
  };

  const pick = (key: string, value: string) => {
    if (chosen.values[key] === value) return;
    const next = { ...chosen, values: { ...chosen.values, [key]: value } };
    setChosen(next);
    clearTimeout(timer.current);
    go(next);
  };

  const single = fields.length === 1;

  return (
    <div className="flex flex-wrap items-center gap-3" data-part="filters">
      <Input
        aria-label={label}
        className={single ? "flex-1" : "basis-full md:basis-0 md:flex-1"}
        icon="solar:magnifer-linear"
        onChange={(event) => type(event.target.value)}
        placeholder={placeholder}
        type="search"
        value={chosen.query}
      />
      {fields.map((field) => (
        <Select
          ariaLabel={field.label}
          className={
            single
              ? "w-44 shrink-0 sm:w-56"
              : "min-w-0 flex-1 md:w-44 md:flex-none"
          }
          key={field.key}
          onChange={(value) => pick(field.key, value)}
          options={field.options}
          value={chosen.values[field.key] ?? field.fallback}
        />
      ))}
    </div>
  );
}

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
