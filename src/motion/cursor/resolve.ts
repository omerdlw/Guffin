/**
 * What lies under the hand, and what of it the cursor wraps. Asked only when
 * that can have changed (the pointer crossed into another element, the page
 * scrolled, a cursor attribute changed), never on a timer. The answer carries
 * a `measure` the loop calls each frame it is running, so the glass follows a
 * target that moves without the answer being asked again.
 */
import {
  CONTROL_ROLES,
  CONTROL_TAGS,
  roles,
} from "@/design/tokens/interaction";
import { Z_INDEX } from "@/design/tokens/shape";
import type { Box } from "./physics";
import type { CursorMode } from "./props";

export type Mode = Exclude<CursorMode, "none">;

export interface Target {
  /** The glass's corner where it wraps the target, before its padding. */
  corner: number;
  /** The element the reading belongs to; null when the cursor is free. */
  element: HTMLElement | null;
  /** Hidden: the cursor gives way to the native one (a raised layer). */
  hidden: boolean;
  label: string;
  link: boolean;
  /** The box the glass wraps, read fresh; absent when the cursor is free. */
  measure: (() => Box) | null;
  mode: Mode;
  /** Room between the target and the glass round it. */
  pad: number;
}

const TEXT_INPUT =
  "input:not([type=button],[type=checkbox],[type=file],[type=image],[type=radio],[type=range],[type=reset],[type=submit]), textarea, [contenteditable=''], [contenteditable='true']";

/** Whatever the cursor answers: every control, and the text it types into. */
const OWNER = [
  "[data-cursor]",
  "[data-dragging]",
  TEXT_INPUT,
  ...CONTROL_TAGS,
  ...roles([
    ...CONTROL_ROLES,
    "menuitemradio",
    "menuitemcheckbox",
    "combobox",
    "slider",
  ]),
  "[aria-haspopup]:not([aria-haspopup='false'])",
].join(", ");

const LINK = "a[href], [role='link']";
const FRAME = "[data-cursor-frame]";

const MODES = new Set<string>([
  "action",
  "blocked",
  "card",
  "drag",
  "idle",
  "inside",
  "point",
  "text",
]);

const LABELS: Partial<Record<Mode, string>> = { card: "View", drag: "Drag" };

/** A control larger than both of these is moved inside of, not wrapped. */
const SNAP_MAX = [560, 280] as const;
const ROW_MAX = [960, 120] as const;

export const PAD = { action: 7, card: 1, snug: 4 } as const;

const FREE = (mode: Mode, element: HTMLElement | null = null): Target => ({
  corner: 0,
  element,
  hidden: false,
  label: LABELS[mode] ?? "",
  link: false,
  measure: null,
  mode,
  pad: 0,
});

const HIDDEN = (element: HTMLElement | null): Target => ({
  ...FREE("idle", element),
  hidden: true,
});

/* --------------------------------------------------------------- layers */

/** Raised layers (the dock, a modal) keep the native cursor. */
function layerOf(from: Element): HTMLElement | null {
  for (let node: Element | null = from; node; node = node.parentElement) {
    const style = getComputedStyle(node);
    if (
      style.position !== "static" &&
      Number.parseInt(style.zIndex, 10) >= Z_INDEX.DOCK_BACKDROP
    )
      return node instanceof HTMLElement ? node : null;
  }
  return null;
}

/* ----------------------------------------------------------------- boxes */

function clippersOf(element: HTMLElement): HTMLElement[] {
  const found: HTMLElement[] = [];
  for (
    let node = element.parentElement;
    node && node !== document.body && node !== document.documentElement;
    node = node.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (overflowX !== "visible" || overflowY !== "visible") found.push(node);
  }
  return found;
}

