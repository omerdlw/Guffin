import { WELL, WELL_HOVER } from "@/design/foundations/tones";
import { recipe } from "@/design/recipe";

export const SURFACE_STACK = "flex w-full flex-col gap-2.5";
export const SURFACE_TILE_INNER = "rounded-inset";
export const SURFACE_TILE_END = "pr-5";
export const SURFACE_POSTER = "h-15 w-10 shrink-0 overflow-hidden";
export const SURFACE_TEXT =
  "flex min-w-0 flex-1 flex-col justify-center text-left";
export const SURFACE_TITLE = "truncate type-body font-semibold text-ink";
export const SURFACE_META = "truncate type-meta text-ink-muted";
export const SURFACE_PANEL = `rounded-card ${WELL}`;
export const SURFACE_SCROLL =
  "overflow-y-auto overscroll-contain rounded-card [clip-path:inset(0_round_var(--radius-card))] scrollbar-none";

const TILE = "flex min-w-0 items-center gap-3 rounded-card p-1.5";

export const SURFACE_GROUP = `flex w-full flex-col rounded-card p-1 ${WELL}`;
export const SURFACE_ROWS = `flex w-full flex-col divide-y divide-line rounded-card ${WELL}`;
export const SURFACE_ROW =
  "flex h-control-lg w-full items-center gap-3 pr-2 pl-4 text-left";
export const SURFACE_ROW_LABEL =
  "flex min-w-0 flex-1 items-center gap-3 type-body font-medium text-ink";
export const GROUP_HIGHLIGHT = "rounded-tile";

export const groupRowVariants = recipe({
  base: "group relative isolate flex w-full min-w-0 items-center gap-3 rounded-tile p-2 text-left select-none outline-none",
  variants: {
    action: {
      false: "",
      true: "liquid-touch cursor-pointer text-ink-body hover:text-ink disabled:cursor-wait",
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
      neutral: `${WELL} text-ink-body hover:text-ink`,
      chosen:
        "bg-grade/15 text-grade ring-1 ring-grade/25 ring-inset hover:ring-grade/30",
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
