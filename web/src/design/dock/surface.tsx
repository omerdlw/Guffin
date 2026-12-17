"use client";

import type { ControlSize } from "@/design/tokens/shape";
import { WELL, WELL_HOVER } from "@/design/tokens/tones";
import { cn, recipe } from "@/design/tokens/recipe";
import { type ReactNode, useState } from "react";
import { Button } from "@/design/primitives/button";
import { Loader } from "@/design/primitives/loader";
import { useAheadOfOpen } from "@/design/dock/define";
import type { Followed } from "@/motion/choreography/choreo";
import { spring } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";
import { Icon } from "@/design/primitives/icon";
import { Input } from "@/design/primitives/input";
import { SWELL_REACH } from "@/design/liquid-glass.theme";
import { SurfaceHeaderFrame } from "@/design/dock/header";

export const SURFACE_STACK = "flex w-full flex-col gap-2.5";
export const SURFACE_TILE_INNER = "rounded-inset";
export const SURFACE_TILE_END = "pr-5";
export const SURFACE_POSTER = "h-15 w-10 shrink-0 overflow-hidden";
export const SURFACE_TEXT =
  "flex min-w-0 flex-1 flex-col justify-center text-left";
export const SURFACE_TITLE = "truncate text-body font-semibold text-content";
export const SURFACE_META = "truncate text-footnote text-content-tertiary";
export const SURFACE_PANEL = `rounded-card ${WELL}`;
export const SURFACE_SCROLL =
  "overflow-y-auto overscroll-contain rounded-card [clip-path:inset(0_round_var(--radius-card))] scrollbar-none";

const TILE = "flex min-w-0 items-center gap-3 rounded-card p-1.5";

export const SURFACE_GROUP = `flex w-full flex-col rounded-card p-1 ${WELL}`;
export const SURFACE_ROWS = `flex w-full flex-col divide-y divide-border-strong rounded-card ${WELL}`;
export const SURFACE_ROW =
  "flex h-control-lg w-full items-center gap-3 pr-2 pl-4 text-left";
export const SURFACE_ROW_LABEL =
  "flex min-w-0 flex-1 items-center gap-3 text-body font-medium text-content";
export const GROUP_HIGHLIGHT = "rounded-tile";

export const groupRowVariants = recipe({
  base: "group relative isolate flex w-full min-w-0 items-center gap-3 rounded-tile p-2 text-left select-none outline-none",
  variants: {
    action: {
      false: "",
      true: "liquid-touch cursor-pointer text-content-secondary hover:text-content disabled:cursor-wait",
    },
  },
  defaultVariants: { action: false },
});

export const rowVariants = recipe({
  base: [
    "liquid-touch group relative isolate w-full cursor-pointer pr-5 select-none outline-none disabled:cursor-wait",
    TILE,
  ],
  variants: {
    intent: {
      neutral: `${WELL} text-content-secondary hover:text-content`,
      chosen:
        "bg-accent/15 text-accent ring-1 ring-accent/25 ring-inset hover:ring-accent/30",
    },
  },
  defaultVariants: { intent: "neutral" },
});

export const tileVariants = recipe({
  base: [TILE, WELL],
  variants: {
    interactive: {
      false: "",
      true: WELL_HOVER,
    },
  },
  defaultVariants: { interactive: false },
});

