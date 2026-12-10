import { fixed, INTERVAL, PHI } from "@/design/tokens/harmony";

export type Rgb = readonly [number, number, number];

const rgb = (r: number, g: number, b: number): Rgb => [
  r / 255,
  g / 255,
  b / 255,
];

export const hexRgb = (hex: string): Rgb =>
  rgb(
    parseInt(hex.slice(1, 3), 16),
    parseInt(hex.slice(3, 5), 16),
    parseInt(hex.slice(5, 7), 16),
  );

export const INK: Rgb = rgb(255, 255, 255);

export const PAGE_NEUTRAL = "#000000";

export const PAGE_GAIN = 1.85;

export const PAGE_CHROMA = 0.065;

export const PAGE_DOMAIN = {
  lightness: [0.14, 0.18],
  chroma: [0, 0.17],
} as const;

const toLinear = (c: number) =>
  c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
const toGamma = (c: number) =>
  c <= 0.0031308 ? 12.92 * c : 1.055 * c ** (1 / 2.4) - 0.055;
const clip = (c: number) => Math.min(1, Math.max(0, c));

export function oklab(color: Rgb): Rgb {
  const [r, g, b] = color.map(toLinear);
  const l = Math.cbrt(0.4122214708 * r + 0.5363325363 * g + 0.0514459929 * b);
  const m = Math.cbrt(0.2119034982 * r + 0.6806995451 * g + 0.1073969566 * b);
  const s = Math.cbrt(0.0883024619 * r + 0.2817188376 * g + 0.6299787005 * b);
  return [
    0.2104542553 * l + 0.793617785 * m - 0.0040720468 * s,
    1.9779984951 * l - 2.428592205 * m + 0.4505937099 * s,
    0.0259040371 * l + 0.7827717662 * m - 0.808675766 * s,
  ];
}

export function oklch(lightness: number, chroma: number, hue: number): Rgb {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].map((c) => toGamma(clip(c))) as unknown as Rgb;
}

export const over = (top: Rgb, alpha: number, ground: Rgb): Rgb =>
  top.map((c, i) => alpha * c + (1 - alpha) * ground[i]) as unknown as Rgb;

function luminance([r, g, b]: Rgb) {
  const y = 0.2126729 * r ** 2.4 + 0.7151522 * g ** 2.4 + 0.072175 * b ** 2.4;
  return y < 0.022 ? y + (0.022 - y) ** 1.414 : y;
}

export function contrast(text: Rgb, ground: Rgb): number {
  const t = luminance(text);
  const g = luminance(ground);
  if (g < t) {
    const sapc = (g ** 0.65 - t ** 0.62) * 1.14;
    return sapc > -0.1 ? 0 : -(sapc + 0.027) * 100;
  }
  const sapc = (g ** 0.56 - t ** 0.57) * 1.14;
  return sapc < 0.1 ? 0 : (sapc - 0.027) * 100;
}

const FLUENT = 90;

export const INK_STEPS = {
  lead: FLUENT,
  body: FLUENT / INTERVAL.minorThird,
  muted: FLUENT / INTERVAL.octave,
  faint: FLUENT / INTERVAL.octave ** 2,
} as const;

export type InkStep = keyof typeof INK_STEPS;

export const AMBER = { hue: 102, shift: 24, sharpness: 16 } as const;

const INK_TOP = 1;

const INK_TINT = {
  ink: { gain: 0.382, cap: 0.015 },
  lead: { gain: 1.618, cap: 0.04 },
  body: { gain: 2, cap: 0.055 },
  muted: { gain: 2.618, cap: 0.07 },
  faint: { gain: 2.618, cap: 0.07 },
} as const;

function solveInk(step: InkStep) {
  const page = pageOf(hexRgb(PAGE_NEUTRAL));
  const [, c, h] = lch(page);
  const { gain, cap } = INK_TINT[step];
  let low = 0.3;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    const ink = oklch(mid, Math.min(c * gain, cap), warmed(h));
    if (contrast(ink, page) < INK_STEPS[step]) low = mid;
    else high = mid;
  }
  return { lightness: fixed(high, 3), gain, cap };
}

