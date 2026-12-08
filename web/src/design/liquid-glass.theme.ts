import {
  clamp,
  defineMaterials,
  type GlassOptions,
  type Material,
  type TouchOptions,
} from "@omerdlw/liquid-glass";
import { SMOOTHING } from "@/design/tokens/corner";
import { tone } from "@/design/tokens/motion";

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

const MATERIALS = defineMaterials({
  shell: BASE,
  float: {
    ...BASE,
    bezel: { ...BASE.bezel, grow: { from: 80, share: 0.22, max: 44 } },
    frost: { small: 2, large: 5 },
    edge: { gain: 1.65, blur: 1.25 },
  },
  dock: {
    ...BASE,
    bezel: { share: 0.3, min: 14, max: 28 },
    bend: 1.25,
    frost: { small: 0, large: 0 },
    edge: { gain: 1.65, blur: 1.25 },
  },
  tip: { ...BASE, frost: { small: 0, large: 0 } },
  card: { ...BASE, frost: { small: 6, large: 12 } },
  unfrosted: { ...BASE, frost: { small: 0, large: 0 } },
  clear: { ...BASE, ...LENS, abbe: 0, absorb: 0, toned: false },
});

type MaterialName = keyof typeof MATERIALS;

const isMaterial = (name: string | undefined): name is MaterialName =>
  Boolean(name && Object.hasOwn(MATERIALS, name));

function materialOf(element: Element): MaterialName | null {
  const named = (element as HTMLElement).dataset?.glass;
  if (isMaterial(named)) return named;
  const list = element.classList;
  if (list.contains("liquid-clear")) return "clear";
  if (!list.contains("liquid-lens")) return null;
  if (list.contains("liquid-tip")) return "tip";
  if (list.contains("dock-card")) return "dock";
  return list.contains("liquid-flat") ? "float" : "shell";
}

export const FEEL = {
  press: tone(8, 9),
  hover: tone(8),
  slide: tone(7, 7),
  drag: tone(15),
  glassOn: tone(11, 8),
  glassOff: tone(7, 13),
  jelly: tone(7, 4),
  open: tone(7, 9),
  close: tone(9, 13),
} as const;

const HOVER_GROW_PX = 1;
const PRESS_GROW_PX = 2;
export const LENS_SCALE = 1.55;

const grown = (px: number, width: number, height: number) => ({
  sx: 1 + (2 * px) / Math.max(width, 1),
  sy: 1 + (2 * px) / Math.max(height, 1),
});

export function hoverScale(width: number, height: number) {
  return grown(HOVER_GROW_PX, width, height);
}

export function pressScale(width: number, height: number) {
  return grown(PRESS_GROW_PX, width, height);
}

const HANDOFF = {
  outFrom: 0.02,
  outTo: 0.3,
  outBlur: 3,
  inFrom: 0.4,
  inTo: 0.9,
  inBlur: 6,
  staggerMost: 8,
} as const;

const ROW_DELAY = (1 - HANDOFF.inTo) / HANDOFF.staggerMost;

const smooth = (from: number, to: number, x: number) => {
  const t = clamp((x - from) / (to - from), 0, 1);
  return t * t * (3 - 2 * t);
};

export function handoffOut(progress: number) {
  const t = smooth(HANDOFF.outFrom, HANDOFF.outTo, progress);
  return { opacity: 1 - t, blur: HANDOFF.outBlur * t };
}

export function handoffIn(progress: number, index = 0) {
  const delay = ROW_DELAY * clamp(index, 0, HANDOFF.staggerMost);
  const t = smooth(HANDOFF.inFrom + delay, HANDOFF.inTo + delay, progress);
  return { opacity: t, blur: HANDOFF.inBlur * (1 - t) };
}

export function handoffRow(
  progress: number,
  index: number,
  firstShown: number,
) {
  const offset = index - firstShown;
  if (offset >= 0 && offset <= HANDOFF.staggerMost) {
    return handoffIn(progress, offset);
  }
  return { opacity: progress >= 1 ? 1 : 0, blur: 0 };
}