export function SurfaceProse({ text }: { text: string }) {
  const paragraphs = text
    .split(/\n\s*\n/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
  return (
    <div className={cn(SURFACE_PANEL, SURFACE_SCROLL, "max-h-scroll-sm p-4")}>
      <div className="flex flex-col gap-3 text-body leading-6 text-pretty wrap-anywhere text-content-secondary select-text">
        {paragraphs.map((paragraph, index) => (
          <p className="whitespace-pre-line" key={index}>
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  );
}

const glow = (of: Followed[]) => ({
  follow: { of, ...spring("touch") },
  hover: { ...spring("touch") },
});

const REST = spring("smooth");
const grown = (scale: number) => ({
  hover: { scale, ...spring("smooth") },
  rest: REST,
});
const fan = {
  hover: {
    x: "calc(var(--fan, 0) * 78%)",
    rotate: "calc(var(--fan, 0) * 11deg)",
    ...spring("smooth"),
  },
  rest: REST,
};
const nudge = {
  hover: { x: 2, opacity: 1, ...spring("smooth") },
  rest: REST,
};

const SURFACE = defineStage({
  scope: "surface",
  motion: {
    parts: {
      row: { slots: { leaf: fan } },
      tile: {
        ...glow(["background-color"]),
        slots: {
          caption: glow(["color"]),
          icon: nudge,
          frame: grown(1.04),
        },
      },
    },
  },
  parts: ["item", "row", "tile", "note", "meter"],
  sections: ["items", "rows"],
});

const SurfaceRoot = SURFACE.SurfaceRoot;

export function SurfaceLoading({ className }: { className?: string }) {
  return (
    <SurfacePart
      className={cn(SURFACE_PANEL, "center min-h-28 p-4", className)}
      name="note"
    >
      <Loader />
    </SurfacePart>
  );
}

/**
 * What a surface says when it has nothing to show, or could not load: one
 * centred note, never a row. A caller stages it (`SurfacePart name="note"`).
 */
export function SurfaceNote({
  description,
  icon,
  title,
}: {
  description?: ReactNode;
  icon: string;
  title: ReactNode;
}) {
  return (
    <div className="flex min-h-44 w-full flex-col items-center justify-center gap-3 px-6 py-8 text-center">
      <span className="center size-12 shrink-0 rounded-full bg-fill text-content-tertiary ring-1 ring-border ring-inset">
        <Icon icon={icon} size={22} />
      </span>
      <span className="flex max-w-80 flex-col gap-0.5">
        <span className="text-body font-semibold text-content">{title}</span>
        {description ? (
          <span className="text-footnote text-balance text-content-tertiary">
            {description}
          </span>
        ) : null}
      </span>
    </div>
  );
}

/**
 * The bar a surface ends on: one primary action across the card, or two or
 * three that share it in equal parts, the primary last. Never an icon beside
 * a wide button: the bar stays symmetric.
 */
export function SurfaceActions({ children }: { children: ReactNode }) {
  return (
    <SurfacePart
      className="grid w-full auto-cols-fr grid-flow-col gap-2.5"
      name="item"
    >
      {children}
    </SurfacePart>
  );
}

export function SurfaceStyle() {
  return useAheadOfOpen() ? <SURFACE.Style /> : null;
}
export const SurfacePart = SURFACE.Part;
export const SurfaceSwap = SURFACE.Swap;
export const useSurfacePart = SURFACE.usePart;

export function SurfaceStage({
  children,
  className,
}: {
  children: ReactNode;
  className?: string;
}) {
  return (
    <SurfaceRoot>
      <SurfaceHeaderFrame>
        <div
          className={cn("dock-surface ui-scene flow-root w-full", className)}
          data-cinematic=""
        >
          <SurfaceAnchor />
          {children}
        </div>
      </SurfaceHeaderFrame>
    </SurfaceRoot>
  );
}

const TOOLBAR_GAP = "0.625rem";

export function SurfaceToolbar({
  children,
  stacked = false,
}: {
  children: ReactNode;
  stacked?: boolean;
}) {
  return (
    <div
      className="flex min-w-0 shrink-0 items-center select-none"
      data-kind="toolbar"
      style={{
        margin: -SWELL_REACH,
        marginBottom: stacked
          ? -SWELL_REACH
          : `calc(${TOOLBAR_GAP} - ${SWELL_REACH}px)`,
        padding: SWELL_REACH,
        width: `calc(100% + ${SWELL_REACH * 2}px)`,
      }}
    >
      {children}
    </div>
  );
}

function SurfaceAnchor() {
  return <span className="sr-only" data-dock-autofocus="" tabIndex={-1} />;
}

export function DockAction({ children }: { children: ReactNode }) {
  return <SurfaceStage>{children}</SurfaceStage>;
}

const SURFACE_SEARCH_MIN = 30;

function fold(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/ı/g, "i")
    .toLowerCase();
}

export function useSurfaceSearch<T>(
  items: readonly T[],
  textOf: (item: T) => string,
  total: number = items.length,
) {
  const [query, setQuery] = useState("");
  const enabled = total >= SURFACE_SEARCH_MIN;
  const words = enabled ? fold(query).split(/\s+/).filter(Boolean) : [];
  const key = words.join(" ");

  const terms = key.split(" ");
  const matches = key
    ? items.filter((item) => {
        const text = fold(textOf(item));
        return terms.every((term) => text.includes(term));
      })
    : items;

  return {
    enabled,
    matches,
    query,
    searching: key !== "",
    setQuery,
  };
}

export function SurfaceSearch({
  className,
  label,
  onChange,
  size,
  value,
}: {
  className?: string;
  label: string;
  onChange: (value: string) => void;
  size?: ControlSize;
  value: string;
}) {
  return (
    <Input
      aria-label={label}
      autoCapitalize="off"
      autoComplete="off"
      className={className}
      end={
        value ? (
          <Button
            aria-label="Clear search"
            icon
            intent="ghost"
            onClick={() => onChange("")}
            shape="thumb"
            size="sm"
          >
            <Icon icon="solar:close-bold" size={16} />
          </Button>
        ) : null
      }
      icon="solar:magnifer-linear"
      enterKeyHint="search"
      maxLength={80}
      onChange={(event) => onChange(event.target.value)}
      onKeyDown={(event) => {
        if (event.key === "Escape" && value) {
          event.preventDefault();
          event.stopPropagation();
          onChange("");
        }
      }}
      placeholder={label}
      shape={size === "sm" ? "pill" : undefined}
      size={size}
      spellCheck={false}
      value={value}
    />
  );
}
