"use client";

import { useEffect } from "react";
import { FEEL, hoverScale, pressScale } from "@/design/glass/feel";
import {
  drive,
  type Feel,
  feel,
  type Goal,
  reducedMotion,
  type Spring,
  spring,
} from "@/design/glass/spring";
import { clamp } from "@/motion/core/math";

const SELECTOR = ".liquid-touch";
const SURFACE = ".dock-surface";
const SURFACE_SELECTOR = `${SELECTOR}, ${SURFACE} a[href]`;
const OFF = ":disabled, [aria-disabled='true']";
const FIELD = ".liquid-field";

const GLOW_MOST = 160;
const GLOW_REST_SCALE = 4;

type Row = {
  wash: number;
  glow: number;
  far: number;
  lift: number;
  give: number;
  response: number;
  damping: number;
  glowResponse: number;
  glowDamping: number;
};

const row = (
  wash: number,
  glow: number,
  far: number,
  lift: number,
  give: number,
  response: number,
  damping: number,
  glowResponse: number,
): Row => ({
  wash,
  glow,
  far,
  lift,
  give,
  response,
  damping,
  glowResponse,
  glowDamping: 0.625,
});

const PROFILES = {
  cursor: {
    compact: row(1, 0.35, 50, 2.5, 60000, 0.25, 0.629, 0.262),
    lower: row(1, 1, 50, 2.25, 60000, 0.25, 0.375, 0.262),
    upper: row(0, 0.05, 25, 2, 70000, 0.25, 0.6, 0.314),
  },
  touch: {
    compact: row(1, 1, 50, 16, 2000, 0.4, 0.375, 0.262),
    lower: row(1, 1, 50, 16, 6000, 0.4, 0.375, 0.262),
    upper: row(0, 0.2, 50, 4, 24000, 0.36, 0.6, 0.314),
  },
};
const COMPACT_BELOW = 120;
const BLEND_FROM = 80;
const BLEND_TO = 160;

const BY_LONG = [
  "wash",
  "glow",
  "far",
  "response",
  "damping",
  "glowResponse",
  "glowDamping",
] as const;
const BY_SHORT = ["lift", "give"] as const;

type Profile = Row & { flex: Feel; glowFeel: Feel };

const byResponse = (response: number, damping: number) =>
  feel(((2 * Math.PI) / response) ** 2, damping);

function profileFor(width: number, height: number, touch: boolean): Profile {
  const set = touch ? PROFILES.touch : PROFILES.cursor;
  const long = Math.max(width, height);
  const short = Math.min(width, height);
  let values: Row;
  if (long < COMPACT_BELOW) values = set.compact;
  else {
    const span = BLEND_TO - BLEND_FROM;
    const along = clamp((long - BLEND_FROM) / span, 0, 1);
    const across = clamp((short - BLEND_FROM) / span, 0, 1);
    values = { ...set.lower };
    for (const key of BY_LONG) {
      values[key] = set.lower[key] + (set.upper[key] - set.lower[key]) * along;
    }
    for (const key of BY_SHORT) {
      values[key] = set.lower[key] + (set.upper[key] - set.lower[key]) * across;
    }
  }
  return {
    ...values,
    flex: byResponse(values.response, values.damping),
    glowFeel: byResponse(values.glowResponse, values.glowDamping),
  };
}

function flexOf(give: number, size: number, start: number, moved: number) {
  if (!moved || give <= 0) return 0;
  const inside = Math.abs(clamp(start + moved, 0, size) - start);
  return (Math.abs(moved) - inside) / give + inside / (give * 4);
}

interface Clipper {
  el: HTMLElement;
  x: boolean;
  y: boolean;
  mx: number;
  my: number;
}

