"use client";

import { Z_INDEX } from "@/design/tokens";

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
 * Every move is a transform or an opacity on the compositor (the Web
 * Animations API): the page arriving underneath may hold the main thread for
 * whole frames, and the poster must not stutter while it does. It is not a
 * view transition: the dock is drawn by the framework, and the page streams
 * in after the navigation commits, so a shared-element pair would rarely form.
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
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
  flight?.drop();
  /* Lifted at once: the page it opens may take a while to arrive. */
  flight = lift({
    path: url.pathname,
    src,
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

/** The dock's picture, if it shows the file `file`. */
function dockPicture(file: string): HTMLElement | null {
  const dock = document.querySelector(".dock-root");
  if (!dock) return null;
  for (const node of dock.querySelectorAll<HTMLElement>(
    'img, [style*="background-image"]',
  )) {
    const src =
      node instanceof HTMLImageElement
        ? node.currentSrc || node.src
        : node.style.backgroundImage;
    /* Only the same picture is measured: a rect costs a layout. */
    if (fileOf(src) !== file) continue;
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

const curve = (points: readonly number[]) => `cubic-bezier(${points.join(", ")})`;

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
 * The poster in flight: three boxes, so the path can bend. The outer moves
 * across, the middle up or down on its own curve, the inner scales.
 */
function build(from: Pickup, width: number, height: number) {
  const across = document.createElement("div");
  const down = document.createElement("div");
  const card = document.createElement("img");
  across.setAttribute("aria-hidden", "true");
  Object.assign(across.style, {
    position: "fixed",
    left: "0px",
    top: "0px",
    /* Over the dock: it lands in it. */
    zIndex: String(Z_INDEX.TOOLTIP + 1),
    pointerEvents: "none",
    willChange: "transform",
  });
  Object.assign(down.style, { willChange: "transform" });
  card.alt = "";
  card.decoding = "sync";
  card.src = from.src;
  Object.assign(card.style, {
    display: "block",
    width: `${width}px`,
    height: `${height}px`,
    objectFit: "cover",
    transformOrigin: "0 0",
    willChange: "transform",
  });
  down.append(card);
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
  const light = document.createElement("img");
  light.alt = "";
  light.src = from.src;
  Object.assign(light.style, {
    position: "absolute",
    inset: "0",
    width: "100%",
    height: "100%",
    objectFit: "cover",
    filter: "blur(36px) brightness(0.5) saturate(1.35)",
    transform: "scale(1.2)",
    willChange: "transform",
  });
  wash.append(light);
  document.body.append(wash, across);
  return { across, down, card, wash, light };
}

/** Lift what the hand picked up; its page claims it, to light and seat it. */
function lift(from: Pickup): Flight {
  const file = fileOf(from.src);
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
  const { across, down, card, wash, light } = build(from, width, height);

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
      [{ transform: `translateX(${a.x}px)` }, { transform: `translateX(${b.x}px)` }],
      seconds,
      x,
    );
    run(
      down,
      [{ transform: `translateY(${a.y}px)` }, { transform: `translateY(${b.y}px)` }],
      seconds,
      y,
    );
    /* The shape is cut before the scale: it is given in the card's own size. */
    return run(
      card,
      [
        { transform: `scale(${a.scale})`, clipPath: shape(a) },
        { transform: `scale(${b.scale})`, clipPath: shape(b) },
      ],
      seconds,
      x,
    );
  };

  /* lift: to the middle, large, and its own light fills the screen */
  go(start, middle, LIFT, RISE, RISE);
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
   * shot, not a hang. It is laid over the rise, about the picture's middle.
   */
  down.style.transformOrigin = `${width / 2}px ${height / 2}px`;
  const drift = down.animate(
    [
      { transform: "translateY(0px) scale(1)" },
      { transform: `translateY(${-DRIFT_RISE}px) scale(${DRIFT_SCALE})` },
    ],
    {
      duration: DRIFT * 1000,
      delay: LIFT * DRIFT_FROM * 1000,
      easing: DRIFT_EASE,
      fill: "both",
      composite: "add",
    },
  );
  running.push(drift);

  /** Where the held picture is now: the drift folded into a spot, and stopped. */
  const holding = (): Spot => {
    const matrix = new DOMMatrixReadOnly(getComputedStyle(down).transform);
    drift.cancel();
    const scale = matrix.a;
    return {
      x: middle.x + (1 - scale) * (width / 2),
      y: matrix.f + (1 - scale) * (height / 2),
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

  const clear = () => {
    for (const animation of running) animation.cancel();
    across.remove();
    wash.remove();
    if (flight === self) flight = null;
  };
  const show = () => {
    if (target) target.style.opacity = hidden;
    target = null;
  };
  const halt = () => {
    cancelAnimationFrame(frame);
    window.clearTimeout(timer);
  };

  /* Nowhere to land: the light goes down and the poster with it. */
  const fade = () => {
    if (state === "going") return;
    state = "going";
    halt();
    show();
    run(wash, [{ opacity: 1 }, { opacity: 0 }], DIM, GLOW_DOWN);
    const out = run(across, [{ opacity: 1 }, { opacity: 0 }], 0.5, LET_GO);
    void out.finished.then(clear, clear);
  };

  /** Where the card sits to cover `to` exactly, cut to its shape. */
  const spotOf = (to: HTMLElement): Spot => {
    const landing = (to.closest(".rounded-card, .rounded-tile") ?? to) as HTMLElement;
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
    return {
      x: rect.left - cut[1] * scale,
      y: rect.top - cut[0] * scale,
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
    run(wash, [{ opacity: 1 }, { opacity: 0 }], DIM, GLOW_DOWN);
    /* seat: across fast, down late, so the path bends into the dock */
    const flown = go(holding(), end, how.duration, curve(how.ease), curve(how.arc));
    /*
     * The poster covers the dock's picture exactly, so the dock's is shown
     * under it and the poster gives way slowly: the hand-over has no seam.
     */
    const giveWay = () => {
      show();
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
      const now = to.isConnected ? spotOf(to) : end;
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
        : node.style.backgroundImage.replace(/^url\(["']?/, "").replace(/["']?\)$/, "");
    const image = new Image();
    image.src = src;
    void image.decode().then(
      () => (decoded = true),
      () => (decoded = true),
    );
  };
  const steady = (node: HTMLElement) => {
    const rect = node.getBoundingClientRect();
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
    if (!target) {
      target = dockPicture(file);
      if (target) {
        hidden = target.style.opacity;
        target.style.opacity = "0";
        decode(target);
      }
    }
    const since = performance.now() - began;
    const held = since >= (LIFT + HOLD) * 1000;
    const lit = backdropReady() || since > LIGHT_MS;
    const calm = target ? steady(target) : false;
    if (target && held && lit && calm && decoded) {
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
      frame = requestAnimationFrame(look);
      wait(PATIENCE_MS);
      return () => {
        if (state !== "claimed") return;
        /* Let go, not dropped: a page mounted again may claim it back. */
        state = "waiting";
        cancelAnimationFrame(frame);
        show();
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
