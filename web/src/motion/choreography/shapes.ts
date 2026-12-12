import type { Bezier, Look } from "./choreo";

/*
 * Shapes without time. Each one says only where something starts; the page
 * says how long it takes, on which curve, and when. Combine them by spreading:
 * `{ ...rise(32), ...dark() }`.
 */

type Offset = number | string;
type Side = "left" | "right" | "up" | "down";
type Edge = "top" | "bottom" | "left" | "right";

const negate = (value: Offset): Offset =>
  typeof value === "number" ? -value : `calc(${value} * -1)`;

/** Comes up from below its place. */
export const rise = (distance: Offset = 24): Look => ({
  opacity: 0,
  y: distance,
});

/** Travels in from one side: `slide("left", 40)` comes from the left. */
export function slide(from: Side, distance: Offset): Look {
  if (from === "left") return { opacity: 0, x: negate(distance) };
  if (from === "right") return { opacity: 0, x: distance };
  if (from === "up") return { opacity: 0, y: negate(distance) };
  return { opacity: 0, y: distance };
}

/** Out of focus where it stands, then sharp. */
export const rack = (blur: number, more: Look = {}): Look => ({
  opacity: 0,
  blur,
  ...more,
});

/** Out of focus and too close, then easing back into its frame. */
export const bloom = (blur: number, scale: number): Look => ({
  opacity: 0,
  blur,
  scale,
});

/** Opens from its middle, like a gate. */
export const gate = (axis: "vertical" | "horizontal"): Look => ({
  clip: axis === "vertical" ? "inset(50% 0 50% 0)" : "inset(0 50% 0 50%)",
});

const WIPE: Record<Edge, string> = {
  top: "inset(0 0 100% 0)",
  bottom: "inset(100% 0 0 0)",
  left: "inset(0 100% 0 0)",
  right: "inset(0 0 0 100%)",
};

/** Uncovered from one edge: `wipe("bottom")` opens upward from its foot. */
export const wipe = (from: Edge): Look => ({ clip: WIPE[from] });

/**
 * Grown from one edge, on the compositor: for what enters by the dozen while
 * the page scrolls, where a clip would repaint every frame. The element sets
 * its `transform-origin` on that edge (`origin-bottom`, `origin-left`).
 */
export const grow = (from: Edge): Look => ({
  scale: from === "top" || from === "bottom" ? [1, 0] : [0, 1],
});

/** A line drawn from its origin. */
export const rule = (from: "left" | "right" = "left"): Look => wipe(from);

/** A line of type rising behind its own mask (with `TextMoves.mask`). */
export const masked = (): Look => ({ y: "110%" });

/** A picture in the dark, its colour not yet up. */
export const dark = (bright: number = 0.236, saturate: number = 0): Look => ({
  bright,
  saturate,
});

/** Comes on too bright, then settles to itself. */
export const flare = (bright: number, scale: number = 1): Look => ({
  opacity: 0,
  bright,
  ...(scale === 1 ? {} : { scale }),
});

/** A soft edge passes over it and leaves the whole thing. */
export const veil = (direction: "down" | "across"): Look => ({
  opacity: 0,
  veil: direction,
});

/** A card dealt onto the table: from the side, turned a little. */
export const deal = (distance: number, rotate: number): Look => ({
  opacity: 0,
  x: distance,
  rotate,
});

/**
 * Curves, by character. `film` is a lens coming to rest; `light` is colour
 * coming up; `exit` is anything leaving; `glide` is a long throw that lands
 * without a visible end; `snap` is decisive, for a cut; `drift` is even, for a
 * slow camera; `settle` breathes past its mark and back.
 */
export const CURVES = {
  film: [0.2, 0.62, 0.18, 1],
  light: [0.382, 0, 0.146, 1],
  exit: [0.618, 0, 0.854, 0.382],
  linear: [0, 0, 1, 1],
  glide: [0.16, 1, 0.3, 1],
  snap: [0.7, 0, 0.2, 1],
  drift: [0.45, 0, 0.55, 1],
  settle: [0.22, 1.2, 0.36, 1],
} as const satisfies Record<string, Bezier>;
