"use client";

import { Z_INDEX } from "@/design/tokens";
import { glare } from "@/design/tokens/colour";
import { afterPaint, REDUCED_MOTION_QUERY } from "@/motion/core/engine";

/*
 * The hand-off: a poster the hand picks up on one page becomes the screen of
 * the next, and then its ticket in the dock. A person's picture does the same
 * on its way to their page, as a portrait: in the middle it is a round print,
 * the shape their page sits them in.
 *
 *   lift    the picture rises from where it was clicked to the middle of the
 *           screen, large, and its own light fills the screen behind it
 *   light   the page's picture is ready: that light goes down onto it
 *   seat    the poster is drawn down into the dock, on an arc, and takes the
 *           place of the dock's own picture
 *
 * It is handled as a thing with weight, not a picture sliding about: picked
 * up, it leans a little away from where it is going and a light passes once
 * across its face; let fall, it leans again and draws out along its fall, and
 * is flat and true by the time it touches.
 *
 * Every move is a transform or an opacity on the compositor (the Web
 * Animations API): the page arriving underneath may hold the main thread for
 * whole frames, and the poster must not stutter while it does. It is not a
 * view transition: the dock is drawn by the framework, and the page streams
 * in after the navigation commits, so a shared-element pair would rarely form.
 *
 * So that the compositor can run all of it, each box carries one transform
 * animation of its own and nothing is laid over it (`composite: "add"` keeps a
 * transform on the main thread). The cut is a separate animation from the
 * scale: an animation that moves a transform and a clip together runs whole
 * on the main thread, and the card shook against the boxes around it whenever
 * the arriving page held that thread. The light behind it is blurred once,
 * small, on a canvas: a full-screen blur filter redrawn every frame of the
 * flight cost frames of its own.
 */

export interface HandOff {
  /** Seconds the flight takes. */
  duration: number;
  /** The curve across, and the size. */
  ease: readonly [number, number, number, number];
  /** The curve up or down: a different one bends the path into an arc. */
  arc: readonly [number, number, number, number];
}

interface Pickup {
  path: string;
  src: string;
  /** The picture the hand picked up, already loaded and decoded. */
  image: HTMLImageElement;
  rect: DOMRect;
  radius: number;
  /** A person's picture: it is held up as a round portrait. */
  portrait: boolean;
}

/** Pages a picture is lifted for: their stage seats it in the dock. */
const HAND_ROUTES = /^\/(movie|series|person)\/[^/]+\/?$/;
/** Of those, the pages whose picture is a person's. */
const PORTRAIT_ROUTE = /^\/person\//;
/** How long a lifted poster waits for its page to claim it. */
const UNCLAIMED_MS = 7000;
/** A page let go of the poster: this long for another to claim it. */
const GRACE_MS = 300;
/** How long the page waits for the dock to show the same picture. */
const PATIENCE_MS = 5000;
/** Seconds the poster takes to rise to the middle of the screen. */
const LIFT = 0.9;
/** The least it is held there, full size, before it may go. */
const HOLD = 0.35;
/** Seconds the held picture takes to come closer, and how far, at most. */
const DRIFT = 6;
const DRIFT_SCALE = 1.08;
const DRIFT_RISE = 14;
/** Of the rise, how far in the drift starts: as it settles, not after. */
const DRIFT_FROM = 0.4;
const DRIFT_EASE = "cubic-bezier(0.25, 0.1, 0.25, 1)";
/** Seconds the poster's light takes to go down onto the page's picture. */
const DIM = 1.1;
/** Past this, it goes whether the picture is ready or not. */
const LIGHT_MS = 2600;
/** The poster in the middle: its height, of the screen's, and at most. */
const STAGE_SHARE = 0.62;
const STAGE_MAX = 720;
/** A portrait in the middle: its round's width, of the screen's height, and at most. */
const PORTRAIT_SHARE = 0.44;
const PORTRAIT_MAX = 480;
/* The rise, and the light's own curves. */
const RISE = "cubic-bezier(0.16, 1, 0.3, 1)";
const GLOW_UP = "cubic-bezier(0.3, 0, 0.2, 1)";
const GLOW_DOWN = "cubic-bezier(0.45, 0, 0.25, 1)";
const LET_GO = "cubic-bezier(0.5, 0, 0.75, 0)";
/** Frames the dock's picture must hold still before the poster goes down. */
const STEADY_FRAMES = 4;
/** Past this off its mark at touchdown, the poster glides the rest. */
const OFF_PX = 0.75;
/** Seconds of that last glide, and of the poster giving way to the dock's. */
const TOUCH = 0.22;
const GIVE_WAY = 0.28;
const SETTLE = "cubic-bezier(0.2, 0, 0, 1)";
/*
 * The lean: at most this many degrees, for a move across half the screen's
 * width, its foot trailing as a carried card's does. Flat, on purpose: a
 * card turned in depth while its shape is cut each frame is drawn again each
 * frame, and flickers.
 */
