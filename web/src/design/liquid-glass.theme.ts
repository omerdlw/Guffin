import {
  clamp,
  defineMaterials,
  type GlassOptions,
  type Material,
  type TouchOptions,
} from "@omerdlw/liquid-glass";
import { feel } from "@/motion/core/math";

const BASE: Material = {
  ior: 1.5,
  abbe: 30,
  bezel: { share: 0.3, min: 6, max: 28 },
  reach: 1.6,
  dispersion: { area: 200_000 },
  absorb: 0.1,
  bend: 1,
  frost: { small: 2, large: 4 },
  edge: { gain: 1.6, blur: 1.5 },
};

const LENS = {
  bezel: { share: 0.22, min: 5, max: 24 },
  reach: 1.5,
  frost: { small: 0, large: 0 },
  edge: { gain: 1.35, blur: 0 },
};

export const MATERIALS = defineMaterials({
  regular: BASE,
  sheer: { ...BASE, frost: { small: 0, large: 0 } },
  lens: { ...BASE, ...LENS, abbe: 0, absorb: 0, toned: false },
});

type MaterialName = keyof typeof MATERIALS;

const isMaterial = (name: string | undefined): name is MaterialName =>
  Boolean(name && Object.hasOwn(MATERIALS, name));

export function materialOf(element: Element): MaterialName | null {
  const named = (element as HTMLElement).dataset?.glass;
  if (isMaterial(named)) return named;
  const list = element.classList;
  if (list.contains("glass-lens")) return "lens";
  if (list.contains("glass-sheer")) return "sheer";
  return list.contains("glass") ? "regular" : null;
}

/**
 * How a touched control swells, and how a glass thumb (Switch, Segmented)
 * slides, lights and settles: each a `{ duration, bounce }` spring.
 */
export const FEEL = {
  press: feel({ duration: 0.382, bounce: 0.191 }),
  hover: feel({ duration: 0.382, bounce: 0 }),
  slide: feel({ duration: 0.431, bounce: 0.269 }),
  drag: feel({ duration: 0.165, bounce: 0 }),
  glassOn: feel({ duration: 0.266, bounce: 0.225 }),
  glassOff: feel({ duration: 0.431, bounce: 0.106 }),
  jelly: feel({ duration: 0.431, bounce: 0.478 }),
} as const;

const HOVER_GROW_PX = 1;
const PRESS_GROW_PX = 2;
/** How far a held thumb grows as it turns to glass. */
export const LENS_SCALE = 1.55;

const MOTION_TINT_MOST = 0.3;

/** How much a moving thumb takes on the raised surface, by its speed. */
export function motionTint(speed: number, reference: number) {
  return clamp(Math.abs(speed) / reference, 0, 1) * MOTION_TINT_MOST;
}

export function tintFor(amount: number) {
  if (amount < 0.005) return "";
  const percent = Math.round(amount * 100);
  return `color-mix(in oklab, var(--glass-tint), var(--color-surface-raised) ${percent}%)`;
}

export { drive, type Goal, reducedMotion, spring } from "@omerdlw/liquid-glass";

/** Pixels a press may wander before it is a drag. */
export const DRAG_SLOP = 3;

/**
 * The most, in pixels, a glass thumb swells across or down: half each side,
 * which is the room every swell clip leaves (`SWELL_CLIP`).
 */
export const SWELL_MAX = 10;

/** How far, in pixels, a swell reaches past its box on one side. */
export const SWELL_REACH = SWELL_MAX / 2;

/** A thumb sits 2px inside its track, so it swells that much more each side. */
export const THUMB_SWELL = SWELL_MAX + 4;

/** Places the solid thumb: a slide, and a squash while it moves. */
export function thumbTransform(x: number, sx: number, sy: number) {
  const moved = `translateX(${x.toFixed(2)}px)`;
  return Math.abs(sx - 1) < 0.004 && Math.abs(sy - 1) < 0.004
    ? moved
    : `${moved} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
}

/**
 * Whether a thumb may turn to glass here. The engine refracts only in
 * Chromium; elsewhere a lens is a bare tint, so the thumb stays solid. So it
 * does when the reader asks for less transparency.
 */
export function thumbTurnsToGlass(): boolean {
  const brands = (
    navigator as Navigator & {
      userAgentData?: { brands: readonly { brand: string }[] };
    }
  ).userAgentData?.brands;
  return (
    Boolean(brands?.some(({ brand }) => brand === "Chromium")) &&
    !matchMedia("(prefers-reduced-transparency: reduce)").matches
  );
}

/*
 * The lens of a glass thumb, drawn without layout. Its box is laid out at the
 * size it rests at, and only when that changes: the glass engine rebuilds a
 * lens whenever its box changes, so a box resized per frame rebuilt it per
 * frame. The swell and a width still in flight are a scale, about the box's
 * corner (`glass-thumb`), and the depth is one number CSS reads.
 */
export function glassThumb(element: HTMLElement) {
  let width = 0;
  let height = 0;
  let glass = "";
  let tint = "";
  return {
    /** Lays the box out at the size the thumb rests at. */
    lay(w: number, h: number) {
      const W = Math.max(1, Math.round(w));
      const H = Math.max(1, Math.round(h));
      if (W !== width) element.style.width = `${(width = W)}px`;
      if (H !== height) element.style.height = `${(height = H)}px`;
    },
    /** Shows the thumb `w` × `h` with its top-left corner at (x, y). */
    place(x: number, y: number, w: number, h: number) {
      const f = (n: number, digits = 2) => n.toFixed(digits);
      element.style.transform = `translate(${f(x)}px, ${f(y)}px) scale(${f(w / width, 4)}, ${f(h / height, 4)})`;
    },
    /** How much glass the thumb is, 0 to 1: its depth, and what fades with it. */
    glass(g: number) {
      const next = g.toFixed(3);
      if (next !== glass)
        element.style.setProperty("--_thumb-g", (glass = next));
    },
    tint(color: string) {
      if (color !== tint) element.style.backgroundColor = tint = color;
    },
  };
}

export const GLASS: GlassOptions = {
  selector: ".glass, .glass-sheer, .glass-lens",
  materials: MATERIALS,
  material: materialOf,
  skip: "[data-glass-skip]",
  light: { source: { x: 0.1, y: -0.3 }, range: [-60, -30], step: 15 },
  lazy: "[data-glass-lazy]",
  wake: "[data-glass-wake]",
  active: "data-active",
  live: "data-glass-live",
  attributes: ["class", "data-glass", "data-placement"],
  store: "guffin:glass-maps",
  vars: {
    lens: "--_glass-lens",
    tone: "--glass-tone",
    bend: "--glass-bend",
    bezel: "--glass-bezel",
    bezelShare: "--_glass-bezel-share",
    stain: "--_glass-stain",
    paper: "--color-surface",
    lightTurn: "--_glass-light-turn",
    lightX: "--_glass-light-x",
    lightY: "--_glass-light-y",
    glint: () => "--_glass-glint",
  },
};

export const TOUCH: TouchOptions = {
  selector: ".liquid-touch",
  field: ".liquid-field",
  off: ":disabled, [aria-disabled='true']",
  surface: { root: ".dock-surface", target: "a[href]" },
  feel: { press: FEEL.press, hover: FEEL.hover },
  grow: { hover: HOVER_GROW_PX, press: PRESS_GROW_PX },
  glow: {
    flag: "data-touch-glow",
    x: "--_glass-touch-x",
    y: "--_glass-touch-y",
    r: "--_glass-touch-r",
    a: "--_glass-touch-a",
    wash: "--_glass-wash-a",
  },
};
