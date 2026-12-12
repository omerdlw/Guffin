import { fixed, PHI } from "@/design/tokens/harmony";
import { oscillate } from "../core/math";
import type { Bezier, Enter, Look, TextMoves } from "./choreo";
import { CURVES } from "./shapes";

/*
 * The motion vocabulary: four springs, two curves, one stagger, and one
 * entrance per material. A spring is the pair SwiftUI uses, so a value can be
 * carried to the iOS app.
 */
export const SPRINGS = {
  touch: { duration: 0.25, bounce: 0 },
  snappy: { duration: 0.35, bounce: 0.15 },
  smooth: { duration: 0.55, bounce: 0 },
  heavy: { duration: 0.9, bounce: 0.1 },
} as const;

export type SpringName = keyof typeof SPRINGS;

/** Light and colour coming up on a picture. */
export const EASE_LIGHT: Bezier = CURVES.light;
/** Anything leaving. */
export const EASE_EXIT: Bezier = CURVES.exit;
/** A lens or a camera coming to rest: long, with no visible end. */
export const EASE_FILM: Bezier = CURVES.film;
export const LINEAR: Bezier = CURVES.linear;

export const STAGGER = 0.04;
export const STAGGER_CAP = 8;
export const EXIT = 0.6;
export const GLIDE = 0.32;
/**
 * What a row below the opening takes, against the same spring on its own: the
 * title sequence above it is slow, and what follows keeps that pace.
 */
export const SCENE = 1.9;
/** How long a page's own opening plays before the first row below it. */
export const OPENING = 0.35;

const STILL = 0.001;
const SAMPLES = 32;

const milli = (value: number) => Math.round(value * 1000) / 1000;

export function physics(name: SpringName) {
  const { duration, bounce } = SPRINGS[name];
  const omega = (2 * Math.PI) / duration;
  return { stiffness: omega ** 2, damping: 2 * (1 - bounce) * omega };
}

/** The spring as CSS reads it: how long until it rests, and its shape. */
function sample(name: SpringName) {
  const feel = physics(name);
  const at = (t: number) => oscillate(0, 0, 1, feel, t)[0];
  const step = SPRINGS[name].duration / 100;
  let rest = 0;
  for (let t = step; t <= SPRINGS[name].duration * 4; t += step)
    if (Math.abs(1 - at(t)) > STILL) rest = t + step;
  const points = Array.from({ length: SAMPLES }, (_, index) =>
    fixed(at((rest * index) / SAMPLES), 3),
  );
  const ease = `linear(${[...points, 1].join(", ")})` as const;
  return { duration: milli(rest), ease };
}

const SAMPLED = {
  touch: sample("touch"),
  snappy: sample("snappy"),
  smooth: sample("smooth"),
  heavy: sample("heavy"),
};

/** A move on a named spring: spread it into a hover, press, rest or follow. */
export const spring = (name: SpringName) => ({ ...SAMPLED[name] });

/** Leaving takes about 60% of the arrival and never bounces. */
export const exit = (name: SpringName) => ({
  duration: milli(SPRINGS[name].duration * EXIT),
  ease: EASE_EXIT,
});

/** A spring for code that moves something itself, such as a scroll. */
export function pan(name: SpringName) {
  const feel = physics(name);
  const { duration } = SAMPLED[name];
  return {
    duration,
    ease: (t: number) =>
      t >= 1 ? 1 : oscillate(0, 0, 1, feel, t * duration)[0],
  };
}

type More = Partial<Enter>;

const enter = (name: SpringName, from: Look, more: More): Enter => {
  const move: Enter = { on: "view", from, ...spring(name), ...more };
  if (move.on === "view" && more.duration === undefined)
    move.duration = milli(move.duration * SCENE);
  return move;
};

/** A card is dealt: it has weight and comes from the side its row scrolls from. */
export const deal = (more: More = {}): Enter =>
  enter("heavy", { opacity: 0, x: 28, rotate: 2 }, more);

/** A poster, portrait or mark lands first. */
export const land = (more: More = {}): Enter =>
  enter("heavy", { opacity: 0, y: 28, scale: 0.92 }, more);

/** A headline rises from behind its own baseline. */
export const riseLines = (more: More = {}): Enter =>
  enter("smooth", { y: "100%", clip: "inset(0 0 100% 0)" }, more);

/** The same, line by line, for a headline split into words. */
export const lines = (more: More = {}): TextMoves => ({
  by: "word",
  mask: true,
  stagger: 0,
  line: STAGGER * 2,
  enter: enter("smooth", { y: "110%" }, more),
});

/** Text moves as one block and has no motion of its own: reading starts at once. */
export const settle = (more: More = {}): Enter =>
  enter("smooth", { opacity: 0, y: 12 }, more);

/** A rule, a chart or a rating is drawn from its origin. */
export const draw = (more: More = {}): Enter =>
  enter("smooth", { clip: "inset(0 100% 0 0)" }, more);