const LEAN_UP = 1.2;
const LEAN_DOWN = 2;
/** Of the rise, where the lean is at its most: early, while it is fastest. */
const LEAN_PEAK = 0.32;
/** Of the fall, where it leans and draws out most: as the arc turns down. */
const FALL_PEAK = 0.6;
/** How far it draws out along its fall, and is narrowed across it. */
const DRAW = 0.045;
/* The light across its face: how wide, how bright, when, and how long. */
const SHEEN_WIDTH = 0.42;
const SHEEN = 0.13;
const SHEEN_SLANT = -16;
const SHEEN_FROM = 0.22;
const SHEEN_TIME = 1.25;
const SHEEN_EASE = "cubic-bezier(0.45, 0.05, 0.25, 1)";
/* The poster's light: how soft, how dim and how rich, and the width it is blurred at. */
const WASH_BLUR = 36;
const WASH_BRIGHT = 0.5;
const WASH_SATURATE = 1.35;
const WASH_SIDE = 96;

interface Flight {
  path: string;
  /** The page takes the poster over: seat it as `move` says. Returns a release. */
  claim(move: HandOff): () => void;
  /** Another poster was picked up: this one goes. */
  drop(): void;
}

let flight: Flight | null = null;
let listening = false;

/** The picture's own file, whatever size it was asked for in. */
const fileOf = (src: string) => {
  const clean = src.replace(/^url\(["']?/, "").replace(/["']?\)$/, "");
  try {
    const url = new URL(clean, location.href);
    /* An optimised picture carries the original in its query. */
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
  /* Lifted at once: the page it opens may take a while to arrive. */
  flight = lift({
    path: url.pathname,
    src,
    image,
    rect,
    radius: cornerOf(image, link),
    portrait: PORTRAIT_ROUTE.test(url.pathname),
  });
}

/**
 * The corner the picture is seen with: its own, or the nearest frame's between
 * it and the link (an avatar is often cut round by its holder, not itself).
 */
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

/** Listen for the hand once, for the whole app. */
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

/** The file the dock's own picture shows now, if it shows one. */
function dockFile(): string {
  const node = document.querySelector<HTMLElement>(
    `.dock-root .dock-picture :is(${PICTURES})`,
  );
  return node ? fileOf(sourceOf(node)) : "";
}

/**
 * The dock's picture: the one that shows the file `file`, or else, once the
 * page has put its own up, the dock's picture itself. A list may carry another
 * poster of the same film than its page does; the poster still lands, and
 * gives way to the page's.
 */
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
    /* Only a picture that will do is measured: a rect costs a layout. */
    if (!accept(fileOf(sourceOf(node)))) continue;
    /*
     * The dock's own picture is never a link. One that is belongs to what the
     * dock is holding open (a search's results), and goes when it closes.
     */
    if (node.closest("a[href]")) continue;
    const rect = node.getBoundingClientRect();
    /* A dock tucked away below the fold is not somewhere to land. */
    if (rect.width > 0 && rect.bottom <= innerHeight && rect.top >= 0)
      return node;
  }
  return null;
}

/** A length on the screen's own pixels. */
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
  /** Cut from the card's top and bottom, and its sides, in its own size. */
  cut?: readonly [number, number];
}

/** The card's shape at a spot: its cut and its corner, in its own size. */
const shape = ({ cut = [0, 0], radius, scale }: Spot) =>
  `inset(${cut[0]}px ${cut[1]}px round ${radius / scale}px)`;

/**
 * The poster's light, filling the screen: the picture covering the screen's
 * shape, dimmed, enriched and blurred once, at a small size the screen then
 * stretches. Blurred that small, stretched, it is the same soft light the
 * full-size filter gave, with nothing left to redraw while it moves.
 */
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
      /* Cover: the picture's middle, cut to the screen's shape. */
      const fit = Math.max(width / iw, height / ih);
      const w = iw * fit;
      const h = ih * fit;
      context.filter = filter;
      context.drawImage(from.image, (width - w) / 2, (height - h) / 2, w, h);
      Object.assign(canvas.style, { width: "100%", height: "100%" });
      return canvas;
    } catch {
      /* A picture that cannot be drawn falls back to the filter. */
    }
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

