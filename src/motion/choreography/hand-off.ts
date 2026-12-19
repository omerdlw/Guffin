"use client";

import { Z_INDEX } from "@/design/tokens";
import { glare } from "@/design/tokens/colour";
import { afterPaint, REDUCED_MOTION_QUERY } from "@/motion/core/engine";
import { RADIUS } from "@/design/tokens/shape";

export interface HandOff {
  duration: number;
  ease: readonly [number, number, number, number];
  arc: readonly [number, number, number, number];
}

interface Pickup {
  path: string;
  src: string;
  image: HTMLImageElement;
  rect: DOMRect;
  radius: number;
  portrait: boolean;
}

const HAND_ROUTES = /^\/(movie|series|person)\/[^/]+\/?$/;
const PORTRAIT_ROUTE = /^\/person\//;
const UNCLAIMED_MS = 7000;
const GRACE_MS = 300;
const PATIENCE_MS = 5000;
const LIFT = 0.9;
const HOLD = 0.35;
const DRIFT = 6;
const DRIFT_SCALE = 1.08;
const DRIFT_RISE = 14;
const DRIFT_FROM = 0.4;
const DRIFT_EASE = "cubic-bezier(0.25, 0.1, 0.25, 1)";
const DIM = 1.1;
const LIGHT_MS = 2600;
const STAGE_SHARE = 0.62;
const STAGE_MAX = 720;
const PORTRAIT_SHARE = 0.44;
const PORTRAIT_MAX = 480;
const RISE = "cubic-bezier(0.16, 1, 0.3, 1)";
const GLOW_UP = "cubic-bezier(0.3, 0, 0.2, 1)";
const GLOW_DOWN = "cubic-bezier(0.45, 0, 0.25, 1)";
const LET_GO = "cubic-bezier(0.5, 0, 0.75, 0)";
const STEADY_FRAMES = 4;
const OFF_PX = 0.75;
const TOUCH = 0.22;
const GIVE_WAY = 0.28;
const SETTLE = "cubic-bezier(0.2, 0, 0, 1)";
const LEAN_UP = 1.2;
const LEAN_DOWN = 2;
const LEAN_PEAK = 0.32;
const FALL_PEAK = 0.6;
const DRAW = 0.045;
const SHEEN_WIDTH = 0.42;
const SHEEN = 0.13;
const SHEEN_SLANT = -16;
const SHEEN_FROM = 0.22;
const SHEEN_TIME = 1.25;
const SHEEN_EASE = "cubic-bezier(0.45, 0.05, 0.25, 1)";
const WASH_BLUR = 36;
const WASH_BRIGHT = 0.5;
const WASH_SATURATE = 1.35;
const WASH_SIDE = 96;

interface Flight {
  path: string;
  claim(move: HandOff): () => void;
  drop(): void;
}

let flight: Flight | null = null;
let listening = false;

