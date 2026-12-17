/*
 * What `npm run tokens` writes. Each value is chosen once, in TypeScript; these
 * pure functions turn the tables into the stylesheets and the doc tables that
 * restate them, so the copies cannot drift. scripts/tokens.mjs does the
 * writing (and `--check`, which `npm test` runs); nothing here touches a file.
 */
import {
  CONTENT,
  CONTENT_ON_GLASS,
  type ContentRank,
  GLASS_CHROMA,
} from "@/design/tokens/colour";
import { dealCss } from "@/design/tokens/deal";
import { CONTROL_SELECTOR, SOFT_PROPERTIES } from "@/design/tokens/interaction";
import {
  ASPECT,
  CONTROL,
  MEASURE,
  MENU_HEIGHT,
  RADIUS,
  SCROLL,
  SHADOW,
} from "@/design/tokens/shape";
import {
  LEADING,
  READING_WIDE,
  READING_WIDE_FROM,
  TRACKING,
  typeTokens,
} from "@/design/tokens/type";
import {
  EASE_EXIT,
  EASE_LIGHT,
  PAN_TIME,
  spring,
  SPRINGS,
  type SpringName,
  STAGGER,
} from "@/motion/choreography/pace";

const block = (selector: string, body: Record<string, string>) =>
  `${selector} {\n${Object.entries(body)
    .map(([name, value]) => `  ${name}: ${value};`)
    .join("\n")}\n}\n`;

const entries = (prefix: string, table: Record<string, string | number>) =>
  Object.fromEntries(
    Object.entries(table).map(([name, value]) => [`${prefix}${name}`, value]),
  ) as Record<string, string>;

const rem = (px: number) => `${px / 16}rem`;
const px = (n: number) => `${n}px`;

/* ---------------------------------------------------------------- type */

export function typeCss(): string {
  return (
    block("@theme static", {
      "--font-*": "initial",
      "--font-zuume": "var(--font-zuume)",
      "--font-rating": "var(--font-rating)",
      "--text-*": "initial",
      ...typeTokens(),
      "--leading-*": "initial",
      ...entries("--leading-", LEADING),
      "--tracking-*": "initial",
      ...entries("--tracking-", TRACKING),
    }) +
    block("@theme inline", {
      "--font-sans": "var(--font-geist), ui-sans-serif, system-ui, sans-serif",
      "--font-serif": "var(--font-newsreader), ui-serif, Georgia, serif",
    }) +
    `@media (width >= ${READING_WIDE_FROM}) {\n${block(":root", {
      "--text-reading": READING_WIDE.size,
      "--text-reading--line-height": READING_WIDE.line,
    })}}\n`
  );
}

/* --------------------------------------------------------------- shape */

export function shapeCss(): string {
  return (
    block("@theme", {
      "--radius-*": "initial",
      ...Object.fromEntries(
        Object.entries(RADIUS).map(([name, n]) => [`--radius-${name}`, px(n)]),
      ),
      "--shadow-*": "initial",
      ...entries("--shadow-", SHADOW),
      "--inset-shadow-*": "initial",
      "--drop-shadow-*": "initial",
      "--blur-*": "initial",
      ...entries("--aspect-", ASPECT),
      ...entries("--container-", MEASURE),
    }) +
    block("@theme inline", { "--spacing-menu": MENU_HEIGHT }) +
    block("@theme static", {
      ...Object.fromEntries(
        Object.entries(CONTROL).map(([size, n]) => [
          `--spacing-control-${size}`,
          rem(n),
        ]),
      ),
      ...entries("--spacing-scroll-", SCROLL),
    })
  );
}

/* -------------------------------------------------------------- motion */

const bezier = (curve: readonly number[]) =>
  `cubic-bezier(${curve.join(", ")})`;

export function motionCss(): string {
  const springs: Record<string, string> = {};
  for (const name of Object.keys(SPRINGS) as SpringName[]) {
    const { duration, ease } = spring(name);
    springs[`--spring-${name}-time`] = `${duration}s`;
    springs[`--spring-${name}`] = ease;
  }
  return (
    block("@theme", { "--ease-*": "initial" }) +
    block("@theme static", {
      ...springs,
      "--curve-light": bezier(EASE_LIGHT),
      "--curve-exit": bezier(EASE_EXIT),
      "--stagger": `${STAGGER}s`,
      "--pan-time": `${PAN_TIME}s`,
    })
  );
}

/* ---------------------------------------------------------------- soft */

/**
 * Every control eases its paint on the touch spring, in and out alike. A
 * stage's own state rules (choreo.ts) keep the same list for what they leave
 * alone.
 */