/**
 * The poster in flight, a box for each move so none is laid over another:
 * `across` moves across and `down` up or down on its own curve, so the path
 * can bend; `hover` drifts it closer while it is held; `card` scales from its
 * corner; `body` leans about its own middle and is cut to the poster's shape,
 * so the cut leans with it.
 */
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
    /* Over the dock: it lands in it. */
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
  /* A band of light, laid across the face, passed over it once. */
  Object.assign(sheen.style, {
    position: "absolute",
    /* Taller than the face, so its slant never shows a corner. */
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

  /* The poster's own light, filling the screen: drawn once, then only faded. */
  const wash = document.createElement("div");
  wash.setAttribute("aria-hidden", "true");
  Object.assign(wash.style, {
    position: "fixed",
    inset: "0",
    /* Under the dock: the dock stays, its picture's place left open. */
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

/** Lift what the hand picked up; its page claims it, to light and seat it. */
function lift(from: Pickup): Flight {
  const file = fileOf(from.src);
  /* The page's picture the dock showed when the hand chose: not a landing. */
  const before = dockFile();
  const vw = innerWidth;
  const vh = innerHeight;
  const aspect = from.rect.width / from.rect.height;
  /*
   * A poster is held up whole. A portrait is held up as a round: the card is
   * sized so its short side is the round's width, and cut to it from its
   * middle, as the person's page cuts it.
   */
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
        radius: 14,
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
    /*
     * The shape is cut inside the scale, in the card's own size, and on its
     * own animation: the scale stays on the compositor however long the cut
     * takes to draw.
     */
    run(body, [{ clipPath: shape(a) }, { clipPath: shape(b) }], seconds, x);
    return run(
      card,
      [{ transform: `scale(${a.scale})` }, { transform: `scale(${b.scale})` }],
      seconds,
      x,
    );
  };

  /*
   * The lean, inside the card's scale, about its own middle: in its own
   * pixels, so it is the same lean however small the card is drawn.
   */
  const reach = vw / 2;
  const tilt = (a: Spot, b: Spot, most: number, draw = 0) => {
    const aw = a.scale * width;
    const bw = b.scale * width;
    const dx = b.x + bw / 2 - (a.x + aw / 2);
    const dy = b.y + (b.scale * height) / 2 - (a.y + (a.scale * height) / 2);
    const lean = (d: number) => Math.max(-1, Math.min(1, d / reach)) * most;
    /* Drawn out along the way it goes, and narrowed across it. */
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

  /* lift: to the middle, large, and its own light fills the screen */
  go(start, middle, LIFT, RISE, RISE);
  lean(start, middle, LIFT * 1.15, LEAN_PEAK, LEAN_UP);
  /* the light passes once across its face, as it comes square to the eye */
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
  /*
   * hold: the picture is never still while its page is on its way. As the
   * rise settles it keeps coming slowly closer, so a wait reads as a held
   * shot, not a hang. Its own box, inside the rise, about the picture's middle.
   */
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

  /**
   * Where the held picture is now: the drift folded into a spot, and stopped.
   * Read from the drift's own timing, not the computed style: no layout, and
   * no frame of difference between what is read and what the compositor drew.
   */
  const holding = (): Spot => {
    /* Its progress already carries the drift's curve. */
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
  /* The dock's picture is measured just after each paint, never mid-frame. */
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
  /*
   * While the poster is on its way the dock's picture place is left open:
   * held by the dock itself, so a picture it puts up there is never seen for
   * the frame before it is found.
   */
  const dock = () => document.querySelector<HTMLElement>(".dock-root");
  const hold = () => dock()?.setAttribute("data-hand", "");
  const free = () => dock()?.removeAttribute("data-hand");
  /* The page under the light holds its entrance until the light goes down. */
  const root = document.documentElement;
  const reveal = () => root.removeAttribute("data-hand-light");
  root.setAttribute("data-hand-light", "");
  const halt = () => {
    cancelAnimationFrame(frame);
    stopSampling();
    window.clearTimeout(timer);
  };

  /* Nowhere to land: the light goes down and the poster with it. */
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

  /** Where the card sits to cover `to` exactly, cut to its shape. */
  const spotOf = (to: HTMLElement): Spot => {
    const landing = (to.closest(".rounded-card, .rounded-tile") ??
      to) as HTMLElement;
    const rect = to.getBoundingClientRect();
    const radius = parseFloat(getComputedStyle(landing).borderRadius) || 0;
    /*
     * The dock's picture may be cut to another shape (a square): the card is
     * cut to it on the way down, from its middle, as the picture is.
     */
    const ratio = rect.width / rect.height;
    const tall = width / height < ratio;
    const scale = tall ? rect.width / width : rect.height / height;
    const cut: readonly [number, number] = tall
      ? [(height - width / ratio) / 2, 0]
      : [0, (width - height * ratio) / 2];
    /*
     * The dock draws its picture on whole device pixels; the poster lands on
     * the same ones, or the two shimmer half a pixel apart while one gives
     * way to the other.
     */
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
    /* light: the poster's glow goes down onto the page's own picture */
    reveal();
    run(wash, [{ opacity: 1 }, { opacity: 0 }], DIM, GLOW_DOWN);
    /* seat: across fast, down late, so the path bends into the dock */
    const from = holding();
    const flown = go(from, end, how.duration, curve(how.ease), curve(how.arc));
    lean(from, end, how.duration, FALL_PEAK, LEAN_DOWN, DRAW);
    /*
     * The poster covers the dock's picture exactly, so the dock's is shown
     * under it and the poster gives way slowly: the hand-over has no seam.
     */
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
      /* The dock may have shifted while the poster flew: glide the rest. */
      /* Or swapped its picture for another node: land on that one. */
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

  /*
   * The dock's picture is swapped in by the dock itself, with its own small
   * arrival, and the dock may resize around it: the poster only goes down to
   * a picture that has stopped moving, and whose image is ready to show.
   */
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
    /*
     * The dock may put another node up for the same picture (a series' ring
     * of progress arrives with its log): one taken out measures as nothing at
     * the screen's corner, and must not be landed on.
     */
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
    /*
     * Read in the frame, the picture's place would lay the arriving page out
     * a second time each frame; read after the paint, it is already known.
     */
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
        /* Let go, not dropped: a page mounted again may claim it back. */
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

/**
 * The page that opened takes over what the hand lifted on the way to `path`,
 * if anything, and seats it in its dock. Returns a release.
 */
export function landHand(path: string, move: HandOff): () => void {
  if (!flight || flight.path !== path) return () => {};
  return flight.claim(move);
}
