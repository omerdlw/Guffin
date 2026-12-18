import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";
import {
  type ContentRank,
  contentOn,
  GLASS_FILL,
  glassGround,
  lch,
  PAGE_CHROMA,
  PAGE_DOMAIN,
  hexRgb,
  oklch,
  over,
  pageGrounds,
  ratio,
  type Rgb,
} from "@/design/tokens/colour";

const WHITE = [1, 1, 1] as const;
const RANKS: ContentRank[] = [
  "content",
  "content-secondary",
  "content-tertiary",
  "content-quaternary",
];
const NEEDS = {
  content: { page: 7, glass: 7 },
  "content-secondary": { page: 7, glass: 4.5 },
  "content-tertiary": { page: 4.5, glass: 4.5 },
  "content-quaternary": { page: 3, glass: 3 },
} as const;

function* darkPages(): Generator<Rgb> {
  for (let hue = 0; hue < 360; hue += 5)
    for (const lightness of PAGE_DOMAIN.lightness)
      yield oklch(lightness, PAGE_CHROMA, hue);
}

test("ratio matches WCAG's own anchors", () => {
  expect(ratio([0, 0, 0], WHITE)).toBeCloseTo(21, 5);
  expect(ratio(hexRgb("#767676"), WHITE)).toBeCloseTo(4.54, 2);
  expect(ratio(WHITE, hexRgb("#767676"))).toBeCloseTo(4.54, 2);
});

test.each(RANKS)("%s reads on every page a picture can give", (rank) => {
  for (const ground of pageGrounds())
    expect(ratio(contentOn(rank, ground), ground)).toBeGreaterThanOrEqual(
      NEEDS[rank].page,
    );
});

test("tertiary also reads on a resting fill", () => {
  for (const ground of pageGrounds())
    expect(
      ratio(contentOn("content-tertiary", ground), over(WHITE, 0.05, ground)),
    ).toBeGreaterThanOrEqual(4.5);
});

test.each(RANKS)("%s reads on glass over a white picture", (rank) => {
  for (const page of darkPages())
    expect(
      ratio(contentOn(rank, page, "glass"), glassGround(page)),
    ).toBeGreaterThanOrEqual(NEEDS[rank].glass);
});

test.each(RANKS)("%s reads on a filled row inside glass", (rank) => {
  for (const page of darkPages())
    expect(
      ratio(
        contentOn(rank, page, "glass"),
        over(WHITE, GLASS_FILL, glassGround(page)),
      ),
    ).toBeGreaterThanOrEqual(NEEDS[rank].glass);
});

test("the ranks never cross", () => {
  for (const ground of pageGrounds()) {
    const r = RANKS.map((rank) => ratio(contentOn(rank, ground), ground));
    expect([...r].sort((a, b) => b - a)).toEqual(r);
  }
  for (const page of darkPages()) {
    const ground = glassGround(page);
    const r = RANKS.map((rank) =>
      ratio(contentOn(rank, page, "glass"), ground),
    );
    expect([...r].sort((a, b) => b - a)).toEqual(r);
  }
});

test("text on glass takes a cut share of the ground's chroma", () => {
  const page = oklch(0.14, 0.02, 250);
  const [, ground] = lch(page);
  const [, chroma] = lch(contentOn("content-quaternary", page, "glass"));
  expect(chroma).toBeCloseTo(ground * 0.382 * 2.618, 4);
});

const LIGHT_CSS = readFileSync(
  join(process.cwd(), "src/design/styles/themes/light.css"),
  "utf8",
).replace(/\s+/g, " ");

function lightTones(selector: string): [number, number, number] {
  const at = LIGHT_CSS.indexOf(`${selector} {`);
  expect(at, selector).toBeGreaterThan(-1);
  const body = LIGHT_CSS.slice(at, LIGHT_CSS.indexOf("}", at));
  return ["--_l2", "--_l3", "--_l4"].map((name) =>
    Number(new RegExp(`${name}: ([\\d.]+);`).exec(body)?.[1]),
  ) as [number, number, number];
}

const LIGHT_PAGE = lightTones(
  ':root[data-theme="light"], [data-theme="light"] [data-page-scope]',
);
const LIGHT_GLASS = lightTones(
  '[data-theme="light"] :where(.dock-root, .glass, .glass-sheer, .glass-lens) [data-page-scope]',
);
const LIGHT_INK = oklch(0.2, 0, 0);
const LIGHT_GLASS_TINT = 0.84;

function lightContent(
  rank: ContentRank,
  chroma: number,
  hue: number,
  tones: readonly number[],
): Rgb {
  const index = RANKS.indexOf(rank);
  const lightness = index === 0 ? 0.2 : tones[index - 1];
  const [gain, cap] = index === 0 ? [1, 0.02] : [2.618, index === 1 ? 0.04 : 0.05];
  return oklch(lightness, Math.min(chroma * gain, cap), hue);
}

function* lightPages(): Generator<[Rgb, number, number]> {
  for (let hue = 0; hue < 360; hue += 5)
    for (const [lightness, chroma] of [
      [0.975, 0],
      [0.975, 0.018],
      [0.93, 0.03],
    ])
      yield [oklch(lightness, chroma, hue), chroma, hue];
}

test("the light theme writes the tones this test checks", () => {
  expect(LIGHT_PAGE.every(Number.isFinite)).toBe(true);
  expect(LIGHT_GLASS.every(Number.isFinite)).toBe(true);
  expect(LIGHT_CSS).toContain(
    `oklch(from var(--color-surface) calc(l + 0.01) c h) ${LIGHT_GLASS_TINT * 100}%`,
  );
});

test.each(RANKS)("%s reads on every light page", (rank) => {
  for (const [page, chroma, hue] of lightPages()) {
    const text = lightContent(rank, chroma, hue, LIGHT_PAGE);
    expect(ratio(text, page)).toBeGreaterThanOrEqual(NEEDS[rank].page);
    if (rank === "content-tertiary")
      expect(ratio(text, over(LIGHT_INK, 0.05, page))).toBeGreaterThanOrEqual(
        4.5,
      );
  }
});

test.each(RANKS)("%s reads on light glass over any picture", (rank) => {
  for (const [page, chroma, hue] of lightPages())
    for (const scene of [WHITE, [0, 0, 0] as const, [0.3, 0.3, 0.3] as const]) {
      const ground = over(page, LIGHT_GLASS_TINT, scene);
      const text = lightContent(rank, chroma * 0.382, hue, LIGHT_GLASS);
      expect(ratio(text, ground)).toBeGreaterThanOrEqual(NEEDS[rank].glass);
      expect(
        ratio(text, over(LIGHT_INK, GLASS_FILL, ground)),
      ).toBeGreaterThanOrEqual(NEEDS[rank].glass);
    }
});

test("the light ranks never cross", () => {
  for (const tones of [LIGHT_PAGE, LIGHT_GLASS])
    expect([...tones].sort((a, b) => a - b)).toEqual(tones);
});
