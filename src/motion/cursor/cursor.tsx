"use client";

import { useEffect, useRef } from "react";
import { Z_INDEX } from "@/design/tokens/shape";
import { FINE_POINTER } from "@/motion/core/engine";
import { clamp, feel } from "@/motion/core/math";
import { useReducedMotion } from "@/motion/core/react";
import {
  type Box,
  contains,
  distance,
  edgeLeads,
  grown,
  magnet,
  quantise,
  Spring,
  Spring2,
  stretch,
  Velocity,
} from "./physics";
import { type Mode, resolve, snaps, type Target } from "./resolve";
import "./cursor.css";

const FOLLOW = feel({ duration: 0.28, bounce: 0.16 });
const LEAD = feel({ duration: 0.25, bounce: 0.14 });
const TRAIL = feel({ duration: 0.36, bounce: 0.04 });
const JELLY = feel({ duration: 0.4, bounce: 0.46 });
const FADE = feel({ duration: 0.42, bounce: 0 });
const GLYPH = feel({ duration: 0.26, bounce: 0.3 });
const PRESS = feel({ duration: 0.3, bounce: 0.5 });

const LEAD_TIME = 0.028;
const LEAD_MOST = 32;
const STRETCH_GAIN = 1 / 3600;
const STRETCH_MOST = 0.42;
const STRETCH_GIVE = 40;
const MAGNET_GAIN = 0.14;
const MAGNET_MOST = 3;
const HOLD = 14;
const ARRIVED = 0.3;
const CAPTION_GAP = 10;
const CAPTION_MARGIN = 12;
const MOST_DT = 1 / 15;
const BEAD = 32;

const RELEASED = "data-reticle-off";
const AWAITED = "data-reticle-wait";

const SLATE = /^(.*\S)\s+\((\d{4}(?: · [^)]+)?|\d+ seasons?)\)(?:,\s*(.+))?$/;

const TICKER_RESIZE: KeyframeAnimationOptions = {
  duration: 280,
  easing: "cubic-bezier(0.22, 1, 0.36, 1)",
};

type Layer = "bead" | "caret" | "label" | "lens" | "sheet";
type Glyph = "arrow" | "ban" | "dot" | "ring" | "tap";

interface Look {
  h: number;
  layers: Layer[];
  r: number;
  w: number;
}

const LOOKS: Record<Mode, Look> = {
  action: { h: 0, layers: ["sheet"], r: 0, w: 0 },
  blocked: { h: 0, layers: [], r: 0, w: 0 },
  card: { h: 0, layers: ["lens"], r: 0, w: 0 },
  drag: { h: 42, layers: ["sheet", "label"], r: 21, w: 92 },
  idle: { h: 30, layers: ["bead"], r: 15, w: 30 },
  inside: { h: 44, layers: ["bead"], r: 22, w: 44 },
  point: { h: 0, layers: [], r: 0, w: 0 },
  text: { h: 24, layers: ["caret"], r: 1, w: 2 },
};

function glyphOf({ link, mode }: Target): Glyph | null {
  switch (mode) {
    case "action":
      return link ? "arrow" : "tap";
    case "blocked":
      return "ban";
    case "card":
      return link ? "arrow" : "dot";
    case "inside":
      return link ? "arrow" : "ring";
    case "idle":
    case "point":
      return "dot";
    default:
      return null;
  }
}

const IDLE: Target = {
  corner: 0,
  element: null,
  hidden: false,
  label: "",
  link: false,
  measure: null,
  mode: "idle",
  pad: 0,
};