export const INK_TONES = {
  ink: { lightness: INK_TOP, ...INK_TINT.ink },
  lead: solveInk("lead"),
  body: solveInk("body"),
  muted: solveInk("muted"),
  faint: solveInk("faint"),
};

export type InkTone = keyof typeof INK_TONES;

export const TEXT_ROLES = {
  title: "ink",
  name: "ink",
  quote: "ink",
  copy: "body",
  action: "body",
  figure: "muted",
  meta: "muted",
  handle: "muted",
  note: "muted",
  label: "muted",
  mark: "faint",
} as const satisfies Record<string, InkTone>;

type TextRole = keyof typeof TEXT_ROLES;

export type InkMap = Partial<Record<TextRole, InkTone>>;

export const inkVar = (tone: InkTone) =>
  tone === "ink" ? "var(--ink)" : `var(--ink-${tone})`;

export const inkRules = (map: InkMap) =>
  Object.entries(map)
    .map(([role, tone]) => `--role-${role}:${inkVar(tone as InkTone)};`)
    .join("");

export function warmed(hue: number): number {
  const near = Math.max(0, Math.cos(((hue - AMBER.hue) * Math.PI) / 180));
  return hue - AMBER.shift * near ** AMBER.sharpness;
}

export function lch(color: Rgb): Rgb {
  const [l, a, b] = oklab(color);
  const hue = ((Math.atan2(b, a) * 180) / Math.PI + 360) % 360;
  return [l, Math.hypot(a, b), hue];
}

export function pageOf(color: Rgb): Rgb {
  const [l, c, h] = lch(color);
  return oklch(l, Math.min(c * PAGE_GAIN, PAGE_CHROMA), h);
}

export function inkOn(tone: InkTone, page: Rgb): Rgb {
  const [, c, h] = lch(page);
  const { lightness, gain, cap } = INK_TONES[tone];
  return oklch(lightness, Math.min(c * gain, cap), warmed(h));
}

export type ContentRank =
  "content" | "content-secondary" | "content-tertiary" | "content-quaternary";

type ContentTone = { lightness: number; gain: number; cap: number };

export const CONTENT: Record<ContentRank, ContentTone> = {
  content: { lightness: 1, gain: 0.382, cap: 0.015 },
  "content-secondary": { lightness: 0.842, gain: 2, cap: 0.055 },
  "content-tertiary": { lightness: 0.72, gain: 2.618, cap: 0.07 },
  "content-quaternary": { lightness: 0.58, gain: 2.618, cap: 0.07 },
};

export const CONTENT_ON_GLASS: Partial<Record<ContentRank, ContentTone>> = {
  "content-secondary": { lightness: 0.88, gain: 2, cap: 0.055 },
  "content-tertiary": { lightness: 0.8, gain: 2.618, cap: 0.07 },
  "content-quaternary": { lightness: 0.68, gain: 2.618, cap: 0.07 },
};

export const GLASS_TINT = 0.6;
export const GLASS_TONE = 0.5;
export const GLASS_FILL = 0.06;
export const GLASS_CHROMA = 0.382;

export function contentOn(
  rank: ContentRank,
  page: Rgb,
  context: "page" | "glass" = "page",
): Rgb {
  const [, c, h] = lch(page);
  const onGlass = context === "glass";
  const { lightness, gain, cap } =
    (onGlass && CONTENT_ON_GLASS[rank]) || CONTENT[rank];
  const chroma = onGlass ? c * GLASS_CHROMA : c;
  return oklch(lightness, Math.min(chroma * gain, cap), warmed(h));
}