/** The part of an element its scrolling ancestors let be seen. */
function seen(element: Element, clippers: readonly HTMLElement[]): Box {
  const box = element.getBoundingClientRect();
  let { bottom, left, right, top } = box;
  for (const clip of clippers) {
    const edge = clip.getBoundingClientRect();
    left = Math.max(left, edge.left);
    top = Math.max(top, edge.top);
    right = Math.min(right, edge.right);
    bottom = Math.min(bottom, edge.bottom);
  }
  return right > left && bottom > top
    ? { bottom, left, right, top }
    : { bottom: box.bottom, left: box.left, right: box.right, top: box.top };
}

interface Ink {
  above: number;
  below: number;
  lead: number;
  tail: number;
}

let ruler: CanvasRenderingContext2D | null = null;

/** Where a run of text's letters sit inside its line box. */
function inkOf(element: HTMLElement): Ink | null {
  const style = getComputedStyle(element);
  const raw = (element.textContent ?? "").trim();
  if (!raw) return null;
  const text =
    style.textTransform === "uppercase"
      ? raw.toUpperCase()
      : style.textTransform === "lowercase"
        ? raw.toLowerCase()
        : raw;
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler) return null;
  ruler.font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const m = ruler.measureText(text);
  return {
    above: m.fontBoundingBoxAscent - m.actualBoundingBoxAscent,
    below: m.fontBoundingBoxAscent + m.actualBoundingBoxDescent,
    lead: -m.actualBoundingBoxLeft,
    tail: m.width - m.actualBoundingBoxRight,
  };
}

/** The box round the letters themselves, not the line they sit on. */
function inkBox(target: HTMLElement, ink: Ink, fallback: () => Box): Box {
  const box = {
    bottom: -Infinity,
    left: Infinity,
    right: -Infinity,
    top: Infinity,
  };
  const walk = document.createTreeWalker(target, NodeFilter.SHOW_TEXT);
  const range = document.createRange();
  for (let node = walk.nextNode(); node; node = walk.nextNode()) {
    if (!node.textContent?.trim()) continue;
    range.selectNodeContents(node);
    for (const line of range.getClientRects()) {
      if (!line.width) continue;
      box.left = Math.min(box.left, line.left);
      box.right = Math.max(box.right, line.right);
      box.top = Math.min(box.top, line.top + ink.above);
      box.bottom = Math.max(box.bottom, line.top + ink.below);
    }
  }
  if (!Number.isFinite(box.left)) return fallback();
  box.left += ink.lead;
  box.right -= ink.tail;
  return box;
}

/* ----------------------------------------------------------------- shape */

export interface ShapeProbe<T> {
  children(node: T): readonly T[];
  painted(node: T): boolean;
  radius(node: T): string;
  rect(node: T): Box;
}

export interface Shape<T> {
  node: T;
  radius: number;
}

/** A child this close to its parent's area stands in for it. */
const FILLS = 0.85;
const OVERFLOWS = 1.2;
const DEPTH = 3;

const area = (box: Box) =>
  Math.max(box.right - box.left, 0) * Math.max(box.bottom - box.top, 0);

export function radiusPx(value: string, width: number, height: number) {
  const first = value.trim().split(/\s+/)[0] ?? "";
  const n = Number.parseFloat(first);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const px = first.endsWith("%") ? (n / 100) * Math.min(width, height) : n;
  return Math.min(px, Math.max(Math.min(width, height), 0) / 2);
}

/**
 * The painted shape a control is: a bare link round an avatar is a circle,
 * a pill a pill. Walks down while one child fills the node, and stops at the
 * first node that is rounded or painted.
 */
export function findShape<T>(target: T, probe: ShapeProbe<T>): Shape<T> {
  let node = target;
  for (let depth = 0; depth <= DEPTH; depth++) {
    const box = probe.rect(node);
    const radius = radiusPx(
      probe.radius(node),
      box.right - box.left,
      box.bottom - box.top,
    );
    if (radius > 0 || probe.painted(node) || depth === DEPTH)
      return { node, radius };
    const own = area(box);
    let best: T | null = null;
    let bestArea = 0;
    for (const child of probe.children(node)) {
      const size = area(probe.rect(child));
      if (size > bestArea) {
        best = child;
        bestArea = size;
      }
    }
    const stands =
      best !== null &&
      own > 0 &&
      bestArea >= own * FILLS &&
      bestArea <= own * OVERFLOWS;
    if (!stands) return { node, radius };
    node = best!;
  }
  return { node, radius: 0 };
}

