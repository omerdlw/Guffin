export interface TypeSpec {
  size: string;
  line: string;
  tracking?: string;
  weight: number;
}

const STEPS = {
  caption: {
    size: "0.6875rem",
    line: "1rem",
    tracking: "0.013em",
    weight: 500,
  },
  footnote: { size: "0.75rem", line: "1rem", tracking: "0.008em", weight: 400 },
  body: { size: "0.875rem", line: "1.25rem", tracking: "0em", weight: 400 },
  callout: { size: "1rem", line: "1.5rem", tracking: "-0.005em", weight: 400 },
  reading: {
    size: "1rem",
    line: "1.625rem",
    tracking: "-0.003em",
    weight: 400,
  },
  title: {
    size: "1.125rem",
    line: "1.5rem",
    tracking: "-0.009em",
    weight: 600,
  },
  heading: {
    size: "1.5rem",
    line: "1.875rem",
    tracking: "-0.014em",
    weight: 600,
  },
  figure: { size: "2.5rem", line: "1", weight: 700 },
  "display-sm": {
    size: "clamp(2.25rem, -0.25rem + 6.25vw, 3.75rem)",
    line: "1",
    weight: 700,
  },
  "display-md": {
    size: "clamp(3rem, 0.5rem + 6.25vw, 4.5rem)",
    line: "1",
    weight: 700,
  },
  "display-lg": {
    size: "clamp(3.75rem, 9.375vw, 6rem)",
    line: "1",
    weight: 700,
  },
  "display-xl": {
    size: "clamp(4.5rem, -1.3333rem + 14.5833vw, 8rem)",
    line: "1",
    weight: 700,
  },
} as const satisfies Record<string, TypeSpec>;

export type TypeStep = keyof typeof STEPS;

export const TYPE: Record<TypeStep, TypeSpec> = STEPS;

export const LEADING = { crop: "0.8" } as const;
export const TRACKING = { label: "0.08em" } as const;

/** `reading` takes these sizes from `READING_WIDE_FROM` up. */
export const READING_WIDE = { size: "1.0625rem", line: "1.75rem" } as const;
export const READING_WIDE_FROM = "40rem";

export function typeTokens(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const step of Object.keys(TYPE) as TypeStep[]) {
    const { size, line, tracking, weight } = TYPE[step];
    out[`--text-${step}`] = size;
    out[`--text-${step}--line-height`] = line;
    if (tracking !== undefined)
      out[`--text-${step}--letter-spacing`] = tracking;
    out[`--text-${step}--font-weight`] = `${weight}`;
  }
  return out;
}
