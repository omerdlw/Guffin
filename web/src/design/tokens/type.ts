import { fixed, INTERVAL, semitone, snap } from "./harmony";

type Measure = "compact" | "text" | "heading" | "reading" | "display";

const LEADING = {
  compact: { ratio: INTERVAL.minorThird, grid: 4, mode: "ceil" },
  text: { ratio: INTERVAL.fifth, grid: 4, mode: "round" },
  heading: { ratio: INTERVAL.fourth, grid: 4, mode: "round" },
  reading: { ratio: INTERVAL.golden, grid: 1, mode: "round" },
  display: { ratio: INTERVAL.unison, grid: 1, mode: "round" },
} as const;

export const TYPE_STEPS = {
  micro: { semitones: -8, measure: "compact" },
  label: { semitones: -7, measure: "compact" },
  meta: { semitones: -5, measure: "compact" },
  control: { semitones: -4, measure: "compact" },
  body: { semitones: -2, measure: "text" },
  copy: { semitones: -1, measure: "text" },
  base: { semitones: 0, measure: "text" },
  prose: { semitones: 0, measure: "reading" },
  "prose-wide": { semitones: 1, measure: "reading" },
  title: { semitones: 2, measure: "text" },
  heading: { semitones: 7, measure: "heading" },
  "display-xs": { semitones: 14, measure: "display" },
  "display-sm": { semitones: 19, measure: "display" },
  "display-md": { semitones: 23, measure: "display" },
  "display-lg": { semitones: 26, measure: "display" },
  "display-xl": { semitones: 31, measure: "display" },
  "display-2xl": { semitones: 36, measure: "display" },
} as const satisfies Record<string, { semitones: number; measure: Measure }>;

export type TypeStep = keyof typeof TYPE_STEPS;

const LAMBDA = 1 / 5;
const OPEN = 0.02;
const BODY = Math.round(semitone(TYPE_STEPS.body.semitones));
const MICRO = Math.round(semitone(TYPE_STEPS.micro.semitones));
const K = OPEN / (Math.exp(LAMBDA * (BODY - MICRO)) - 1);

export const tracking = (px: number) =>
  K * (Math.exp(-LAMBDA * (px - BODY)) - 1);

interface TypeMetrics {
  size: number;
  line: number;
  tracking: number | null;
}

export function typeMetrics(step: TypeStep): TypeMetrics {
  const { semitones, measure } = TYPE_STEPS[step];
  const size = Math.round(semitone(semitones));
  if (measure === "display") return { size, line: 1, tracking: null };
  const { ratio, grid, mode } = LEADING[measure];
  const optical = tracking(size) * (measure === "reading" ? 1 / 2 : 1);
  return {
    size,
    line: snap(size * ratio, grid, mode),
    tracking: fixed(optical, 3),
  };
}

export function typeTokens(): Record<string, string> {
  const out: Record<string, string> = {};
  for (const step of Object.keys(TYPE_STEPS) as TypeStep[]) {
    const { size, line, tracking } = typeMetrics(step);
    out[`--type-${step}`] = `${size}px`;
    if (tracking !== null) out[`--type-${step}--tracking`] = `${tracking}em`;
    out[`--type-${step}--line-height`] =
      TYPE_STEPS[step].measure === "display" ? `${line}` : `${line}px`;
  }
  return out;
}
