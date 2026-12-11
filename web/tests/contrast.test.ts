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