/** A picture exposes: dark and slightly close, then the light comes up. */
export const expose = (more: More = {}): { screen: Enter; picture: Enter } => ({
  screen: {
    on: "ready",
    from: { opacity: 0, scale: 1.12 },
    duration: PHI,
    ease: EASE_LIGHT,
    ...more,
  },
  picture: {
    on: "ready",
    from: { bright: 0.236, saturate: 0 },
    duration: PHI,
    ease: EASE_LIGHT,
    ...more,
  },
});

/*
 * The title sequence. These take their time: use them where the page is being
 * watched, not where it is being used.
 */

/**
 * Its timeline, in seconds, one for every page that opens with it: the picture
 * comes up out of the dark, the title over it, then the billing under it.
 */
export const TITLES = {
  kicker: 0.2,
  title: 0.45,
  tagline: 1.15,
  facts: 1.5,
  ratings: 1.85,
  actions: 2.05,
  friends: 2.3,
} as const;

/** Between one billing and the next. */
export const BEAT = 0.09;

/** The picture's layer only fades in: the projector brings up its light. */
export const premiere = (more: More = {}): { screen: Enter; spill: Enter } => ({
  screen: {
    on: "ready",
    from: { opacity: 0 },
    duration: 0.6,
    ease: LINEAR,
    ...more,
  },
  spill: {
    on: "ready",
    from: { opacity: 0 },
    duration: 2.6,
    delay: 0.6,
    ease: EASE_LIGHT,
    ...more,
  },
});

/** A title card: out of the dark and out of focus, easing back into place. */
export const emerge = (more: More = {}): Enter => ({
  on: "load",
  from: { opacity: 0, blur: 24, scale: 1.14 },
  duration: 2.2,
  cover: 1.1,
  ease: EASE_FILM,
  ...more,
});

/** The same for a title set in type, letter by letter from the middle out. */
export const letters = (more: More = {}): TextMoves => ({
  by: "char",
  order: "center",
  stagger: 0.07,
  budget: 0.6,
  enter: {
    on: "load",
    from: { opacity: 0, blur: 16, scale: 1.3 },
    duration: 1.6,
    cover: 0.8,
    ease: EASE_FILM,
    ...more,
  },
});

const racked = { opacity: 0, blur: 8, y: 8 } as const;

/** Small type racks into focus. */
export const focus = (more: More = {}): Enter => ({
  on: "view",
  from: racked,
  duration: 1,
  cover: 0.5,
  ease: EASE_FILM,
  ...more,
});

/** What a control says racks in where it stands, once its frame is there. */
export const rack = (more: More = {}): Enter =>
  focus({
    from: { opacity: 0, blur: 8 },
    duration: 0.7,
    cover: 0.35,
    ...more,
  });

/** A line that is heard: word by word. */
export const words = (more: More = {}): TextMoves => ({
  by: "word",
  stagger: 0.09,
  budget: 0.9,
  enter: focus(more),
});

/** Prose is read from the top: a soft edge passes down over its lines. */
export const unveil = (more: More = {}): Enter => ({
  on: "view",
  from: { opacity: 0, veil: "down", y: 14 },
  duration: 1.8,
  ease: [0.3, 0.3, 0.3, 1],
  ...more,
});

/** A figure's digits run up to it (the `reel` slot). */
export const tally = (more: More = {}): Enter => ({
  on: "view",
  from: { y: "calc(100% - 1lh)" },
  duration: 1.4,
  ease: EASE_FILM,
  ...more,
});

/** A tall panel opens upward from its foot. */
export const unfold = (more: More = {}): Enter => ({
  on: "view",
  from: { clip: "inset(100% 0 0 0)", y: 48 },
  duration: 1.3,
  ease: EASE_FILM,
  ...more,
});

/** A still opens from its middle, like a gate. */
export const aperture = (more: More = {}): Enter => ({
  on: "view",
  from: { clip: "inset(50% 0 50% 0)" },
  duration: 1.2,
  ease: EASE_FILM,
  ...more,
});

/** A sign comes on: too bright first, then itself. */
export const flick = (more: More = {}): Enter => ({
  on: "view",
  from: { opacity: 0, bright: 2.6, scale: 0.96 },
  duration: 0.9,
  cover: 0.3,
  ease: EASE_FILM,
  ...more,
});

/** Faces gather one by one, each from behind the one before. */
export const gather = (more: More = {}): Enter =>
  enter("snappy", { opacity: 0, x: -14, scale: 0.6 }, more);

/** A squared-up stack fans out, each card by its own `--i`. */
export const fan = (more: More = {}): Enter =>
  enter(
    "heavy",
    { x: "calc(var(--i, 0) * -62%)", rotate: "calc(var(--i, 0) * -2.5deg)" },
    more,
  );

/** A picture behind an opening panel settles back into its frame. */
export const recede = (more: More = {}): Enter => ({
  on: "view",
  from: { scale: 1.32 },
  duration: 1.9,
  ease: EASE_FILM,
  ...more,
});

/**
 * A chart's bars grow from their foot, one after the next along the row: the
 * whole row takes `budget`, however many bars it has (each carries `--i`, the
 * row `--n`).
 */
export const grow = (more: More = {}): Enter =>
  enter(
    "heavy",
    { clip: "inset(100% 0 0 0)" },
    { along: "section", stagger: STAGGER * 2.5, budget: 1.3, ...more },
  );