interface Room {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

const PAINTS = /\b(paint|strict|content)\b/;

function clippersOf(el: HTMLElement): Clipper[] {
  const list: Clipper[] = [];
  for (
    let node = el.parentElement;
    node && node !== document.body && node !== document.documentElement;
    node = node.parentElement
  ) {
    const style = getComputedStyle(node);
    const paints = PAINTS.test(style.contain);
    const x = paints || style.overflowX !== "visible";
    const y = paints || style.overflowY !== "visible";
    if (!x && !y) continue;
    const margin = (axis: string) =>
      !paints && axis === "clip"
        ? Number.parseFloat(style.overflowClipMargin) || 0
        : 0;
    list.push({
      el: node,
      x,
      y,
      mx: margin(style.overflowX),
      my: margin(style.overflowY),
    });
  }
  return list;
}

function roomOf(clippers: readonly Clipper[]): Room | null {
  if (!clippers.length) return null;
  const room = {
    left: -Infinity,
    right: Infinity,
    top: -Infinity,
    bottom: Infinity,
  };
  for (const { el, x, y, mx, my } of clippers) {
    const r = el.getBoundingClientRect();
    if (x) {
      const left = r.left + el.clientLeft - mx;
      room.left = Math.max(room.left, left);
      room.right = Math.min(room.right, left + el.clientWidth + 2 * mx);
    }
    if (y) {
      const top = r.top + el.clientTop - my;
      room.top = Math.max(room.top, top);
      room.bottom = Math.min(room.bottom, top + el.clientHeight + 2 * my);
    }
  }
  return room;
}

function fitAxis(
  scale: number,
  shift: number,
  c: number,
  size: number,
  lo: number,
  hi: number,
): [number, number] {
  if (!(c - size / 2 >= lo - 0.5 && c + size / 2 <= hi + 0.5) || size <= 0) {
    return [scale, shift];
  }
  const fitted =
    scale > 1 ? Math.min(scale, Math.max((hi - lo) / size, 1)) : scale;
  const half = (fitted * size) / 2;
  return [fitted, clamp(shift, lo + half - c, hi - half - c)];
}

interface Touch {
  box: { cx: number; cy: number; w: number; h: number };
  clippers: Clipper[] | null;
  room: Room | null;
  shown: { x: number; y: number };
  down: boolean;
  el: HTMLElement;
  field: boolean;
  glows: boolean;
  hover: boolean;
  profile: Profile;
  rect: DOMRect;
  stale: boolean;
  start: { x: number; y: number };
  sx: Spring;
  sy: Spring;
  hx: Spring;
  hy: Spring;
  dx: Spring;
  dy: Spring;
  glow: Spring;
  wash: Spring;
  glowScale: Spring;
  gx: Spring;
  gy: Spring;
  written: Map<string, string>;
}

const TEXT = "input, textarea, [contenteditable='true'], [contenteditable='']";

function startLiquidTouch() {
  const touches = new Map<HTMLElement, Touch>();
  let hovered: Touch | null = null;
  let pointer = { x: 0, y: 0 };
  let fine = true;
  const motion = reducedMotion();

  const touchOf = (el: HTMLElement): Touch => {
    let touch = touches.get(el);
    if (!touch) {
      const rect = el.getBoundingClientRect();
      touch = {
        box: { cx: 0, cy: 0, w: 0, h: 0 },
        clippers: null,
        room: null,
        shown: { x: 0, y: 0 },
        down: false,
        el,
        field: el.matches(FIELD),
        glows: false,
        hover: false,
        profile: profileFor(rect.width, rect.height, false),
        rect,
        stale: false,
        start: { x: 0, y: 0 },
        sx: spring(1),
        sy: spring(1),
        hx: spring(1),
        hy: spring(1),
        dx: spring(),
        dy: spring(),
        glow: spring(),
        wash: spring(),
        glowScale: spring(GLOW_REST_SCALE),
        gx: spring(),
        gy: spring(),
        written: new Map(),
      };
      touches.set(el, touch);
      measure(touch, rect);
    }
    return touch;
  };

  function measure(touch: Touch, rect: DOMRect) {
    touch.box = {
      cx: rect.left + rect.width / 2 - touch.shown.x,
      cy: rect.top + rect.height / 2 - touch.shown.y,
      w: touch.el.offsetWidth,
      h: touch.el.offsetHeight,
    };
    touch.clippers ??= clippersOf(touch.el);
    touch.room = roomOf(touch.clippers);
  }

  const clear = (touch: Touch, name: string) => {
    if (name.startsWith("data-")) touch.el.removeAttribute(name);
    else touch.el.style.removeProperty(name);
  };

  const put = (touch: Touch, name: string, value: string | null) => {
    const known = touch.written.get(name);
    if (value === null ? known === undefined : known === value) return;
    if (value === null) {
      touch.written.delete(name);
      clear(touch, name);
    } else {
      touch.written.set(name, value);
      if (name.startsWith("data-")) touch.el.setAttribute(name, value);
      else touch.el.style.setProperty(name, value);
    }
  };

  const goals = (): Goal[] => {
    const list: Goal[] = [];
    for (const touch of touches.values()) {
      if (touch.stale) {
        touch.rect = touch.el.getBoundingClientRect();
        touch.stale = false;
        measure(touch, touch.rect);
      }
      const { rect, profile, start, down, field } = touch;
      const { width: w, height: h } = rect;
      const moved =
        down && !field
          ? {
              x: pointer.x - rect.left - start.x,
              y: pointer.y - rect.top - start.y,
            }
          : { x: 0, y: 0 };
      const lift = (Math.max(w, h) + profile.lift) / Math.max(w, h, 1);
      const base = down
        ? fine
          ? pressScale(w, h)
          : { sx: lift, sy: lift }
        : { sx: 1, sy: 1 };
      const swell =
        touch.hover && fine && !down ? hoverScale(w, h) : { sx: 1, sy: 1 };
      const a = flexOf(profile.give, w, start.x, moved.x);
      const b = flexOf(profile.give, h, start.y, moved.y);
      list.push(
        [touch.sx, base.sx + a - b, fine ? FEEL.press : profile.flex],
        [touch.sy, base.sy - a + b, fine ? FEEL.press : profile.flex],
        [touch.dx, w * a * Math.sign(moved.x), profile.flex],
        [touch.dy, h * b * Math.sign(moved.y), profile.flex],
        [touch.hx, swell.sx, FEEL.hover],
        [touch.hy, swell.sy, FEEL.hover],
      );
      glowGoals(list, touch, start, moved);
    }
    return list;
  };

  const glowGoals = (
    list: Goal[],
    touch: Touch,
    start: { x: number; y: number },
    moved: { x: number; y: number },
  ) => {
    if (!touch.glows) return;
    const { profile, down } = touch;
    const { width: w, height: h } = touch.rect;
    const far = Math.hypot(moved.x, moved.y) > profile.far;
    const glow = profile.glowFeel;
    list.push(
      [touch.glow, down ? profile.glow * (far ? 0.5 : 1) : 0, glow],
      [touch.wash, down ? profile.wash : 0, glow],
      [touch.glowScale, down ? (far ? 2 : 1) : GLOW_REST_SCALE, glow],
      [touch.gx, down ? clamp(start.x + moved.x, 0, w) : touch.gx.x, glow],
      [touch.gy, down ? clamp(start.y + moved.y, 0, h) : touch.gy.x, glow],
    );
  };

  const draw = () => {
    const still = motion.matches;
    for (const touch of touches.values()) {
      let sx = touch.sx.x * touch.hx.x;
      let sy = touch.sy.x * touch.hy.x;
      let x = touch.dx.x;
      let y = touch.dy.x;
      const { box, room } = touch;
      if (room) {
        [sx, x] = fitAxis(sx, x, box.cx, box.w, room.left, room.right);
        [sy, y] = fitAxis(sy, y, box.cy, box.h, room.top, room.bottom);
      }
      const rest =
        still ||
        (Math.abs(sx - 1) < 0.0008 &&
          Math.abs(sy - 1) < 0.0008 &&
          Math.abs(x) < 0.02 &&
          Math.abs(y) < 0.02);
      touch.shown = rest ? { x: 0, y: 0 } : { x, y };
      put(
        touch,
        "transform",
        rest
          ? null
          : `translate(${x.toFixed(2)}px, ${y.toFixed(2)}px) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`,
      );
      const dark =
        still ||
        !touch.glows ||
        (touch.glow.x < 0.002 && touch.wash.x < 0.002 && !touch.down);
      put(touch, "data-touch-glow", dark ? null : "");
      if (!dark) {
        const { width, height } = touch.rect;
        const radius =
          (Math.min(1.5 * Math.min(width, height), GLOW_MOST) / 2) *
          touch.glowScale.x;
        put(touch, "--touch-glow-x", `${touch.gx.x.toFixed(1)}px`);
        put(touch, "--touch-glow-y", `${touch.gy.x.toFixed(1)}px`);
        put(touch, "--touch-glow-r", `${radius.toFixed(1)}px`);
        put(touch, "--touch-glow-a", touch.glow.x.toFixed(3));
        put(touch, "--touch-wash-a", touch.wash.x.toFixed(3));
      }
      const settled = [
        touch.sx,
        touch.sy,
        touch.hx,
        touch.hy,
        touch.glow,
      ].every((state) => Math.abs(state.v) < 0.01);
      if (rest && dark && settled && !touch.hover && !touch.down) {
        for (const name of touch.written.keys()) clear(touch, name);
        touches.delete(touch.el);
      }
    }
  };

  const loop = drive(goals, draw, () => false);

  const usable = (el: Element | null): el is HTMLElement =>
    el instanceof HTMLElement && !el.matches(OFF);

  const glassUnder = (hit: EventTarget | null) => {
    if (!(hit instanceof Element)) return null;
    const own = hit.closest<HTMLElement>(
      hit.closest(SURFACE) ? SURFACE_SELECTOR : SELECTOR,
    );
    return usable(own) ? own : null;
  };

  const hover = (el: HTMLElement | null) => {
    if (hovered && hovered.el !== el) hovered.hover = false;
    hovered = el ? touchOf(el) : null;
    if (hovered) {
      hovered.hover = true;
      hovered.stale = true;
    }
  };

  const onMove = (event: PointerEvent) => {
    pointer = { x: event.clientX, y: event.clientY };
    fine = event.pointerType !== "touch";
    if (!fine && event.buttons === 0) return;
    const before = hovered;
    hover(glassUnder(event.target));
    if (hovered !== before || hovered?.down) loop.wake();
  };

  const onDown = (event: PointerEvent) => {
    if (event.button !== 0) return;
    pointer = { x: event.clientX, y: event.clientY };
    fine = event.pointerType !== "touch";
    hover(glassUnder(event.target));
    if (!hovered) return;
    press(hovered, !fine, {
      x: pointer.x,
      y: pointer.y,
    });
  };

  const press = (
    touch: Touch,
    finger: boolean,
    at: { x: number; y: number } | null,
  ) => {
    const rect = touch.el.getBoundingClientRect();
    touch.rect = rect;
    measure(touch, rect);
    touch.profile = profileFor(rect.width, rect.height, finger);
    touch.start = at
      ? {
          x: clamp(at.x - rect.left, 0, rect.width),
          y: clamp(at.y - rect.top, 0, rect.height),
        }
      : { x: rect.width / 2, y: rect.height / 2 };
    touch.glows =
      Boolean(at) &&
      (touch.written.has("data-touch-glow") ||
        getComputedStyle(touch.el).backgroundImage === "none");
    if (!touch.down && touch.glows) {
      touch.glow.v = 0;
      touch.glowScale.x = 1;
      touch.glowScale.v = 0;
      touch.gx.x = touch.start.x;
      touch.gy.x = touch.start.y;
      touch.gx.v = touch.gy.v = 0;
    }
    touch.down = true;
    loop.wake();
  };

  const release = () => {
    for (const touch of touches.values()) touch.down = false;
    loop.wake();
  };

  const onUp = (event: PointerEvent) => {
    release();
    if (event.pointerType === "touch") hover(null);
  };

  const onLeave = (event: PointerEvent) => {
    if (event.relatedTarget) return;
    hover(null);
    loop.wake();
  };

  const PRESS_KEYS = new Set([" ", "Enter"]);
  const onKeyDown = (event: KeyboardEvent) => {
    if (!PRESS_KEYS.has(event.key) || event.repeat) return;
    if (event.target instanceof Element && event.target.matches(TEXT)) return;
    const el = glassUnder(event.target);
    if (!el) return;
    press(touchOf(el), false, null);
  };

  const onKeyUp = (event: KeyboardEvent) => {
    if (PRESS_KEYS.has(event.key)) release();
  };

  const onScroll = () => {
    if (!touches.size) return;
    for (const touch of touches.values()) touch.stale = true;
    loop.wake();
  };

  const listen: [keyof WindowEventMap, EventListener][] = [
    ["pointermove", onMove as EventListener],
    ["pointerdown", onDown as EventListener],
    ["pointerup", onUp as EventListener],
    ["pointercancel", onUp as EventListener],
    ["pointerout", onLeave as EventListener],
    ["keydown", onKeyDown as EventListener],
    ["keyup", onKeyUp as EventListener],
    ["blur", release],
  ];
  for (const [name, fn] of listen) {
    window.addEventListener(name, fn, { passive: true });
  }
  window.addEventListener("scroll", onScroll, { capture: true, passive: true });

  return () => {
    loop.stop();
    for (const [name, fn] of listen) window.removeEventListener(name, fn);
    window.removeEventListener("scroll", onScroll, { capture: true });
    for (const touch of touches.values()) {
      for (const name of touch.written.keys()) clear(touch, name);
    }
    touches.clear();
  };
}

export function LiquidTouch(): null {
  useEffect(() => startLiquidTouch(), []);
  return null;
}
