export const PAGE_GROUND = "#0a0a0a";

export const AVATAR_PLATE = "#0d0d0d";
export const AVATAR_INK = "#fcfcfb";

export const MASK_KEEP = "#000";

export const shade = (alpha: number): string => `rgb(0 0 0 / ${alpha})`;

export const glare = (alpha: number): string =>
  `rgb(var(--ink-rgb) / ${alpha})`;

export const channels = ([r, g, b]: readonly number[], alpha: number): string =>
  `rgb(${r} ${g} ${b} / ${alpha})`;

export const FOIL_BAND =
  "linear-gradient(115deg, transparent 28%, rgb(255 205 120 / 0.28) 42%, rgb(255 244 214 / 0.5) 50%, rgb(214 158 68 / 0.3) 58%, transparent 72%)";
