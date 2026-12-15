"use client";

import { useEffect, useRef } from "react";
import {
  CONTROL_ROLES,
  CONTROL_TAGS,
  roles,
} from "@/design/tokens/interaction";
import { Z_INDEX } from "@/design/tokens/shape";
import {
  FINE_POINTER,
  pointerSample,
  watchPointer,
} from "@/motion/core/engine";
import { feel, oscillate } from "@/motion/core/math";
import { layoutBox } from "@/motion/core/layout-box";
import { useReducedMotion } from "@/motion/core/react";
import "./cursor.css";
import type { CursorMode } from "./cursor-props";

interface CursorSpring {
  v: number;
  x: number;
}

const spring = (x = 0): CursorSpring => ({ v: 0, x });

interface CursorReading {
  corner?: number;
  label: string;
  link?: boolean;
  mode: CursorMode;
  /** The answer depends on where in its target the pointer is, not only which. */
  positional?: boolean;
  shape?: HTMLElement;
  target: HTMLElement | null;
}

interface CursorShape {
  bracket: number;
  caption: number;
  dot: number;
  glass: number;
  h: number;
  label: number;
  lens: number;
  r: number;
  solid: number;
  swell: number;
  w: number;
}

interface SpringTune {
  damping: number;
  stiffness: number;
}