const PICTURES = new Set(["CANVAS", "IMG", "PICTURE", "SVG", "VIDEO"]);

const clear = (colour: string) =>
  colour === "transparent" || /rgba?\(.*,\s*0\)$|\/\s*0\)$/.test(colour);

const DOM_PROBE: ShapeProbe<Element> = {
  children: (node) => Array.from(node.children),
  painted: (node) => {
    if (PICTURES.has(node.tagName.toUpperCase())) return true;
    const style = getComputedStyle(node);
    return (
      !clear(style.backgroundColor) ||
      style.backgroundImage !== "none" ||
      style.boxShadow !== "none" ||
      Number.parseFloat(style.borderTopWidth) > 0
    );
  },
  radius: (node) => getComputedStyle(node).borderTopLeftRadius,
  rect: (node) => node.getBoundingClientRect(),
};

/* ---------------------------------------------------------------- reading */

/** What a plain owner (a link, a button, a field) asks of the cursor. */
function owner(own: HTMLElement): Target {
  if (own.matches(TEXT_INPUT)) return FREE("text", own);
  if (own.matches(":disabled, [aria-disabled='true']")) return FREE("blocked");
  const link = own.matches(LINK);
  const box = own.getBoundingClientRect();
  const fits = (limit: readonly [number, number]) =>
    box.width <= limit[0] && box.height <= limit[1];
  if (!fits(SNAP_MAX) && !fits(ROW_MAX))
    return { ...FREE("inside", own), link };

  const fit = own.dataset.cursorFit;
  const shape = findShape<Element>(own, DOM_PROBE);
  const clippers = clippersOf(own);
  const plain = () => seen(shape.node, clippers);
  const ink = fit === "ink" ? inkOf(own) : null;
  return {
    corner: shape.radius,
    element: own,
    hidden: false,
    label: "",
    link,
    measure: ink ? () => inkBox(own, ink, plain) : plain,
    mode: "action",
    pad: fit === "snug" ? PAD.snug : PAD.action,
  };
}

function card(own: HTMLElement): Target {
  const frame = own.querySelector<HTMLElement>(FRAME) ?? own;
  const clippers = clippersOf(frame);
  const box = frame.getBoundingClientRect();
  return {
    corner: radiusPx(
      getComputedStyle(frame).borderTopLeftRadius,
      box.width,
      box.height,
    ),
    element: own,
    hidden: false,
    label: own.dataset.cursorLabel ?? LABELS.card!,
    link: own.matches(LINK),
    measure: () => seen(frame, clippers),
    mode: "card",
    pad: PAD.card,
  };
}

export function resolve(x: number, y: number): Target {
  const hit = document.elementFromPoint(x, y);
  if (!hit || hit.tagName === "IFRAME") return HIDDEN(null);
  const layer = layerOf(hit);
  if (layer) return HIDDEN(layer);

  const dragging = hit.closest<HTMLElement>("[data-dragging]");
  if (dragging) return FREE("drag", dragging);

  const own = hit.closest<HTMLElement>(OWNER);
  if (!own) return FREE("idle");

  const named = own.dataset.cursor;
  if (named === "none") return HIDDEN(own);
  if (named === "card") return card(own);
  if (named === "action") return owner(own);
  if (named && MODES.has(named)) {
    const mode = named as Mode;
    return {
      ...FREE(mode, own),
      label: own.dataset.cursorLabel ?? LABELS[mode] ?? "",
      link: own.matches(LINK),
    };
  }
  return owner(own);
}

/** A reading that wraps its target: the glass sits on it. */
export const snaps = (target: Target) => target.measure !== null;