export function ratio(a: Rgb, b: Rgb): number {
  const wcag = ([r, g, bl]: Rgb) =>
    0.2126 * toLinear(r) + 0.7152 * toLinear(g) + 0.0722 * toLinear(bl);
  const [high, low] = [wcag(a), wcag(b)].sort((x, y) => y - x);
  return (high + 0.05) / (low + 0.05);
}

const LIT_TOP = { lightness: 0.29, chroma: 0.06 } as const;

export function* pageGrounds(): Generator<Rgb> {
  for (let hue = 0; hue < 360; hue += 5) {
    for (const lightness of PAGE_DOMAIN.lightness)
      yield oklch(lightness, PAGE_CHROMA, hue);
    yield oklch(LIT_TOP.lightness, LIT_TOP.chroma, hue);
  }
}

export const glassGround = (page: Rgb, scene: Rgb = [1, 1, 1]): Rgb =>
  over(page, GLASS_TINT, scene.map((c) => c * GLASS_TONE) as unknown as Rgb);

export const HEAT = [3, 2, 1, 0].map((n) => fixed(100 / PHI ** n, 1));

export const RIM = {
  key: fixed(PHI ** -4, 3),
  fill: fixed(PHI ** -5, 3),
  shade: fixed(PHI ** -7, 3),
} as const;

export const PRESENCE = fixed(PHI, 3);

function inGamut(lightness: number, chroma: number, hue: number) {
  const a = chroma * Math.cos((hue * Math.PI) / 180);
  const b = chroma * Math.sin((hue * Math.PI) / 180);
  const l = (lightness + 0.3963377774 * a + 0.2158037573 * b) ** 3;
  const m = (lightness - 0.1055613458 * a - 0.0638541728 * b) ** 3;
  const s = (lightness - 0.0894841775 * a - 1.291485548 * b) ** 3;
  return [
    4.0767416621 * l - 3.3077115913 * m + 0.2309699292 * s,
    -1.2684380046 * l + 2.6097574011 * m - 0.3413193965 * s,
    -0.0041960863 * l - 0.7034186147 * m + 1.707614701 * s,
  ].every((c) => c >= -1e-6 && c <= 1 + 1e-6);
}

export function maxChroma(lightness: number, hue: number): number {
  let low = 0;
  let high = 0.4;
  for (let i = 0; i < 32; i++) {
    const mid = (low + high) / 2;
    if (inGamut(lightness, mid, hue)) low = mid;
    else high = mid;
  }
  return low;
}

export const VIVID = PAGE_DOMAIN.chroma[1];

export const GRADE_L = 0.8;

export const SIGNAL_LC = FLUENT / INTERVAL.fifth;

export const SIGNAL_HUES = {
  watched: 147,
  listed: 232,
  liked: 59,
  rated: 84,
  danger: 22,
} as const;

export type Signal = keyof typeof SIGNAL_HUES;

export function signal(name: Signal): readonly [number, number, number] {
  const hue = SIGNAL_HUES[name];
  const ground = hexRgb(PAGE_NEUTRAL);
  const chromaAt = (l: number) => Math.min(VIVID, maxChroma(l, hue));
  let low = 0.4;
  let high = 1;
  for (let i = 0; i < 40; i++) {
    const mid = (low + high) / 2;
    if (contrast(oklch(mid, chromaAt(mid), hue), ground) < SIGNAL_LC) low = mid;
    else high = mid;
  }
  return [fixed(high, 3), fixed(chromaAt(high) - 0.0005, 3), hue];
}

export const PAGE_GROUND = "#0a0a0a";

export const AVATAR_PLATE = "#0d0d0d";
export const AVATAR_INK = "#fcfcfb";

export const MASK_KEEP = "#000";

export const shade = (alpha: number): string => `rgb(0 0 0 / ${alpha})`;

export const glare = (alpha: number): string =>
  `rgb(var(--ink-rgb) / ${alpha})`;

export const channels = ([r, g, b]: readonly number[], alpha: number): string =>
  `rgb(${r} ${g} ${b} / ${alpha})`;