interface CursorBox {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface CursorInk {
  above: number;
  below: number;
  key: string;
  lead: number;
  tail: number;
}

const CURSOR_SHAPES: Record<Exclude<CursorMode, "none">, CursorShape> = {
  action: {
    bracket: 0,
    caption: 0,
    dot: 0,
    glass: 1,
    h: 0,
    label: 0,
    lens: 0,
    r: 0,
    solid: 0,
    swell: 0,
    w: 0,
  },
  blocked: {
    bracket: 0,
    caption: 0,
    dot: 0,
    glass: 0,
    h: 0,
    label: 0,
    lens: 0,
    r: 0,
    solid: 0,
    swell: 0,
    w: 0,
  },
  card: {
    bracket: 0,
    caption: 1,
    dot: 1,
    glass: 0,
    h: 0,
    label: 0,
    lens: 1,
    r: 4,
    solid: 0,
    swell: 0,
    w: 0,
  },
  drag: {
    bracket: 0,
    caption: 0,
    dot: 0,
    glass: 1,
    h: 46,
    label: 1,
    lens: 0,
    r: 23,
    solid: 0,
    swell: 0,
    w: 96,
  },
  idle: {
    bracket: 0,
    caption: 0,
    dot: 1,
    glass: 1,
    h: 34,
    label: 0,
    lens: 0,
    r: 17,
    solid: 0,
    swell: 0,
    w: 34,
  },
  inside: {
    bracket: 0,
    caption: 0,
    dot: 1,
    glass: 1,
    h: 34,
    label: 0,
    lens: 0,
    r: 17,
    solid: 0,
    swell: 1,
    w: 34,
  },
  point: {
    bracket: 0,
    caption: 0,
    dot: 1,
    glass: 0,
    h: 0,
    label: 0,
    lens: 0,
    r: 0,
    solid: 0,
    swell: 0,
    w: 0,
  },
  text: {
    bracket: 0,
    caption: 0,
    dot: 0,
    glass: 0,
    h: 26,
    label: 0,
    lens: 0,
    r: 1,
    solid: 1,
    swell: 0,
    w: 2,
  },
  wrap: {
    bracket: 1,
    caption: 0,
    dot: 1,
    glass: 0,
    h: 0,
    label: 0,
    lens: 0,
    r: 4,
    solid: 0,
    swell: 0,
    w: 0,
  },
};

const CURSOR_LABELS: Partial<Record<CursorMode, string>> = {
  card: "View",
  drag: "Drag",
};

const CURSOR_TEXT_INPUT =
  "input:not([type=button],[type=checkbox],[type=file],[type=image],[type=radio],[type=range],[type=reset],[type=submit]), textarea, [contenteditable=''], [contenteditable='true']";

/** Whatever the cursor answers: every control, and the text it types into. */
const CURSOR_OWNER = [
  "[data-cursor]",
  "[data-dragging]",
  CURSOR_TEXT_INPUT,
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

const CURSOR_LINK = "a[href], [role='link']";

const CURSOR_SWELL = 0.32;

const CURSOR_WRAP = 7;

const CURSOR_FRAMING = 14;

const CURSOR_CARD_FRAMING = 1;

const CURSOR_SNUG_FRAMING = 4;

/** "Name (1999)", and for a series "Name (1999 · 3 seasons)". */
const CURSOR_SLATE =
  /^(.*\S)\s+\((\d{4}(?: · [^)]+)?|\d+ seasons?)\)(?:,\s*(.+))?$/;

const CURSOR_SLATE_MARGIN = 12;

const CURSOR_SNAP_MAX = [560, 280] as const;

const CURSOR_ROW_MAX = [960, 120] as const;

const CURSOR_RELEASED = "data-reticle-off";

const CURSOR_LEAVE_GRACE = 90;

const CURSOR_MOST = 1 / 20;

const CURSOR_TURN = 9;

const CURSOR_STILL = 0.01;

const CURSOR_REREAD_MS = 120;
/* What lies under a still pointer is asked again once the page rests. */
const CURSOR_SCROLL_REST_MS = 120;
/* A glide can keep scrolling for seconds, so the pointer is asked again at
   this pace while it moves, not only once it has stopped. */
const CURSOR_SCROLL_POLL_MS = 64;

const CURSOR_GUTTER = 14;

/** Set on a card until the frame is nearly on it, so its glass waits too. */
const CURSOR_AWAITED = "data-reticle-wait";

/** How far out, as a share of the card's short side, the glass may start. */
const CURSOR_ARRIVED = 0.3;

const CURSOR_RESIZE: KeyframeAnimationOptions = {
  duration: 280,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
};

function pullSpring(
  s: CursorSpring,
  to: number,
  dt: number,
  { damping, stiffness }: SpringTune,
) {
  [s.x, s.v] = oscillate(s.x, s.v, to, { damping, stiffness }, dt);
}

const unitClamp = (n: number) => Math.max(0, Math.min(n, 1));

const LAYER_MEMORY_MS = 750;

const raised = new WeakMap<Element, { at: number; layer: boolean }>();

function isLayer(node: Element, now: number) {
  const known = raised.get(node);
  if (known && now - known.at < LAYER_MEMORY_MS) return known.layer;
  const style = getComputedStyle(node);
  const layer =
    style.position !== "static" &&
    Number.parseInt(style.zIndex, 10) >= Z_INDEX.DOCK_BACKDROP;
  raised.set(node, { at: now, layer });
  return layer;
}

function layerOf(from: Element): HTMLElement | null {
  const now = performance.now();
  for (let node: Element | null = from; node; node = node.parentElement) {
    if (isLayer(node, now)) return node instanceof HTMLElement ? node : null;
  }
  return null;
}

const FOLLOW = feel({ duration: 0.3, bounce: 0.191 });
const GRIP = feel({ duration: 0.339, bounce: 0 });
const FADE = feel({ duration: 0.486, bounce: 0 });
const GLYPH = feel({ duration: 0.266, bounce: 0.323 });
const PRESS = feel({ duration: 0.339, bounce: 0.582 });
const JELLY = feel({ duration: 0.382, bounce: 0.478 });
const ABSORB = feel({ duration: 0.266, bounce: 0 });
const LANDING_KICK = 1.4;
const CURSOR_GIVE = 40;

const inks = new WeakMap<HTMLElement, CursorInk>();
let ruler: CanvasRenderingContext2D | null = null;

function inkOf(element: HTMLElement): CursorInk | null {
  const style = getComputedStyle(element);
  const font = `${style.fontStyle} ${style.fontWeight} ${style.fontSize} ${style.fontFamily}`;
  const raw = element.textContent ?? "";
  const text =
    style.textTransform === "uppercase"
      ? raw.toUpperCase()
      : style.textTransform === "lowercase"
        ? raw.toLowerCase()
        : raw;
  const key = `${font}|${text}|${document.fonts.status}`;
  const known = inks.get(element);
  if (known?.key === key) return known;
  ruler ??= document.createElement("canvas").getContext("2d");
  if (!ruler || !text.trim()) return null;
  ruler.font = font;
  const m = ruler.measureText(text.trim());
  const ink: CursorInk = {
    above: m.fontBoundingBoxAscent - m.actualBoundingBoxAscent,
    below: m.fontBoundingBoxAscent + m.actualBoundingBoxDescent,
    key,
    lead: -m.actualBoundingBoxLeft,
    tail: m.width - m.actualBoundingBoxRight,
  };
  inks.set(element, ink);
  return ink;
}

const clippers = new WeakMap<HTMLElement, HTMLElement[]>();

function clippersOf(element: HTMLElement): HTMLElement[] {
  let found = clippers.get(element);
  if (found) return found;
  found = [];
  for (
    let node = element.parentElement;
    node && node !== document.body && node !== document.documentElement;
    node = node.parentElement
  ) {
    const { overflowX, overflowY } = getComputedStyle(node);
    if (overflowX !== "visible" || overflowY !== "visible") found.push(node);
  }
  clippers.set(element, found);
  return found;
}

function shown(element: HTMLElement, tilts = false): CursorBox {
  const box = tilts ? layoutBox(element) : element.getBoundingClientRect();
  let { bottom, left, right, top } = box;
  for (const clip of clippersOf(element)) {
    const edge = clip.getBoundingClientRect();
    left = Math.max(left, edge.left);
    top = Math.max(top, edge.top);
    right = Math.min(right, edge.right);
    bottom = Math.min(bottom, edge.bottom);
  }
  return right > left && bottom > top ? { bottom, left, right, top } : box;
}

function boxOf(target: HTMLElement, shape?: HTMLElement): CursorBox {
  if (shape && shape !== target) return shown(shape);
  const drawn = target.dataset.cursorBox?.split(",").map(Number);
  if (drawn?.length === 4 && drawn.every(Number.isFinite)) {
    const [left, top, right, bottom] = drawn as [
      number,
      number,
      number,
      number,
    ];
    return { bottom, left, right, top };
  }
  const picture =
    target.dataset.cursor === "card"
      ? target.querySelector<HTMLElement>("[data-cursor-frame]")
      : null;
  const plain = shown(picture ?? target, Boolean(picture));
  if (target.dataset.cursorFit !== "ink") return plain;
  const ink = inkOf(target);
  if (!ink) return plain;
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
  if (!Number.isFinite(box.left)) return plain;
  box.left += ink.lead;
  box.right -= ink.tail;
  return box;
}

function read(x: number, y: number): CursorReading {
  const hit = document.elementFromPoint(x, y);
  if (!hit || hit.tagName === "IFRAME") {
    return { label: "", mode: "none", target: null };
  }
  const layer = layerOf(hit);
  if (layer) return { label: "", mode: "none", target: layer };

  const dragging = hit.closest<HTMLElement>("[data-dragging]");
  if (dragging)
    return { label: CURSOR_LABELS.drag!, mode: "drag", target: dragging };

  const own = hit.closest<HTMLElement>(CURSOR_OWNER);
  if (own) {
    const named = own.dataset.cursor as CursorMode | undefined;
    if (named === "none") return { label: "", mode: "none", target: own };
    if (named === "wrap") {
      const box = boxOf(own);
      const inside =
        x >= box.left - CURSOR_FRAMING &&
        x <= box.right + CURSOR_FRAMING &&
        y >= box.top - CURSOR_FRAMING &&
        y <= box.bottom + CURSOR_FRAMING;
      return inside
        ? { label: "", mode: "wrap", positional: true, target: own }
        : { ...readOwner(own), positional: true };
    } else if (named && Object.hasOwn(CURSOR_SHAPES, named)) {
      let corner = Number.parseFloat(own.dataset.cursorCorner ?? "");
      if (!Number.isFinite(corner) && named === "card") {
        corner = shapeOf(
          own.querySelector<HTMLElement>("[data-cursor-frame]") ?? own,
        ).radius;
      }
      return {
        corner: Number.isFinite(corner) ? corner : undefined,
        label: own.dataset.cursorLabel ?? CURSOR_LABELS[named] ?? "",
        link: own.matches(CURSOR_LINK),
        mode: named,
        target: own,
      };
    }
    return readOwner(own);
  }

  return { label: "", mode: "idle", target: null };
}

/** What a plain owner (a link, a button, a field) asks of the cursor. */
function readOwner(own: HTMLElement): CursorReading {
  if (own.matches(CURSOR_TEXT_INPUT))
    return { label: "", mode: "text", target: own };
  if (own.matches(":disabled, [aria-disabled='true']")) {
    return { label: "", mode: "blocked", target: null };
  }
  const link = own.matches(CURSOR_LINK);
  const box = own.getBoundingClientRect();
  const fits = (limit: readonly [number, number]) =>
    box.width <= limit[0] && box.height <= limit[1];
  if (fits(CURSOR_SNAP_MAX) || fits(CURSOR_ROW_MAX)) {
    const shape = shapeOf(own);
    return {
      corner: shape.radius,
      label: "",
      link,
      mode: "action",
      shape: shape.node as HTMLElement,
      target: own,
    };
  }
  return { label: "", link, mode: "inside", target: own };
}

/** The space between two cards of a rack, still within reach of the held one. */
function inGutter(
  held: CursorReading,
  next: CursorReading,
  x: number,
  y: number,
) {
  const card = held.target;
  if (held.mode !== "card" || !card?.isConnected) return false;
  if (next.mode !== "drag" || next.target?.dataset.dragging) return false;
  if (!next.target?.contains(card)) return false;
  const box = boxOf(card);
  return (
    x >= box.left - CURSOR_GUTTER &&
    x <= box.right + CURSOR_GUTTER &&
    y >= box.top &&
    y <= box.bottom
  );
}

function Reticle() {
  const root = useRef<HTMLDivElement>(null);
  const body = useRef<HTMLDivElement>(null);
  const bead = useRef<HTMLSpanElement>(null);
  const sheet = useRef<HTMLSpanElement>(null);
  const lensSheet = useRef<HTMLSpanElement>(null);
  const caret = useRef<HTMLSpanElement>(null);
  const dot = useRef<HTMLDivElement>(null);
  const core = useRef<HTMLSpanElement>(null);
  const ringRef = useRef<HTMLSpanElement>(null);
  const arrowRef = useRef<SVGSVGElement>(null);
  const banRef = useRef<SVGSVGElement>(null);
  const words = useRef<HTMLSpanElement>(null);
  const brackets = useRef<HTMLSpanElement>(null);
  const slate = useRef<HTMLSpanElement>(null);
  const slateName = useRef<HTMLSpanElement>(null);
  const slateYear = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const host = root.current;
    const lens = body.current;
    const pin = dot.current;
    const text = words.current;
    const corners = brackets.current;
    const caption = slate.current;
    const name = slateName.current;
    const year = slateYear.current;
    const drop = bead.current;
    const pane = sheet.current;
    const prism = lensSheet.current;
    const bar = caret.current;
    const nub = core.current;
    const hoop = ringRef.current;
    const arrow = arrowRef.current;
    const ban = banRef.current;
    if (!host || !lens || !pin || !text || !corners) return;
    if (!drop || !pane || !prism || !bar) return;
    if (!caption || !name || !year) return;
    if (!nub || !hoop || !arrow || !ban) return;

    const html = document.documentElement;
    const stopWatching = watchPointer();
    html.classList.add("reticle");

    const edge = {
      b: spring(),
      l: spring(),
      r: spring(),
      t: spring(),
    };
    const radius = spring(CURSOR_SHAPES.idle.r);
    const weights = {
      arrow: spring(),
      ban: spring(),
      bead: spring(1),
      bracket: spring(),
      caption: spring(),
      dot: spring(1),
      swell: spring(),
      glass: spring(1),
      label: spring(),
      lens: spring(),
      presence: spring(),
      ring: spring(),
      tap: spring(),
      solid: spring(),
    };
    const press = spring(1);
    const stretch = spring();
    let slateWidth = 0;

    let reading: CursorReading = { label: "", mode: "idle", target: null };
    let shown = "";
    let slated = "";
    let slating = "";
    let slatedAt = 0;
    const roll = (
      track: HTMLElement,
      value: string,
      way: number,
      still: boolean,
    ) => {
      const from = track.offsetWidth;
      for (const running of track.getAnimations()) running.cancel();
      for (const old of Array.from(track.children) as HTMLElement[]) {
        if (still || old.classList.contains("ticker-out")) {
          old.remove();
          continue;
        }
        old.className = "ticker-out absolute";
        old.style.setProperty("--to", `${way * -0.35}em`);
        old.addEventListener("animationend", () => old.remove(), {
          once: true,
        });
      }
      if (!value) return;
      const word = document.createElement("span");
      word.className = still
        ? "[grid-area:1/1] truncate"
        : "ticker-in [grid-area:1/1] truncate";
      word.style.setProperty("--from", `${way * 0.35}em`);
      word.textContent = value;
      track.append(word);
      const to = track.offsetWidth;
      if (still || !from || from === to) return;
      track.animate(
        [{ width: `${from}px` }, { width: `${to}px` }],
        CURSOR_RESIZE,
      );
    };
    let dirty = true;
    let landing = false;
    let pressed = false;
    let landed = false;
    let leaving = 0;
    let busy = 0;
    let heading = { x: 1, y: 0 };
    let last = performance.now();
    let seen = { x: 0, y: 0 };
    let raf = 0;
    let released: HTMLElement | null = null;
    let awaited: HTMLElement | null = null;
    const awaitFrame = (card: HTMLElement | null) => {
      if (card === awaited) return;
      awaited?.removeAttribute(CURSOR_AWAITED);
      card?.setAttribute(CURSOR_AWAITED, "");
      awaited = card;
    };
    let held: {
      at: number;
      box: CursorBox;
      moving: boolean;
      target: HTMLElement;
    } | null = null;
    let steady = false;
    /*
     * Which element is under the pointer is asked again only when that can
     * have changed: the pointer crossed into another element, the page
     * scrolled or the cursor's attributes changed. A reading that depends on
     * where in its target the pointer is (`positional`) is asked on every move.
     */
    let positional = false;
    /* The target's box is kept until a scroll, a resize or a new target. */
    let boundsStale = true;
    const written = new Map<string, string>();
    const put = (
      element: HTMLElement | SVGElement,
      key: string,
      property: "borderRadius" | "height" | "opacity" | "transform" | "width",
      value: string,
    ) => {
      if (written.get(key) === value) return;
      written.set(key, value);
      element.style[property] = value;
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };
    const mark = () => {
      dirty = true;
      boundsStale = true;
      wake();
    };
    const moved = () => {
      if (positional) dirty = true;
      wake();
    };
    const resized = () => {
      boundsStale = true;
      wake();
    };
    let scrolledAt = -Infinity;
    let askedAt = -Infinity;
    const scrolled = () => {
      scrolledAt = performance.now();
      mark();
    };
    const down = () => {
      pressed = true;
      wake();
    };
    const up = () => {
      pressed = false;
      mark();
    };

    const resolve = (now: number, x: number, y: number) => {
      const next = read(x, y);
      if (inGutter(reading, next, x, y)) {
        leaving = 0;
        dirty = false;
        positional = true;
        return;
      }
      const holding =
        next.mode === "idle" &&
        reading.mode !== "idle" &&
        reading.mode !== "none" &&
        reading.target?.isConnected;
      if (holding) {
        leaving ||= now + CURSOR_LEAVE_GRACE;
        if (now < leaving) return;
      }
      leaving = 0;
      dirty = false;
      if (next.target !== reading.target) {
        if (next.mode === "action") landing = true;
        awaitFrame(next.mode === "card" ? next.target : null);
      }
      reading = next;
      positional = Boolean(next.positional) || next.mode === "card";
      if (next.mode === "card") slating = next.label;
      else if (next.label !== shown) {
        shown = next.label;
        if (next.label) text.textContent = next.label;
      }
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const elapsed = Math.min((now - last) / 1000, CURSOR_MOST);
      last = now;
      if (elapsed <= 0) return;

      const pointer = pointerSample();
      if (
        dirty &&
        pointer.present &&
        (now - scrolledAt >= CURSOR_SCROLL_REST_MS ||
          now - askedAt >= CURSOR_SCROLL_POLL_MS)
      ) {
        askedAt = now;
        resolve(now, pointer.x, pointer.y);
      }

      const px = pointer.x;
      const py = pointer.y;
      const speed = Math.hypot(px - seen.x, py - seen.y) / elapsed;
      seen = { x: px, y: py };
      busy += (unitClamp(speed / 1800) - busy) * Math.min(elapsed * 7, 1);

      const hidden = reading.mode === "none" || !pointer.present;
      const off = reading.mode === "none" ? reading.target : null;
      if (off !== released) {
        released?.removeAttribute(CURSOR_RELEASED);
        off?.setAttribute(CURSOR_RELEASED, "");
        released = off;
      }
      const mode = reading.mode === "none" ? "idle" : reading.mode;
      const shape = CURSOR_SHAPES[mode];
      const snap =
        (mode === "action" || mode === "card" || mode === "wrap") &&
        Boolean(reading.target?.isConnected);

      let cx = px;
      let cy = py;
      let tw = shape.w;
      let th = shape.h;
      let tr = shape.r;

      if (snap) {
        const target = reading.target!;
        const stale =
          !held ||
          held.target !== target ||
          boundsStale ||
          held.moving ||
          now - held.at >= CURSOR_REREAD_MS;
        if (stale) {
          const box = boxOf(target, reading.shape);
          const before = held?.target === target ? held.box : null;
          steady =
            before !== null &&
            Math.abs(before.left - box.left) < 0.5 &&
            Math.abs(before.top - box.top) < 0.5 &&
            Math.abs(before.right - box.right) < 0.5 &&
            Math.abs(before.bottom - box.bottom) < 0.5;
          /* A box still growing or sliding is read every frame, so the glass
             follows it smoothly instead of in steps of CURSOR_REREAD_MS. */
          held = { at: now, box, moving: before !== null && !steady, target };
          boundsStale = false;
        }
        const box = held!.box;
        const fitted = mode === "card";
        const snug = mode === "action" && target.dataset.cursorFit === "snug";
        const pad = fitted
          ? CURSOR_CARD_FRAMING
          : snug
            ? CURSOR_SNUG_FRAMING
            : mode === "wrap"
              ? CURSOR_FRAMING
              : CURSOR_WRAP;
        const corner = reading.corner ?? Number.NaN;
        cx = (box.left + box.right) / 2;
        cy = (box.top + box.bottom) / 2;
        tw = box.right - box.left + pad * 2;
        th = box.bottom - box.top + pad * 2;
        tr = Math.min(
          (Number.isFinite(corner) ? corner : 12) + pad,
          Math.min(tw, th) / 2,
        );
        if (fitted) put(prism, "prism-radius", "borderRadius", `${tr}px`);
      }

      if (hidden && weights.presence.x < 0.02) landed = false;
      if (!landed && pointer.present) {
        edge.l.x = cx - tw / 2;
        edge.r.x = cx + tw / 2;
        edge.t.x = cy - th / 2;
        edge.b.x = cy + th / 2;
        radius.x = tr;
        for (const key of Object.keys(edge) as (keyof typeof edge)[]) {
          edge[key].v = 0;
        }
        landed = true;
      }

      if (slating !== slated) {
        const still = weights.caption.x < 0.06;
        const way = cx >= slatedAt ? 1 : -1;
        slated = slating;
        slatedAt = cx;
        const [, title = slated, made = ""] = CURSOR_SLATE.exec(slated) ?? [];
        roll(name, title, way, still);
        roll(year, made, way, still);
        year.hidden = !made;
      }

      const acts = mode === "inside" || mode === "action";
      const travel = snap ? GRIP : FOLLOW;
      const width = Math.max(edge.r.x - edge.l.x, 0);
      const height = Math.max(edge.b.x - edge.t.x, 0);
      const inset = 12 / Math.max(width, height, 1);
      const centred = Math.min(
        Math.max((width - slateWidth) / 2, CURSOR_SLATE_MARGIN - edge.l.x),
        window.innerWidth - CURSOR_SLATE_MARGIN - slateWidth - edge.l.x,
      );

      const flowing = Math.hypot(
        (edge.l.v + edge.r.v) / 2,
        (edge.t.v + edge.b.v) / 2,
      );
      const smear = unitClamp(flowing / 1800) * 0.5 * unitClamp(weights.bead.x);
      if (landing) {
        landing = false;
        stretch.v += LANDING_KICK * unitClamp(80 / Math.max(tw, th, 1));
      }

      const goals: [CursorSpring, number, SpringTune][] = [
        [edge.l, cx - tw / 2, travel],
        [edge.r, cx + tw / 2, travel],
        [edge.t, cy - th / 2, travel],
        [edge.b, cy + th / 2, travel],
        [radius, tr, travel],
        [weights.bead, mode === "idle" || mode === "inside" ? 1 : 0, ABSORB],
        [weights.swell, shape.swell, FADE],
        [weights.bracket, shape.bracket, FADE],
        [weights.caption, reading.label ? shape.caption : 0, FADE],
        [weights.dot, mode === "action" && !reading.link ? 1 : shape.dot, FADE],
        [weights.glass, shape.glass, FADE],
        [weights.label, shape.label, FADE],
        [weights.lens, shape.lens, FADE],
        [weights.solid, shape.solid, FADE],
        [weights.presence, hidden ? 0 : 1, FADE],
        [weights.ring, mode === "inside" && !reading.link ? 1 : 0, GLYPH],
        [weights.tap, mode === "action" && !reading.link ? 1 : 0, GLYPH],
        [
          weights.arrow,
          (acts || mode === "card") && reading.link ? 1 : 0,
          GLYPH,
        ],
        [weights.ban, mode === "blocked" ? 1 : 0, GLYPH],
        [press, pressed ? 1 - Math.min(inset, 0.14) : 1, PRESS],
        [stretch, smear, JELLY],
      ];
      for (const [state, to, feel] of goals)
        pullSpring(state, to, elapsed, feel);

      if (awaited) {
        const away = Math.max(
          Math.abs(edge.l.x + edge.r.x - cx * 2) / 2 +
            Math.abs(edge.r.x - edge.l.x - tw) / 2,
          Math.abs(edge.t.x + edge.b.x - cy * 2) / 2 +
            Math.abs(edge.b.x - edge.t.x - th) / 2,
        );
        if (away <= Math.min(tw, th) * CURSOR_ARRIVED) awaitFrame(null);
      }

      const vx = (edge.l.v + edge.r.v) / 2;
      const vy = (edge.t.v + edge.b.v) / 2;
      const flow = Math.hypot(vx, vy);
      if (flow > 40) {
        const k = Math.min(elapsed * CURSOR_TURN, 1);
        const hx = heading.x + (vx / flow - heading.x) * k;
        const hy = heading.y + (vy / flow - heading.y) * k;
        const norm = Math.hypot(hx, hy) || 1;
        heading = { x: hx / norm, y: hy / norm };
      }
      const angle = Math.atan2(heading.y, heading.x);
      const give = Math.min(1, CURSOR_GIVE / Math.max(width, height, 1));
      const along = Math.min(Math.max(1 + stretch.x * give, 0.7), 1.8);
      const across = 1 / along;

      const presence = unitClamp(weights.presence.x);
      const solid = unitClamp(weights.solid.x);
      const glass = unitClamp(weights.glass.x);
      const beaded = unitClamp(weights.bead.x);
      const scale = Math.max(press.x, 0);

      const fine = (n: number) => n.toFixed(3);
      /* The glass refracts what lies under it: laid on a part of a pixel it
         is resampled at every step and shimmers, so it rests on whole
         device pixels. */
      const dpr = window.devicePixelRatio || 1;
      const snapped = (n: number) => (Math.round(n * dpr) / dpr).toFixed(2);
      put(host, "presence", "opacity", fine(presence));
      put(lens, "width", "width", `${snapped(width)}px`);
      put(lens, "height", "height", `${snapped(height)}px`);
      put(
        lens,
        "radius",
        "borderRadius",
        `${Math.max(radius.x, 0).toFixed(2)}px`,
      );
      put(
        lens,
        "lens",
        "transform",
        `translate3d(${snapped(edge.l.x)}px, ${snapped(edge.t.x)}px, 0) rotate(${fine(angle)}rad) scale(${fine(along * scale)}, ${fine(across * scale)}) rotate(${fine(-angle)}rad)`,
      );
      put(drop, "drop", "opacity", fine(beaded * beaded));
      put(
        drop,
        "absorb",
        "transform",
        `translate(-50%, -50%) scale(${fine((0.3 + 0.7 * beaded) * (1 + CURSOR_SWELL * unitClamp(weights.swell.x)))})`,
      );
      put(pane, "pane", "opacity", fine(glass * (1 - beaded) * (1 - solid)));
      put(prism, "prism", "opacity", fine(unitClamp(weights.lens.x)));
      put(bar, "caret", "opacity", fine(solid));
      put(corners, "brackets", "opacity", fine(unitClamp(weights.bracket.x)));
      put(
        corners,
        "spread",
        "transform",
        `scale(${fine(1 + (1 - unitClamp(weights.bracket.x)) * 0.25)})`,
      );
      put(text, "label", "opacity", fine(unitClamp(weights.label.x)));
      put(caption, "caption", "opacity", fine(unitClamp(weights.caption.x)));
      put(caption, "slide", "transform", `translateX(${centred.toFixed(2)}px)`);
      put(pin, "pin", "transform", `translate3d(${px}px, ${py}px, 0)`);
      put(pin, "presence-pin", "opacity", fine(presence));
      const ring = unitClamp(weights.ring.x);
      const arrowed = unitClamp(weights.arrow.x);
      const banned = unitClamp(weights.ban.x);
      const swapped = Math.max(ring, arrowed, banned);
      const grip = Math.max(press.x, 0);
      put(
        nub,
        "nub",
        "opacity",
        fine(unitClamp(weights.dot.x) * (1 - swapped)),
      );
      put(
        nub,
        "nub-scale",
        "transform",
        `scale(${fine((1 - swapped * 0.6) * (1 + unitClamp(weights.tap.x) * 0.8) * grip)})`,
      );
      put(hoop, "hoop", "opacity", fine(ring));
      put(
        hoop,
        "hoop-scale",
        "transform",
        `scale(${fine((0.4 + 0.6 * ring) * grip)})`,
      );
      put(arrow, "arrow", "opacity", fine(arrowed));
      put(
        arrow,
        "arrow-scale",
        "transform",
        `scale(${fine((0.4 + 0.6 * arrowed) * grip)})`,
      );
      put(ban, "ban", "opacity", fine(banned));
      put(ban, "ban-scale", "transform", `scale(${fine(0.4 + 0.6 * banned)})`);

      const resting =
        (!dirty || !pointer.present) &&
        (!snap || steady) &&
        busy < 0.002 &&
        goals.every(
          ([state, to]) =>
            Math.abs(state.v) < CURSOR_STILL &&
            Math.abs(state.x - to) < CURSOR_STILL,
        );
      if (resting) {
        cancelAnimationFrame(raf);
        raf = 0;
      }
    };

    const env = window.matchMedia(FINE_POINTER);
    const sync = () => {
      html.classList.toggle("reticle", env.matches);
      wake();
    };
    sync();
    env.addEventListener("change", sync);

    const sizing = new ResizeObserver(([entry]) => {
      slateWidth = entry?.borderBoxSize[0]?.inlineSize ?? 0;
      wake();
    });
    sizing.observe(caption);

    const watch = new MutationObserver(mark);
    watch.observe(document.body, {
      attributeFilter: ["data-cursor", "data-cursor-label", "data-dragging"],
      attributes: true,
      subtree: true,
    });
    window.addEventListener("pointerover", mark, { passive: true });
    window.addEventListener("pointermove", moved, { passive: true });
    window.addEventListener("resize", resized, { passive: true });
    window.addEventListener("scroll", scrolled, {
      capture: true,
      passive: true,
    });
    window.addEventListener("pointerdown", down, { passive: true });
    window.addEventListener("pointerup", up, { passive: true });
    window.addEventListener("blur", up);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      watch.disconnect();
      sizing.disconnect();
      env.removeEventListener("change", sync);
      window.removeEventListener("pointerover", mark);
      window.removeEventListener("pointermove", moved);
      window.removeEventListener("resize", resized);
      window.removeEventListener("scroll", scrolled, { capture: true });
      window.removeEventListener("pointerdown", down);
      window.removeEventListener("pointerup", up);
      window.removeEventListener("blur", up);
      html.classList.remove("reticle");
      released?.removeAttribute(CURSOR_RELEASED);
      awaitFrame(null);
      stopWatching();
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      data-reticle=""
      className="pointer-events-none fixed inset-0 [--glass-tone:saturate(1)] [--glass-tint:transparent] overflow-hidden opacity-0 [@media(hover:none),(pointer:coarse)]:hidden"
      ref={root}
      style={{ zIndex: Z_INDEX.TOOLTIP + 20 }}
    >
      <div
        className="absolute top-0 left-0 flex items-center justify-center will-change-transform"
        ref={body}
      >
        <span
          className="glass-lens [--glass-shadow:0_0_transparent] absolute top-1/2 left-1/2 size-8 rounded-full"
          ref={bead}
          style={{ transform: "translate(-50%, -50%)" }}
        />
        <span
          data-glass-skip=""
          className="glass-lens absolute inset-0 rounded-[inherit] [--glass-shadow:0_0_0_0.5px_color-mix(in_srgb,black_30%,transparent)] [--glass-tint:color-mix(in_srgb,white_5.6%,transparent)]"
          ref={sheet}
          style={{ opacity: 0 }}
        />
        <span
          className="glass-lens [--glass-shadow:0_0_transparent] absolute inset-0 [--glass-bend:0.32] [--glass-bezel:10]"
          ref={lensSheet}
          style={{ opacity: 0 }}
        />
        <span
          className="absolute inset-0 rounded-[inherit] bg-content"
          ref={caret}
          style={{ opacity: 0 }}
        />
        <span
          className="absolute -inset-px"
          ref={brackets}
          style={{ opacity: 0 }}
        >
          <i className="absolute top-0 left-0 size-3.5 rounded-tl-mark border-t-[1.5px] border-l-[1.5px] border-content" />
          <i className="absolute top-0 right-0 size-3.5 rounded-tr-mark border-t-[1.5px] border-r-[1.5px] border-content" />
          <i className="absolute bottom-0 left-0 size-3.5 rounded-bl-mark border-b-[1.5px] border-l-[1.5px] border-content" />
          <i className="absolute right-0 bottom-0 size-3.5 rounded-br-mark border-r-[1.5px] border-b-[1.5px] border-content" />
        </span>
        <span
          className="relative tabular-nums text-caption leading-none font-bold tracking-label whitespace-nowrap text-content uppercase"
          ref={words}
          style={{ opacity: 0 }}
        />
        <span
          className="absolute bottom-full left-0 mb-2.5 flex w-max max-w-[calc(100vw-2rem)] items-center gap-2 tabular-nums text-caption leading-none font-bold tracking-label whitespace-nowrap text-content uppercase"
          ref={slate}
          style={{ opacity: 0 }}
        >
          <span
            className="relative inline-grid min-w-0 overflow-hidden"
            ref={slateName}
          />
          <span
            className="relative inline-grid shrink-0 overflow-hidden border-l border-border-control pl-2 text-content-tertiary"
            hidden
            ref={slateYear}
          />
        </span>
      </div>
      <div
        className="absolute top-0 left-0 size-0"
        ref={dot}
        style={{ opacity: 0 }}
      >
        <span
          className="absolute top-[-2.5px] left-[-2.5px] size-[5px] rounded-full bg-content"
          ref={core}
        />
        <span
          className="absolute -top-2.5 -left-2.5 size-5 rounded-full border-[1.5px] border-content"
          ref={ringRef}
          style={{ opacity: 0 }}
        />
        <svg
          className="absolute -top-2 -left-2 size-4 text-content"
          fill="none"
          ref={arrowRef}
          strokeLinecap="round"
          strokeLinejoin="round"
          style={{ opacity: 0 }}
          viewBox="0 0 16 16"
        >
          <path
            d="M4.5 11.5L11.5 4.5M5.5 4.5h6v6"
            stroke="currentColor"
            strokeWidth="1.8"
          />
        </svg>
        <svg
          className="absolute -top-2 -left-2 size-4 text-content"
          fill="none"
          ref={banRef}
          strokeLinecap="round"
          style={{ opacity: 0 }}
          viewBox="0 0 16 16"
        >
          <g stroke="currentColor" strokeWidth="1.6">
            <circle cx="8" cy="8" r="5.5" />
            <path d="M4.1 4.1l7.8 7.8" />
          </g>
        </svg>
      </div>
    </div>
  );
}