const MOTION_TINT_MOST = 0.3;

export function motionTint(speed: number, reference: number) {
  return clamp(Math.abs(speed) / reference, 0, 1) * MOTION_TINT_MOST;
}

export function tintFor(amount: number) {
  if (amount < 0.005) return "";
  const percent = Math.round(amount * 100);
  return `color-mix(in oklab, var(--liquid-tint), var(--plate) ${percent}%)`;
}

export {
  drive,
  type Feel,
  feel,
  type Goal,
  reducedMotion,
  type Spring,
  spring,
} from "@omerdlw/liquid-glass";

export const DRAG_SLOP = 3;

export const SWELL_MAX = 10;

export const SWELL_REACH = SWELL_MAX / 2;

export function thumbTransform(x: number, sx: number, sy: number) {
  const moved = `translateX(${x.toFixed(2)}px)`;
  return Math.abs(sx - 1) < 0.004 && Math.abs(sy - 1) < 0.004
    ? moved
    : `${moved} scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
}

export function glassDepth(g: number) {
  const f = (n: number, digits = 2) => n.toFixed(digits);
  return [
    `0 ${f(1 + 5 * g)}px ${f(3 + 13 * g)}px ${f(-4 * g)}px rgb(0 0 0 / ${f(0.2 + 0.14 * g, 3)})`,
    `inset 0 1px 0.5px rgb(255 255 255 / ${f(0.6 * g, 3)})`,
    `inset 0 0 0 0.5px rgb(255 255 255 / ${f(0.3 * g, 3)})`,
    `inset 0 -3px 6px -2px rgb(0 0 0 / ${f(0.14 * g, 3)})`,
  ].join(", ");
}

export function swellBox(
  element: HTMLElement,
  x: number,
  width: number,
  height: number,
  sx: number,
  sy: number,
) {
  const still = Math.abs(sx - 1) < 0.004 && Math.abs(sy - 1) < 0.004;
  const w = still ? width : width * sx;
  const h = still ? height : height * sy;
  const f = (n: number) => n.toFixed(2);
  element.style.width = `${f(w)}px`;
  element.style.height = `${f(h)}px`;
  element.style.transform = `translate(${f(x - (w - width) / 2)}px, ${f(-(h - height) / 2)}px)`;
}

export function showGlass(glass: HTMLElement, g: number) {
  glass.style.visibility = g > 0.004 ? "visible" : "hidden";
  glass.style.opacity = clamp(g * 1.6, 0, 1).toFixed(3);
  glass.style.setProperty("--liquid-drop", glassDepth(g));
}

export const GLASS: GlassOptions = {
  selector: ".liquid",
  smoothing: SMOOTHING,
  materials: MATERIALS,
  material: materialOf,
  skip: ".liquid-fluid",
  light: { source: { x: 0.1, y: -0.3 }, range: [-60, -30], step: 15 },
  lazy: "[data-glass-lazy]",
  wake: "[data-glass-wake]",
  active: "data-active",
  live: "data-glass-live",
  attributes: ["class", "data-glass", "data-glint", "data-placement"],
  store: "guffin:glass-maps",
  vars: {
    lens: "--liquid-lens",
    tone: "--liquid-lens-tone",
    bend: "--liquid-bend",
    bezel: "--liquid-bezel",
    bezelShare: "--liquid-bezel-share",
    stain: "--liquid-stain",
    paper: "--page",
    lightTurn: "--liquid-light-turn",
    lightX: "--liquid-light-x",
    lightY: "--liquid-light-y",
    glint: (name) =>
      name && /^[a-z]+$/.test(name)
        ? `--liquid-glint-${name}`
        : "--liquid-glint",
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
    x: "--touch-glow-x",
    y: "--touch-glow-y",
    r: "--touch-glow-r",
    a: "--touch-glow-a",
    wash: "--touch-wash-a",
  },
};
