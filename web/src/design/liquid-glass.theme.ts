import {
  defineMaterials,
  type GlassOptions,
  type Material,
  type TouchOptions,
} from "@omerdlw/liquid-glass";
import { tone } from "@/motion/core/lattice";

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

/** How a touched control swells: springs on the lattice, growth in pixels. */
export const FEEL = { press: tone(8, 9), hover: tone(8) } as const;
const HOVER_GROW_PX = 1;
const PRESS_GROW_PX = 2;

/** How far, in pixels, a dock surface swells toward the hand. */
export const SWELL_REACH = 5;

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
