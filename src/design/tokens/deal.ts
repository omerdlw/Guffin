import { fib, PHI, snap } from "./harmony";

export const DEAL = {
  poster: { min: fib(12), least: 3 },
  still: { min: fib(13), least: 1 },
  // seasons: a little larger than a still, so a short run of seasons still overflows
  season: { min: 280, least: 1 },
} as const;

export type Deal = keyof typeof DEAL;

export const dealGap = (width: number) => snap(width / PHI ** 8, 4);

export function dealCount(kind: Deal, width: number) {
  const { min, least } = DEAL[kind];
  const gap = dealGap(width);
  return Math.max(least, Math.floor((width + gap) / (min + gap)));
}

export function dealCard(kind: Deal, width: number) {
  const n = dealCount(kind, width);
  return (width - (n - 1) * dealGap(width)) / n;
}

function dealSteps(kind: Deal, upTo = 1152) {
  const steps: [from: number, n: number, gap: number][] = [];
  for (let width = 0; width <= upTo; width++) {
    const step = [width, dealCount(kind, width), dealGap(width)] as const;
    const last = steps.at(-1);
    if (!last || last[1] !== step[1] || last[2] !== step[2])
      steps.push([...step]);
  }
  return steps;
}

export function dealCss() {
  const lines = [
    ".deal-poster, .deal-still, .deal-season { container: deal / inline-size; }",
    ".deal-row { gap: var(--deal-gap); }",
    ".deal-item { flex: none; width: calc((100cqw - (var(--deal-n) - 1) * var(--deal-gap)) / var(--deal-n)); }",
    ".deal-fit { --deal-k: min(var(--deal-n), var(--deal-fit)); width: calc((100cqw - (var(--deal-k) - 1) * var(--deal-gap)) / var(--deal-k)); }",
  ];
  for (const kind of Object.keys(DEAL) as Deal[])
    for (const [from, n, gap] of dealSteps(kind)) {
      const rule = `.deal-${kind} > * { --deal-n: ${n}; --deal-gap: ${gap}px; }`;
      lines.push(
        from === 0 ? rule : `@container deal (width >= ${from}px) { ${rule} }`,
      );
    }
  return lines.join("\n");
}

export const DEAL_ITEM = "deal-item";

const DEAL_FIT = {
  1: "deal-item deal-fit [--deal-fit:1]",
  2: "deal-item deal-fit [--deal-fit:2]",
  3: "deal-item deal-fit [--deal-fit:3]",
  4: "deal-item deal-fit [--deal-fit:4]",
  5: "deal-item deal-fit [--deal-fit:5]",
  6: "deal-item deal-fit [--deal-fit:6]",
  7: "deal-item deal-fit [--deal-fit:7]",
} as const;

export const dealFit = (count: number) =>
  DEAL_FIT[Math.min(7, Math.max(1, count)) as keyof typeof DEAL_FIT];