export function Cursor() {
  const reduced = useReducedMotion();
  return reduced ? null : <Reticle />;
}

interface ShapeBox {
  bottom: number;
  left: number;
  right: number;
  top: number;
}

interface ShapeProbe<T> {
  children(node: T): readonly T[];
  painted(node: T): boolean;
  radius(node: T): string;
  rect(node: T): ShapeBox;
}

interface Shape<T> {
  box: ShapeBox;
  node: T;
  radius: number;
}

const FILLS = 0.85;
const OVERFLOWS = 1.2;
const DEPTH = 3;

const area = (box: ShapeBox) =>
  Math.max(box.right - box.left, 0) * Math.max(box.bottom - box.top, 0);

function radiusPx(value: string, width: number, height: number) {
  const first = value.trim().split(/\s+/)[0] ?? "";
  const n = Number.parseFloat(first);
  if (!Number.isFinite(n) || n <= 0) return 0;
  const px = first.endsWith("%") ? (n / 100) * Math.min(width, height) : n;
  return Math.min(px, Math.max(Math.min(width, height), 0) / 2);
}

function findShape<T>(target: T, probe: ShapeProbe<T>): Shape<T> {
  let node = target;
  for (let depth = 0; depth <= DEPTH; depth++) {
    const box = probe.rect(node);
    const width = box.right - box.left;
    const height = box.bottom - box.top;
    const radius = radiusPx(probe.radius(node), width, height);
    if (radius > 0 || probe.painted(node) || depth === DEPTH) {
      return { box, node, radius };
    }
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
    if (!stands) return { box, node, radius };
    node = best!;
  }
  const box = probe.rect(node);
  return { box, node, radius: 0 };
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

const SHAPE_MEMORY_MS = 600;
const known = new WeakMap<
  Element,
  { at: number; node: Element; radius: number }
>();

function shapeOf(target: HTMLElement, now = performance.now()) {
  const memo = known.get(target);
  if (memo && now - memo.at < SHAPE_MEMORY_MS && memo.node.isConnected) {
    return memo;
  }
  const named = target.dataset.cursorShape
    ? target.querySelector(target.dataset.cursorShape)
    : null;
  const shape = named
    ? findShape<Element>(named, { ...DOM_PROBE, painted: () => true })
    : findShape<Element>(target, DOM_PROBE);
  const next = { at: now, node: shape.node, radius: shape.radius };
  known.set(target, next);
  return next;
}
