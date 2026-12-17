import {
  CONTENT,
  CONTENT_ON_GLASS,
  type ContentRank,
  GLASS_CHROMA,
  signal,
  SIGNAL_HUES,
  type Signal,
} from "@/design/tokens/colour";
import { dealCss } from "@/design/tokens/deal";
import { CONTROL_SELECTOR, SOFT_PROPERTIES } from "@/design/tokens/interaction";
import {
  ASPECT,
  CONTROL,
  CONTROL_BOX,
  type ControlSize,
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
  TYPE,
  type TypeStep,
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

const lifted = (t: Record<ContentRank, Tone>) => ({
  "--_l2": `${t["content-secondary"].lightness}`,
  "--_l4": `${t["content-tertiary"].lightness}`,
  "--color-content-tertiary": "var(--color-content-secondary)",
});

export function contentCss(): string {
  const page = tones("page");
  const glass = tones("glass");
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

export const STYLESHEETS: Record<string, () => string> = {
  "src/design/styles/tokens/type.css": typeCss,
  "src/design/styles/tokens/shape.css": shapeCss,
  "src/design/styles/tokens/motion.css": motionCss,
  "src/design/styles/themes/content.css": contentCss,
  "src/design/styles/soft.css": softCss,
  "src/design/styles/deal.css": dealCss,
};

export interface DocTable {
  doc: string;
  header: string[];
  align?: ("left" | "right")[];
  rows: { key: string; cells: (string | null)[] }[];
}

const code = (s: string) => `\`${s}\``;
const sign = (n: number, unit = "") =>
  n === 0 ? "0" : `${n > 0 ? "+" : "−"}${Math.abs(n)}${unit}`;
const remPx = (value: string) => parseFloat(value) * 16;

function fluid(size: string, width: number) {
  const clamp =
    /^clamp\(([\d.]+)rem, (?:(-?[\d.]+)rem \+ )?([\d.]+)vw, ([\d.]+)rem\)$/.exec(
      size,
    );
  if (!clamp) return remPx(size);
  const [, lo, base = "0", vw, hi] = clamp;
  return Math.min(
    Math.max(remPx(base) + (Number(vw) / 100) * width, remPx(lo)),
    remPx(hi),
  );
}

function measure(step: TypeStep) {
  const { size, line } = TYPE[step];
  if (step === "reading")
    return `${remPx(size)} / ${remPx(line)}, ${remPx(READING_WIDE.size)} / ${remPx(READING_WIDE.line)} from ${READING_WIDE_FROM}`;
  if (size.startsWith("clamp"))
    return `${Math.round(fluid(size, 640))} to ${Math.round(fluid(size, 1024))} / ${line}`;
  return `${remPx(size)} / ${line === "1" ? 1 : remPx(line)}`;
}

const radiusName = (cls: string) => cls.replace("rounded-", "");
const typeName = (cls: string) => cls.replace("text-", "");
const spacing = (cls: string) => Number(cls.split("-").at(-1)) * 4;

interface Manifest {
  motion: { stages: Record<string, { file: string }> };
}

export function docTables(manifest: Manifest): Record<string, DocTable> {
  const page = tones("page");
  const glass = tones("glass");
  return {
    radius: {
      doc: "docs/design/05-shape.md",
      header: ["Token", "px", "For"],
      rows: [
        ...Object.entries(RADIUS).map(([name, n]) => ({
          key: code(`rounded-${name}`),
          cells: [`${n}`],
        })),
        { key: code("rounded-full"), cells: ["—"] },
      ],
    },
    control: {
      doc: "docs/design/05-shape.md",
      header: [
        "Size",
        "Height class",
        "px",
        "Padding",
        "Gap",
        "Type",
        "Icon",
        "Radius",
        "For",
      ],
      rows: (Object.keys(CONTROL_BOX) as ControlSize[]).map((size) => {
        const box = CONTROL_BOX[size];
        return {
          key: code(size),
          cells: [
            code(box.height),
            `${CONTROL[size]}`,
            `${spacing(box.px)}`,
            `${spacing(box.gap)}`,
            code(typeName(box.text)),
            `${box.icon}`,
            code(radiusName(box.radius)),
          ],
        };
      }),
    },
    type: {
      doc: "docs/design/04-type.md",
      header: ["Utility", "Size / line", "Tracking", "Weight", "For"],
      align: ["left", "left", "right", "right", "left"],
      rows: (Object.keys(TYPE) as TypeStep[]).map((step) => {
        const { tracking, weight } = TYPE[step];
        return {
          key: code(`text-${step}`),
          cells: [
            measure(step),
            tracking === undefined ? "—" : sign(parseFloat(tracking), "em"),
            `${weight}`,
          ],
        };
      }),
    },
    ranks: {
      doc: "docs/design/03-colour.md",
      header: [
        "Rank",
        "Needs on the page",
        "Needs on glass",
        "Page L",
        "Glass L",
      ],
      align: ["left", "left", "left", "right", "right"],
      rows: RANKS.map((rank) => ({
        key: code(rank),
        cells: [
          null,
          null,
          `${page[rank].lightness}`,
          glass[rank].lightness === 1 ? "1" : glass[rank].lightness.toFixed(2),
        ],
      })),
    },
    signals: {
      doc: "docs/design/03-colour.md",
      header: ["Token", "Value", "Role"],
      rows: (Object.keys(SIGNAL_HUES) as Signal[]).map((name) => {
        const [l, c, h] = signal(name);
        return { key: code(name), cells: [`oklch(${l} ${c} ${h})`] };
      }),
    },
    springs: {
      doc: "docs/design/06-motion.md",
      header: ["Spring", "Duration", "Bounce", "Rests in", "For"],
      rows: (Object.keys(SPRINGS) as SpringName[]).map((name) => ({
        key: code(name),
        cells: [
          `${SPRINGS[name].duration}s`,
          `${SPRINGS[name].bounce}`,
          `${spring(name).duration}s`,
        ],
      })),
    },
    stages: {
      doc: "docs/design/06-motion.md",
      header: ["Stage scope", "File", "Carries"],
      rows: Object.entries(manifest.motion.stages).map(([scope, { file }]) => ({
        key: code(scope),
        cells: [code(file)],
      })),
    },
  };
}