export function softCss(): string {
  const list = SOFT_PROPERTIES.join(", ");
  return (
    `@layer base {\n` +
    block(":root", {
      "--soft-time": "var(--spring-touch-time)",
      "--soft-ease": "var(--spring-touch)",
      "--soft-props": list,
    }) +
    block(`:where(${CONTROL_SELECTOR}, [class*="hover:"])`, {
      "transition-property": "var(--soft-props)",
      "transition-duration": "var(--soft-time)",
      "transition-timing-function": "var(--soft-ease)",
    }) +
    block(`:where([class*="hover:opacity"])`, {
      "transition-property": "var(--soft-props), opacity",
    }) +
    `}\n`
  );
}

/* ------------------------------------------------------- content ranks */

type Tone = { lightness: number; gain: number; cap: number };
const RANKS = Object.keys(CONTENT) as ContentRank[];
const GLASS_SCOPE = ".dock-root, .glass, .glass-sheer, .glass-lens";

const tones = (context: "page" | "glass") =>
  Object.fromEntries(
    RANKS.map((rank) => [
      rank,
      (context === "glass" && CONTENT_ON_GLASS[rank]) || CONTENT[rank],
    ]),
  ) as Record<ContentRank, Tone>;

/** A rank's lightness is the context's knob; its tint is the rank's own. */
const KNOB = {
  "content-secondary": "--_l2",
  "content-tertiary": "--_l3",
  "content-quaternary": "--_l4",
} as const satisfies Partial<Record<ContentRank, string>>;

const knobs = (t: Record<ContentRank, Tone>) =>
  Object.fromEntries(
    Object.entries(KNOB).map(([rank, knob]) => [
      knob,
      `${t[rank as ContentRank].lightness}`,
    ]),
  );

/**
 * One rank up, in the context's own tones: tertiary reads as secondary and
 * quaternary takes tertiary's lightness. On a picture and under more contrast.
 */
const lifted = (t: Record<ContentRank, Tone>) => ({
  "--_l2": `${t["content-secondary"].lightness}`,
  "--_l4": `${t["content-tertiary"].lightness}`,
  "--color-content-tertiary": "var(--color-content-secondary)",
});

export function contentCss(): string {
  const page = tones("page");
  const glass = tones("glass");
  // Quaternary borrows tertiary's lightness when lifted, so it must share its tint.
  for (const t of [page, glass]) {
    const [a, b] = [t["content-tertiary"], t["content-quaternary"]];
    if (a.gain !== b.gain || a.cap !== b.cap)
      throw new Error("tertiary and quaternary must share a tint");
  }
  for (const rank of RANKS)
    if (
      glass[rank].gain !== page[rank].gain ||
      glass[rank].cap !== page[rank].cap
    )
      throw new Error(`${rank}: glass changes lightness only`);

  const formula = Object.fromEntries(
    RANKS.map((rank) => {
      const { lightness, gain, cap } = page[rank];
      const l =
        rank in KNOB ? `var(${KNOB[rank as keyof typeof KNOB]})` : lightness;
      return [
        `--color-${rank}`,
        `oklch(from var(--_content-ground) ${l} calc(min(c * ${gain}, ${cap})) h)`,
      ];
    }),
  );
  const glassScope = `:is(${GLASS_SCOPE}), :where(${GLASS_SCOPE}) [data-page-scope]`;
  const lift = { "--color-content-tertiary": "var(--color-content-secondary)" };

  return (
    `@layer base {\n` +
    block(`:root, [data-page-scope], ${GLASS_SCOPE}, .on-media`, formula) +
    block(":root, [data-page-scope]", {
      "--_content-ground": "var(--_light-ground)",
      ...knobs(page),
      "--color-content-inverse": "var(--color-surface)",
    }) +
    block(glassScope, {
      "--_content-ground": `oklch(from var(--_light-ground) l calc(c * ${GLASS_CHROMA}) h)`,
      ...knobs(glass),
    }) +
    block(".on-media", {
      "--_content-ground": "var(--_light-ground)",
      ...lifted(page),
    }) +
    `@media (prefers-contrast: more) {\n` +
    block(":root, [data-page-scope], .on-media", lifted(page)) +
    block(glassScope, lifted(glass)) +
    `}\n` +
    `@media (hover: hover) {\n` +
    block(".group:hover", lift) +
    `}\n` +
    block('[data-highlighted], .group[aria-expanded="true"]', lift) +
    `}\n`
  );
}

/* ------------------------------------------------------------- outputs */

export const STYLESHEETS: Record<string, () => string> = {
  "src/design/styles/tokens/type.css": typeCss,
  "src/design/styles/tokens/shape.css": shapeCss,
  "src/design/styles/tokens/motion.css": motionCss,
  "src/design/styles/themes/content.css": contentCss,
  "src/design/styles/soft.css": softCss,
  "src/design/styles/deal.css": dealCss,
};