function Reticle() {
  const root = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const host = root.current;
    if (!host) return;
    const part = <T extends Element = HTMLElement>(name: string) =>
      host.querySelector<T & Element>(`[data-part="${name}"]`)!;
    const body = part("body");
    const layers: Record<Layer, HTMLElement> = {
      bead: part("bead"),
      caret: part("caret"),
      label: part("label"),
      lens: part("lens"),
      sheet: part("sheet"),
    };
    const caption = part("caption");
    const slateName = part("slate-name");
    const slateYear = part("slate-year");
    const pin = part("pin");
    const glyphs = {
      arrow: part("arrow"),
      ban: part("ban"),
      dot: part("dot"),
      ring: part("ring"),
    };

    const html = document.documentElement;

    const edge = {
      bottom: new Spring(),
      left: new Spring(),
      right: new Spring(),
      top: new Spring(),
    };
    const radius = new Spring(15);
    const smear = new Spring2();
    const press = new Spring(1);
    const held = new Spring();
    const presence = new Spring();
    const opacity: Record<Layer, Spring> = {
      bead: new Spring(1),
      caret: new Spring(),
      label: new Spring(),
      lens: new Spring(),
      sheet: new Spring(),
    };
    const captionShown = new Spring();
    const glyph: Record<Glyph, Spring> = {
      arrow: new Spring(),
      ban: new Spring(),
      dot: new Spring(1),
      ring: new Spring(),
      tap: new Spring(),
    };
    const hand = new Velocity();
    const pointer = { present: false, x: 0, y: 0 };

    let target: Target = IDLE;
    let goal: Box | null = null;
    let lastBox: Box | null = null;
    let dirty = true;
    let holding = false;
    let landed = false;
    let pressed = false;
    let exact = false;
    let raf = 0;
    let last = 0;
    let released: HTMLElement | null = null;
    let awaited: HTMLElement | null = null;
    let slated = "";
    let slatedAt = 0;
    let captionSize = { h: 0, w: 0 };
    let labelSize = { h: 0, w: 0 };

    const written = new Map<string, string>();
    const put = (
      element: HTMLElement | SVGElement,
      property: "borderRadius" | "height" | "opacity" | "transform" | "width",
      value: string,
    ) => {
      const memo = `${element.dataset.part ?? "root"}:${property}`;
      if (written.get(memo) === value) return;
      written.set(memo, value);
      element.style[property] = value;
    };

    const awaitFrame = (card: HTMLElement | null) => {
      if (card === awaited) return;
      awaited?.removeAttribute(AWAITED);
      card?.setAttribute(AWAITED, "");
      awaited = card;
    };
    const release = (element: HTMLElement | null) => {
      if (element === released) return;
      released?.removeAttribute(RELEASED);
      element?.setAttribute(RELEASED, "");
      released = element;
    };

    const sizes = new ResizeObserver(() => wake());
    let watched: HTMLElement | null = null;
    const watch = (element: HTMLElement | null) => {
      if (element === watched) return;
      if (watched) sizes.unobserve(watched);
      if (element) sizes.observe(element);
      watched = element;
    };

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
        TICKER_RESIZE,
      );
    };
    const slate = (label: string, x: number) => {
      if (label === slated) return;
      const still = captionShown.x < 0.06;
      const way = x >= slatedAt ? 1 : -1;
      slated = label;
      slatedAt = x;
      const [, title = label, made = ""] = SLATE.exec(label) ?? [];
      roll(slateName, title, way, still);
      roll(slateYear, made, way, still);
      slateYear.hidden = !made;
    };

    const commit = (next: Target) => {
      const keep =
        snaps(target) &&
        !snaps(next) &&
        !next.hidden &&
        !(
          next.mode === "drag" && next.element?.hasAttribute("data-dragging")
        ) &&
        target.element?.isConnected &&
        lastBox !== null &&
        contains(grown(lastBox, HOLD), pointer.x, pointer.y);
      holding = Boolean(keep);
      if (keep) return;

      if (next.element !== target.element || next.mode !== target.mode) {
        awaitFrame(next.mode === "card" ? next.element : null);
        watch(snaps(next) ? next.element : null);
        lastBox = null;
      }
      target = next;
      release(next.hidden ? next.element : null);
      if (next.mode === "drag" && next.label)
        layers.label.textContent = next.label;
    };

    const wake = () => {
      if (raf) return;
      last = performance.now();
      raf = requestAnimationFrame(frame);
    };

    const frame = (now: number) => {
      raf = requestAnimationFrame(frame);
      const dt = Math.min((now - last) / 1000, MOST_DT);
      last = now;
      if (dt <= 0) return;

      if (dirty && pointer.present) {
        dirty = false;
        commit(resolve(pointer.x, pointer.y));
      }

      const hidden = target.hidden || !pointer.present;
      const look = LOOKS[target.mode];
      const [vx, vy] = hand.read(now / 1000);

      let moving = false;
      if (target.measure && target.element?.isConnected) {
        const box = target.measure();
        moving =
          lastBox === null ||
          Math.abs(box.left - lastBox.left) > 0.25 ||
          Math.abs(box.top - lastBox.top) > 0.25 ||
          Math.abs(box.right - lastBox.right) > 0.25 ||
          Math.abs(box.bottom - lastBox.bottom) > 0.25;
        lastBox = box;
        const pull =
          target.mode === "action"
            ? {
                x: magnet(
                  pointer.x - (box.left + box.right) / 2,
                  MAGNET_GAIN,
                  MAGNET_MOST,
                ),
                y: magnet(
                  pointer.y - (box.top + box.bottom) / 2,
                  MAGNET_GAIN,
                  MAGNET_MOST,
                ),
              }
            : { x: 0, y: 0 };
        goal = {
          bottom: box.bottom + target.pad + pull.y,
          left: box.left - target.pad + pull.x,
          right: box.right + target.pad + pull.x,
          top: box.top - target.pad + pull.y,
        };
      } else {
        const ahead = Math.hypot(vx, vy) * LEAD_TIME;
        const k = ahead > LEAD_MOST ? LEAD_MOST / ahead : 1;
        const cx = pointer.x + vx * LEAD_TIME * k;
        const cy = pointer.y + vy * LEAD_TIME * k;
        goal = {
          bottom: cy + look.h / 2,
          left: cx - look.w / 2,
          right: cx + look.w / 2,
          top: cy - look.h / 2,
        };
      }
      const wrapped = target.measure !== null;
      const gw = goal.right - goal.left;
      const gh = goal.bottom - goal.top;
      const goalRadius = wrapped
        ? Math.min(target.corner + target.pad, gw / 2, gh / 2)
        : look.r;

      if (hidden && presence.x < 0.02) landed = false;
      if (!landed && pointer.present && !hidden) {
        for (const side of ["left", "top", "right", "bottom"] as const)
          edge[side].jump(goal[side]);
        radius.jump(goalRadius);
        landed = true;
      }

      let settled = true;
      for (const side of ["left", "top", "right", "bottom"] as const) {
        const spring = edge[side];
        const tune = wrapped
          ? edgeLeads(side, spring.x, goal[side])
            ? LEAD
            : TRAIL
          : FOLLOW;
        settled = spring.step(goal[side], dt, tune) && settled;
      }
      settled =
        radius.step(goalRadius, dt, wrapped ? TRAIL : FOLLOW) && settled;
      settled = held.step(wrapped ? 1 : 0, dt, FADE) && settled;

      const w = Math.max(edge.right.x - edge.left.x, 0);
      const h = Math.max(edge.bottom.x - edge.top.x, 0);
      const cx = (edge.left.x + edge.right.x) / 2;
      const cy = (edge.top.x + edge.bottom.x) / 2;

      const ex = (edge.left.v + edge.right.v) / 2;
      const ey = (edge.top.v + edge.bottom.v) / 2;
      const free = 1 - clamp(held.x, 0, 1);
      const give = Math.min(1, STRETCH_GIVE / Math.max(w, h, 1));
      let sx = ex * STRETCH_GAIN * free * give;
      let sy = ey * STRETCH_GAIN * free * give;
      const sm = Math.hypot(sx, sy);
      if (sm > STRETCH_MOST) {
        sx *= STRETCH_MOST / sm;
        sy *= STRETCH_MOST / sm;
      }
      settled = smear.step(sx, sy, dt, JELLY) && settled;

      const pressGoal = pressed
        ? 1 - Math.min(12 / Math.max(w, h, 1), 0.12)
        : 1;
      settled = press.step(pressGoal, dt, PRESS) && settled;
      settled = presence.step(hidden ? 0 : 1, dt, FADE) && settled;

      for (const layer of Object.keys(opacity) as Layer[])
        settled =
          opacity[layer].step(look.layers.includes(layer) ? 1 : 0, dt, FADE) &&
          settled;
      settled =
        captionShown.step(
          target.mode === "card" && target.label ? 1 : 0,
          dt,
          FADE,
        ) && settled;
      const shown = glyphOf(target);
      for (const name of Object.keys(glyph) as Glyph[])
        settled =
          glyph[name].step(shown === name ? 1 : 0, dt, GLYPH) && settled;

      if (target.mode === "card") slate(target.label, cx);
      if (awaited && goal) {
        const now = {
          bottom: edge.bottom.x,
          left: edge.left.x,
          right: edge.right.x,
          top: edge.top.x,
        };
        if (distance(now, goal) <= Math.min(gw, gh) * ARRIVED) awaitFrame(null);
      }

      const dpr = window.devicePixelRatio || 1;
      const px = (n: number) => Math.round(n * dpr) / dpr;
      const at = clamp(presence.x, 0, 1);
      const amount = Math.hypot(smear.x.x, smear.y.x);
      const [a, b, c, d] = stretch(smear.x.x, smear.y.x, amount);
      const squeeze = Math.max(press.x, 0);
      const flat = amount < 0.001 && Math.abs(squeeze - 1) < 0.001;

      const lw = exact ? px(w) : quantise(w);
      const lh = exact ? px(h) : quantise(h);
      const kx = lw ? w / lw : 1;
      const ky = lh ? h / lh : 1;
      const layoutRadius = Math.min(
        Math.max(radius.x, 0) / ((kx + ky) / 2 || 1),
        Math.min(lw, lh) / 2,
      );
      put(host, "opacity", at.toFixed(3));
      put(body, "width", `${lw}px`);
      put(body, "height", `${lh}px`);
      put(body, "borderRadius", `${layoutRadius.toFixed(2)}px`);
      put(
        body,
        "transform",
        flat && exact
          ? `translate3d(${px(edge.left.x)}px, ${px(edge.top.x)}px, 0)`
          : `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${d.toFixed(4)}, 0, 0) scale(${squeeze.toFixed(4)}) translate(${(-w / 2).toFixed(2)}px, ${(-h / 2).toFixed(2)}px) scale(${kx.toFixed(4)}, ${ky.toFixed(4)})`,
      );
      for (const layer of Object.keys(opacity) as Layer[])
        put(layers[layer], "opacity", clamp(opacity[layer].x, 0, 1).toFixed(3));

      const absorbed = 0.35 + 0.65 * clamp(opacity.bead.x, 0, 1);
      const beadScale = (Math.min(w, h) / BEAD) * absorbed * squeeze;
      put(
        layers.bead,
        "transform",
        `translate3d(${cx.toFixed(2)}px, ${cy.toFixed(2)}px, 0) matrix(${a.toFixed(4)}, ${b.toFixed(4)}, ${c.toFixed(4)}, ${d.toFixed(4)}, 0, 0) scale(${beadScale.toFixed(4)}) translate(-50%, -50%)`,
      );
      put(
        layers.label,
        "transform",
        `translate3d(${(cx - labelSize.w / 2).toFixed(2)}px, ${(cy - labelSize.h / 2).toFixed(2)}px, 0)`,
      );

      const capX = clamp(
        cx - captionSize.w / 2,
        CAPTION_MARGIN,
        window.innerWidth - CAPTION_MARGIN - captionSize.w,
      );
      const capY = edge.top.x - CAPTION_GAP - captionSize.h;
      put(caption, "opacity", clamp(captionShown.x, 0, 1).toFixed(3));
      put(
        caption,
        "transform",
        `translate3d(${capX.toFixed(2)}px, ${capY.toFixed(2)}px, 0)`,
      );

      put(pin, "transform", `translate3d(${pointer.x}px, ${pointer.y}px, 0)`);
      const grip = Math.max(press.x, 0);
      const ring = clamp(glyph.ring.x, 0, 1);
      const arrow = clamp(glyph.arrow.x, 0, 1);
      const ban = clamp(glyph.ban.x, 0, 1);
      const tap = clamp(glyph.tap.x, 0, 1);
      const dot = clamp(Math.max(glyph.dot.x, tap), 0, 1);
      put(glyphs.dot, "opacity", dot.toFixed(3));
      put(
        glyphs.dot,
        "transform",
        `scale(${((0.4 + 0.6 * dot) * (1 + tap * 0.7) * grip).toFixed(3)})`,
      );
      put(glyphs.ring, "opacity", ring.toFixed(3));
      put(
        glyphs.ring,
        "transform",
        `scale(${((0.4 + 0.6 * ring) * grip).toFixed(3)})`,
      );
      put(glyphs.arrow, "opacity", arrow.toFixed(3));
      put(
        glyphs.arrow,
        "transform",
        `scale(${((0.4 + 0.6 * arrow) * grip).toFixed(3)})`,
      );
      put(glyphs.ban, "opacity", ban.toFixed(3));
      put(glyphs.ban, "transform", `scale(${(0.4 + 0.6 * ban).toFixed(3)})`);

      const still = Math.hypot(vx, vy) < 1;
      const resting = settled && !moving && !dirty && still;
      exact = settled && !moving;
      if (resting) {
        cancelAnimationFrame(raf);
        raf = 0;
        if (!flat || lw !== px(w) || lh !== px(h)) wake();
      }
    };

    const onMove = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      const samples = event.getCoalescedEvents?.() ?? [];
      for (const sample of samples.length ? samples : [event])
        hand.add(sample.clientX, sample.clientY, sample.timeStamp / 1000);
      pointer.x = event.clientX;
      pointer.y = event.clientY;
      if (!pointer.present) {
        pointer.present = true;
        dirty = true;
      }
      if (holding) dirty = true;
      wake();
    };
    const onOver = () => {
      dirty = true;
      wake();
    };
    const onOut = (event: MouseEvent) => {
      if (event.relatedTarget) return;
      pointer.present = false;
      hand.reset();
      wake();
    };
    const onScroll = () => {
      dirty = true;
      wake();
    };
    const onDown = (event: PointerEvent) => {
      if (event.pointerType !== "mouse") return;
      pressed = true;
      wake();
    };
    const onUp = () => {
      pressed = false;
      dirty = true;
      wake();
    };

    const env = window.matchMedia(FINE_POINTER);
    const sync = () => {
      html.classList.toggle("reticle", env.matches);
      wake();
    };
    sync();
    env.addEventListener("change", sync);

    const measured = new ResizeObserver((entries) => {
      for (const entry of entries) {
        const size = {
          h: entry.borderBoxSize[0]?.blockSize ?? 0,
          w: entry.borderBoxSize[0]?.inlineSize ?? 0,
        };
        if (entry.target === caption) captionSize = size;
        else labelSize = size;
      }
      wake();
    });
    measured.observe(caption);
    measured.observe(layers.label);

    const mutations = new MutationObserver(onOver);
    mutations.observe(document.body, {
      attributeFilter: [
        "aria-disabled",
        "data-cursor",
        "data-cursor-label",
        "data-dragging",
        "disabled",
      ],
      attributes: true,
      subtree: true,
    });
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerover", onOver, { passive: true });
    document.addEventListener("mouseout", onOut, { passive: true });
    window.addEventListener("scroll", onScroll, {
      capture: true,
      passive: true,
    });
    window.addEventListener("resize", onScroll, { passive: true });
    window.addEventListener("pointerdown", onDown, { passive: true });
    window.addEventListener("pointerup", onUp, { passive: true });
    window.addEventListener("blur", onUp);
    wake();

    return () => {
      cancelAnimationFrame(raf);
      mutations.disconnect();
      measured.disconnect();
      sizes.disconnect();
      env.removeEventListener("change", sync);
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerover", onOver);
      document.removeEventListener("mouseout", onOut);
      window.removeEventListener("scroll", onScroll, { capture: true });
      window.removeEventListener("resize", onScroll);
      window.removeEventListener("pointerdown", onDown);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("blur", onUp);
      html.classList.remove("reticle");
      release(null);
      awaitFrame(null);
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
      <span
        className="glass-lens absolute top-0 left-0 size-8 origin-top-left rounded-full will-change-transform [--glass-shadow:0_0_transparent]"
        data-part="bead"
      />
      <div
        className="absolute top-0 left-0 origin-top-left will-change-transform"
        data-part="body"
      >
        <span
          className="glass-lens absolute inset-0 rounded-[inherit] [--glass-shadow:0_0_0_0.5px_color-mix(in_srgb,black_30%,transparent)] [--glass-tint:color-mix(in_srgb,white_5.6%,transparent)]"
          data-glass-skip=""
          data-part="sheet"
          style={{ opacity: 0 }}
        />
        <span
          className="glass-lens [--glass-shadow:0_0_transparent] absolute inset-0 rounded-[inherit] [--glass-bend:0.32] [--glass-bezel:10]"
          data-part="lens"
          style={{ opacity: 0 }}
        />
        <span
          className="absolute inset-0 rounded-[inherit] bg-content"
          data-part="caret"
          style={{ opacity: 0 }}
        />
      </div>
      <span
        className="absolute top-0 left-0 tabular-nums text-caption leading-none font-bold tracking-label whitespace-nowrap text-content uppercase"
        data-part="label"
        style={{ opacity: 0 }}
      />
      <span
        className="absolute top-0 left-0 flex w-max max-w-[calc(100vw-2rem)] items-center gap-2 tabular-nums text-caption leading-none font-bold tracking-label whitespace-nowrap text-content uppercase"
        data-part="caption"
        style={{ opacity: 0 }}
      >
        <span
          className="relative inline-grid min-w-0 overflow-hidden"
          data-part="slate-name"
        />
        <span
          className="relative inline-grid shrink-0 overflow-hidden border-l border-border-control pl-2 text-content-tertiary"
          data-part="slate-year"
          hidden
        />
      </span>
      <div className="absolute top-0 left-0 size-0" data-part="pin">
        <span
          className="absolute top-[-2.5px] left-[-2.5px] size-[5px] rounded-full bg-content"
          data-part="dot"
        />
        <span
          className="absolute -top-2.5 -left-2.5 size-5 rounded-full border-[1.5px] border-content"
          data-part="ring"
          style={{ opacity: 0 }}
        />
        <svg
          className="absolute -top-2 -left-2 size-4 text-content"
          data-part="arrow"
          fill="none"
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
          data-part="ban"
          fill="none"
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