const fileOf = (src: string) => {
  const clean = src.replace(/^url\(["']?/, "").replace(/["']?\)$/, "");
  try {
    const url = new URL(clean, location.href);
    const inner = url.searchParams.get("url");
    const path = inner ? new URL(inner, location.href).pathname : url.pathname;
    return path.split("/").at(-1) ?? "";
  } catch {
    return "";
  }
};

function remember(event: MouseEvent) {
  if (event.defaultPrevented || event.button !== 0) return;
  if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const link = (event.target as Element | null)?.closest?.("a[href]");
  if (!(link instanceof HTMLAnchorElement)) return;
  const url = new URL(link.href, location.href);
  if (url.origin !== location.origin || url.pathname === location.pathname)
    return;
  const image = link.querySelector("img");
  const src = image?.currentSrc || image?.src;
  if (!image || !src) return;
  const rect = image.getBoundingClientRect();
  if (rect.width < 24 || rect.height < 24) return;
  if (!HAND_ROUTES.test(url.pathname)) return;
  if (matchMedia(REDUCED_MOTION_QUERY).matches) return;
  flight?.drop();
  flight = lift({
    path: url.pathname,
    src,
    image,
    rect,
    radius: cornerOf(image, link),
    portrait: PORTRAIT_ROUTE.test(url.pathname),
  });
}

function cornerOf(image: Element, link: Element): number {
  for (
    let node: Element | null = image;
    node && link.contains(node);
    node = node.parentElement
  ) {
    const radius = parseFloat(getComputedStyle(node).borderRadius);
    if (radius > 0) return radius;
  }
  return 0;
}

export function listenForHand() {
  if (listening || typeof document === "undefined") return;
  listening = true;
  document.addEventListener("click", remember, { capture: true });
}

const PICTURES = 'img, [style*="background-image"]';

const sourceOf = (node: HTMLElement) =>
  node instanceof HTMLImageElement
    ? node.currentSrc || node.src
    : node.style.backgroundImage;

function dockFile(): string {
  const node = document.querySelector<HTMLElement>(
    `.dock-root .dock-picture :is(${PICTURES})`,
  );
  return node ? fileOf(sourceOf(node)) : "";
}

function dockPicture(file: string, before: string): HTMLElement | null {
  return (
    findPicture(PICTURES, (shown) => shown === file) ??
    findPicture(
      `.dock-picture :is(${PICTURES})`,
      (shown) => shown !== "" && shown !== before,
    )
  );
}

function findPicture(
  selector: string,
  accept: (file: string) => boolean,
): HTMLElement | null {
  const dock = document.querySelector(".dock-root");
  if (!dock) return null;
  for (const node of dock.querySelectorAll<HTMLElement>(selector)) {
    if (!accept(fileOf(sourceOf(node)))) continue;
    if (node.closest("a[href]")) continue;
    const rect = node.getBoundingClientRect();
    if (rect.width > 0 && rect.bottom <= innerHeight && rect.top >= 0)
      return node;
  }
  return null;
}

const snap = (value: number) => {
  const density = window.devicePixelRatio || 1;
  return Math.round(value * density) / density;
};

const curve = (points: readonly number[]) =>
  `cubic-bezier(${points.join(", ")})`;

const backdropReady = () =>
  document.querySelector('[data-ready] > [data-part="backdrop"]') !== null;

interface Spot {
  x: number;
  y: number;
  scale: number;
  radius: number;
  cut?: readonly [number, number];
}

const shape = ({ cut = [0, 0], radius, scale }: Spot) =>
  `inset(${cut[0]}px ${cut[1]}px round ${radius / scale}px)`;

function washOf(from: Pickup): HTMLElement {
  const vw = innerWidth;
  const vh = innerHeight;
  const width = WASH_SIDE;
  const height = Math.max(1, Math.round((WASH_SIDE * vh) / vw));
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const context = canvas.getContext("2d");
  const { naturalWidth: iw, naturalHeight: ih } = from.image;
  const filter = `blur(${((WASH_BLUR * width) / vw).toFixed(2)}px) brightness(${WASH_BRIGHT}) saturate(${WASH_SATURATE})`;
  if (context && iw > 0 && ih > 0 && typeof context.filter === "string") {
    try {
      const fit = Math.max(width / iw, height / ih);
      const w = iw * fit;
      const h = ih * fit;
      context.filter = filter;
      context.drawImage(from.image, (width - w) / 2, (height - h) / 2, w, h);
      Object.assign(canvas.style, { width: "100%", height: "100%" });
      return canvas;
    } catch {}
  }
  const light = document.createElement("img");
  light.alt = "";
  light.src = from.src;
  Object.assign(light.style, {
    objectFit: "cover",
    width: "100%",
    height: "100%",
    filter: `blur(${WASH_BLUR}px) brightness(${WASH_BRIGHT}) saturate(${WASH_SATURATE})`,
  });
  return light;
}

function build(from: Pickup, width: number, height: number) {
  const across = document.createElement("div");
  const down = document.createElement("div");
  const hover = document.createElement("div");
  const card = document.createElement("div");
  const body = document.createElement("div");
  const face = document.createElement("img");
  const sheen = document.createElement("div");
  across.setAttribute("aria-hidden", "true");
  Object.assign(across.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    zIndex: String(Z_INDEX.TOOLTIP + 1),
    pointerEvents: "none",
    willChange: "transform, opacity",
  });
  Object.assign(down.style, { willChange: "transform" });
  Object.assign(hover.style, {
    transformOrigin: `${width / 2}px ${height / 2}px`,
    willChange: "transform",
  });
  Object.assign(card.style, {
    width: `${width}px`,
    height: `${height}px`,
    transformOrigin: "0 0",
    willChange: "transform",
  });
  Object.assign(body.style, {
    position: "relative",
    width: "100%",
    height: "100%",
    overflow: "hidden",
    transformOrigin: "50% 50%",
    willChange: "transform",
  });
  face.alt = "";
  face.decoding = "sync";
  face.src = from.src;
  Object.assign(face.style, {
    display: "block",
    width: "100%",
    height: "100%",
    objectFit: "cover",
  });
  Object.assign(sheen.style, {
    position: "absolute",
    top: "-20%",
    bottom: "-20%",
    left: "0",
    width: `${width * SHEEN_WIDTH}px`,
    background: `linear-gradient(90deg, ${glare(0)}, ${glare(SHEEN * 0.3)} 30%, ${glare(SHEEN)} 50%, ${glare(SHEEN * 0.3)} 70%, ${glare(0)})`,
    opacity: "0",
    willChange: "transform, opacity",
  });
  body.append(face, sheen);
  card.append(body);
  hover.append(card);
  down.append(hover);
  across.append(down);

  const wash = document.createElement("div");
  wash.setAttribute("aria-hidden", "true");
  Object.assign(wash.style, {
    position: "fixed",
    inset: "0",
    zIndex: String(Z_INDEX.DOCK_BACKDROP - 1),
    pointerEvents: "none",
    overflow: "hidden",
    opacity: "0",
    willChange: "opacity",
  });
  const light = washOf(from);
  Object.assign(light.style, {
    position: "absolute",
    inset: "0",
    display: "block",
    transform: "scale(1.2)",
    willChange: "transform",
  });
  wash.append(light);
  document.body.append(wash, across);
  return { across, down, hover, card, body, sheen, wash, light };
}

function lift(from: Pickup): Flight {
  const file = fileOf(from.src);
  const before = dockFile();
  const vw = innerWidth;
  const vh = innerHeight;
  const aspect = from.rect.width / from.rect.height;
  const round = Math.min(vh * PORTRAIT_SHARE, PORTRAIT_MAX);
  const height = from.portrait
    ? aspect < 1
      ? round / aspect
      : round
    : Math.min(vh * STAGE_SHARE, STAGE_MAX);
  const width = from.portrait && aspect < 1 ? round : height * aspect;
  const { across, down, hover, card, body, sheen, wash, light } = build(
    from,
    width,
    height,
  );

  const start: Spot = {
    x: from.rect.left,
    y: from.rect.top,
    scale: from.rect.width / width,
    radius: from.radius,
  };
  const middle: Spot = from.portrait
    ? {
        x: (vw - width) / 2,
        y: (vh - height) / 2 - vh * 0.02,
        scale: 1,
        radius: round / 2,
        cut: [(height - round) / 2, (width - round) / 2],
      }
    : {
        x: (vw - width) / 2,
        y: (vh - height) / 2 - vh * 0.02,
        scale: 1,
        radius: RADIUS.tile,
      };

  const running: Animation[] = [];
  const run = (
    node: Element,
    frames: Keyframe[],
    duration: number,
    easing: string,
  ) => {
    const animation = node.animate(frames, {
      duration: duration * 1000,
      easing,
      fill: "forwards",
    });
    running.push(animation);
    return animation;
  };

  const go = (a: Spot, b: Spot, seconds: number, x: string, y: string) => {
    run(
      across,
      [
        { transform: `translateX(${a.x}px)` },
        { transform: `translateX(${b.x}px)` },
      ],
      seconds,
      x,
    );
    run(
      down,
      [
        { transform: `translateY(${a.y}px)` },
        { transform: `translateY(${b.y}px)` },
      ],
      seconds,
      y,
    );
    run(body, [{ clipPath: shape(a) }, { clipPath: shape(b) }], seconds, x);
    return run(
      card,
      [{ transform: `scale(${a.scale})` }, { transform: `scale(${b.scale})` }],
      seconds,
      x,
    );
  };

  const reach = vw / 2;
  const tilt = (a: Spot, b: Spot, most: number, draw = 0) => {
    const aw = a.scale * width;
    const bw = b.scale * width;
    const dx = b.x + bw / 2 - (a.x + aw / 2);
    const dy = b.y + (b.scale * height) / 2 - (a.y + (a.scale * height) / 2);
    const lean = (d: number) => Math.max(-1, Math.min(1, d / reach)) * most;
    const distance = Math.hypot(dx, dy) || 1;
    const along = Math.abs(dy) / distance;
    const sx = 1 + draw * (1 - along) - draw * 0.5 * along;
    const sy = 1 + draw * along - draw * 0.5 * (1 - along);
    return {
      rest: "rotate(0deg) scale(1, 1)",
      most: `rotate(${lean(dx)}deg) scale(${sx}, ${sy})`,
    };
  };
  const lean = (
    a: Spot,
    b: Spot,
    seconds: number,
    peak: number,
    most: number,
    draw = 0,
  ) => {
    const { rest, most: full } = tilt(a, b, most, draw);
    const animation = body.animate(
      [
        { transform: rest, easing: "cubic-bezier(0.3, 0, 0.3, 1)" },
        {
          transform: full,
          offset: peak,
          easing: "cubic-bezier(0.4, 0, 0.2, 1)",
        },
        { transform: rest },
      ],
      { duration: seconds * 1000, fill: "forwards" },
    );
    running.push(animation);
  };

  go(start, middle, LIFT, RISE, RISE);
  lean(start, middle, LIFT * 1.15, LEAN_PEAK, LEAN_UP);
  const sheenRun = sheen.animate(
    [
      {
        transform: `translateX(${-width * SHEEN_WIDTH * 1.5}px) skewX(${SHEEN_SLANT}deg)`,
        opacity: 0,
      },
      { opacity: 1, offset: 0.3 },
      { opacity: 1, offset: 0.7 },
      {
        transform: `translateX(${width * 1.1}px) skewX(${SHEEN_SLANT}deg)`,
        opacity: 0,
      },
    ],
    {
      duration: SHEEN_TIME * 1000,
      delay: LIFT * SHEEN_FROM * 1000,
      easing: SHEEN_EASE,
      fill: "both",
    },
  );
  running.push(sheenRun);
  run(wash, [{ opacity: 0 }, { opacity: 1 }], LIFT, GLOW_UP);
  run(
    light,
    [{ transform: "scale(1.45)" }, { transform: "scale(1.2)" }],
    LIFT + DIM,
    RISE,
  );
  const drift = hover.animate(
    [
      { transform: "translateY(0px) scale(1)" },
      { transform: `translateY(${-DRIFT_RISE}px) scale(${DRIFT_SCALE})` },
    ],
    {
      duration: DRIFT * 1000,
      delay: LIFT * DRIFT_FROM * 1000,
      easing: DRIFT_EASE,
      fill: "both",
    },
  );
  running.push(drift);

  const holding = (): Spot => {
    const eased = drift.effect?.getComputedTiming().progress ?? 0;
    drift.cancel();
    const scale = 1 + (DRIFT_SCALE - 1) * eased;
    return {
      x: middle.x + (1 - scale) * (width / 2),
      y: middle.y - DRIFT_RISE * eased + (1 - scale) * (height / 2),
      scale,
      radius: middle.radius * scale,
      cut: middle.cut,
    };
  };

  const began = performance.now();
  let state: "waiting" | "claimed" | "going" = "waiting";
  let move: HandOff | null = null;
  let target: HTMLElement | null = null;
  let hidden = "";
  let frame = 0;
  let timer = 0;
  let calm = false;
  let sampling: (() => void) | null = null;
  const stopSampling = () => {
    sampling?.();
    sampling = null;
  };

  const clear = () => {
    free();
    reveal();
    for (const animation of running) animation.cancel();
    across.remove();
    wash.remove();
    if (flight === self) flight = null;
  };
  const show = () => {
    if (target) target.style.opacity = hidden;
    target = null;
  };
  const dock = () => document.querySelector<HTMLElement>(".dock-root");
  const hold = () => dock()?.setAttribute("data-hand", "");
  const free = () => dock()?.removeAttribute("data-hand");
  const root = document.documentElement;
  const reveal = () => root.removeAttribute("data-hand-light");
  root.setAttribute("data-hand-light", "");
  const halt = () => {
    cancelAnimationFrame(frame);
    stopSampling();
    window.clearTimeout(timer);
  };

  const fade = () => {
    if (state === "going") return;
    state = "going";
    halt();
    show();
    free();
    reveal();
    run(wash, [{ opacity: 1 }, { opacity: 0 }], DIM, GLOW_DOWN);
    const out = run(across, [{ opacity: 1 }, { opacity: 0 }], 0.5, LET_GO);
    void out.finished.then(clear, clear);
  };

  const spotOf = (to: HTMLElement): Spot => {
    const landing = (to.closest(".rounded-card, .rounded-tile") ??
      to) as HTMLElement;
    const rect = to.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(landing).borderRadius) || 0;
    const ratio = rect.width / rect.height;
    const tall = width / height < ratio;
    const scale = tall ? rect.width / width : rect.height / height;
    const cut: readonly [number, number] = tall
      ? [(height - width / ratio) / 2, 0]
      : [0, (width - height * ratio) / 2];
    return {
      x: snap(rect.left) - cut[1] * scale,
      y: snap(rect.top) - cut[0] * scale,
      scale,
      radius,
      cut,
    };
  };

  const seat = (to: HTMLElement, how: HandOff) => {
    state = "going";
    halt();
    const end = spotOf(to);
    reveal();
    run(wash, [{ opacity: 1 }, { opacity: 0 }], DIM, GLOW_DOWN);
    const from = holding();
    const flown = go(from, end, how.duration, curve(how.ease), curve(how.arc));
    lean(from, end, how.duration, FALL_PEAK, LEAN_DOWN, DRAW);
    const giveWay = () => {
      show();
      free();
      const out = across.animate([{ opacity: 1 }, { opacity: 0 }], {
        duration: GIVE_WAY * 1000,
        easing: GLOW_DOWN,
        fill: "forwards",
      });
      running.push(out);
      void out.finished.then(clear, clear);
    };
    void flown.finished.then(() => {
      const landing = to.isConnected ? to : dockPicture(file, before);
      const now = landing ? spotOf(landing) : end;
      const off = Math.max(
        Math.abs(now.x - end.x),
        Math.abs(now.y - end.y),
        Math.abs(now.scale - end.scale) * width,
      );
      if (off <= OFF_PX) return giveWay();
      void go(end, now, TOUCH, SETTLE, SETTLE).finished.then(giveWay, clear);
    }, clear);
  };

  let still = 0;
  let lastRect: DOMRect | null = null;
  let decoded = false;
  const decode = (node: HTMLElement) => {
    const src =
      node instanceof HTMLImageElement
        ? node.currentSrc || node.src
        : node.style.backgroundImage
            .replace(/^url\(["']?/, "")
            .replace(/["']?\)$/, "");
    const image = new Image();
    image.src = src;
    void image.decode().then(
      () => (decoded = true),
      () => (decoded = true),
    );
  };
  const steady = (node: HTMLElement) => {
    const rect = node.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) {
      lastRect = null;
      still = 0;
      return false;
    }
    const same =
      lastRect !== null &&
      Math.abs(rect.left - lastRect.left) < 0.5 &&
      Math.abs(rect.top - lastRect.top) < 0.5 &&
      Math.abs(rect.width - lastRect.width) < 0.5 &&
      Math.abs(rect.height - lastRect.height) < 0.5;
    lastRect = rect;
    still = same ? still + 1 : 0;
    return still >= STEADY_FRAMES;
  };

  const look = () => {
    if (state !== "claimed" || !move) return;
    if (target && !target.isConnected) {
      show();
      lastRect = null;
      still = 0;
      decoded = false;
      calm = false;
      stopSampling();
    }
    if (!target) {
      target = dockPicture(file, before);
      if (target) {
        hidden = target.style.opacity;
        target.style.opacity = "0";
        decode(target);
        calm = false;
      }
    }
    const since = performance.now() - began;
    const held = since >= (LIFT + HOLD) * 1000;
    const lit = backdropReady() || since > LIGHT_MS;
    if (target && !sampling) {
      const node = target;
      sampling = afterPaint(() => {
        sampling = null;
        if (node === target && node.isConnected) calm = steady(node);
      });
    }
    if (target && held && lit && calm && decoded) {
      stopSampling();
      seat(target, move);
      return;
    }
    frame = requestAnimationFrame(look);
  };

  const wait = (ms: number) => {
    window.clearTimeout(timer);
    timer = window.setTimeout(fade, ms);
  };
  wait(UNCLAIMED_MS);

  const self: Flight = {
    path: from.path,
    claim(how) {
      if (state !== "waiting") return () => {};
      state = "claimed";
      move = how;
      hold();
      frame = requestAnimationFrame(look);
      wait(PATIENCE_MS);
      return () => {
        if (state !== "claimed") return;
        state = "waiting";
        cancelAnimationFrame(frame);
        stopSampling();
        show();
        free();
        wait(GRACE_MS);
      };
    },
    drop() {
      halt();
      show();
      clear();
    },
  };
  return self;
}

export function landHand(path: string, move: HandOff): () => void {
  if (!flight || flight.path !== path) return () => {};
  return flight.claim(move);
}
