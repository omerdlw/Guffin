import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import {
  ThemeButton,
  ThemeIcon,
  ThemeSpinner,
  ThemeTooltip,
} from "@omerdlw/base-framework/theme";
import { createElement, type ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, test, vi } from "vitest";
import { Avatar, AVATAR } from "@/design/primitives/avatar";
import { Image, IMAGE } from "@/design/primitives/image";
import { Button, BUTTON, linkVariants } from "@/design/primitives/button";
import { Carousel, CAROUSEL, clipPathFor } from "@/design/primitives/carousel";
import {
  HIGHLIGHT,
  HighlightGroup,
  useHighlight,
} from "@/design/primitives/highlight";
import { Icon } from "@/design/primitives/icon";
import { Input, INPUT, Textarea } from "@/design/primitives/input";
import { Loader, LOADER, Spinner } from "@/design/primitives/loader";
import { SKELETON_PARTS } from "@/design/primitives/skeleton";
import {
  mediaCardVariants,
  mediaFrameVariants,
} from "@/design/primitives/media-card";
import { SELECT } from "@/design/primitives/select";
import { FloatTipProvider, placeTooltip } from "@/design/primitives/tooltip";
import { TOOLTIP_PARTS } from "@/design/primitives/tip";
import {
  contrast,
  GRADE_L,
  HEAT,
  hexRgb,
  INK,
  INK_STEPS,
  INK_TONES,
  inkVar,
  type InkTone,
  TEXT_ROLES,
  AMBER,
  warmed,
  inkOn,
  type InkStep,
  maxChroma,
  oklab,
  oklch,
  over,
  PAGE_CHROMA,
  PAGE_DOMAIN,
  PAGE_GAIN,
  PAGE_NEUTRAL,
  pageOf,
  PRESENCE,
  RIM,
  signal,
  type Signal,
  SIGNAL_HUES,
  SIGNAL_LC,
  VIVID,
} from "@/design/tokens/colour";
import {
  CONTROL,
  CONTROL_PITCH,
  FIB_SPACING,
  HAIR,
  nested,
  RADIUS,
  RADIUS_PITCH,
  SWELL,
  Z_INDEX,
} from "@/design/tokens/shape";
import {
  fib,
  fixed,
  INTERVAL,
  PHI,
  semitone,
  snap,
} from "@/design/tokens/harmony";
import {
  COLUMNS_CLASS,
  CONTAINER_CLASS,
  MARQUEE_SIZE,
  PAGE_CLASS,
  PAGE_PITCH,
  pageBodyClass,
} from "@/design/tokens/layout";
import {
  DEAL,
  dealCard,
  dealCount,
  dealCss,
  dealGap,
} from "@/design/tokens/deal";
import {
  cornerCss,
  cornerDistance,
  cornerPath,
  cornerSvg,
  cornerPolyline,
  cornerStyle,
  nestedGap,
  openShapeOf,
  cornerSegments,
  curvatureAt,
  shapeOf,
  SMOOTHING,
  TOKEN_SIDES,
} from "@/design/tokens/corner";
import { smoothedProbe } from "@omerdlw/liquid-glass";
import * as tones from "@/design/tokens/tones";
import {
  tracking,
  TYPE_STEPS,
  typeMetrics,
  type TypeStep,
  typeTokens,
} from "@/design/tokens/type";
import {
  FEEL,
  handoffIn,
  handoffOut,
  handoffRow,
  hoverScale,
  motionTint,
  pressScale,
  tintFor,
} from "@/design/liquid-glass.theme";
import { DesignProvider } from "@/design/provider";
import { cn } from "@/design/tokens/recipe";
import * as surface from "@/design/dock/surface";
import { FRAMEWORK_ICONS, themes } from "@/design/framework.theme";
import { listMarkVariants, listRowVariants } from "@/social/lists/model";
import * as pace from "@/motion/choreography/pace";
import { tone } from "@/motion/choreography/pace";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const THEMES = [
  "page",
  "surfaces",
  "grade",
  "glass",
  "palette",
  "ink",
  "contexts",
]
  .map((n) => read(`src/design/styles/themes/${n}.css`))
  .join("\n");
const COLOUR_DOC = read("docs/design/03-colour.md");
const STEPS = Object.keys(INK_STEPS) as InkStep[];

const alphaIn = (name: string) =>
  Number(THEMES.match(new RegExp(`${name}:[^;]*/\\s*([\\d.]+)\\)`))?.[1]);

const FLAT_THEMES = THEMES.replace(/\s+/g, " ")
  .replace(/\( /g, "(")
  .replace(/ \)/g, ")");

function* pages() {
  const [l0, l1] = PAGE_DOMAIN.lightness;
  const [c0, c1] = PAGE_DOMAIN.chroma;
  for (let l = l0; l <= l1 + 1e-9; l += 0.01)
    for (let c = c0; c <= c1 + 1e-9; c += 0.017)
      for (let h = 0; h < 360; h += 15) yield oklch(l, c, h);
}

describe("the maths", () => {
  test.each([
    ["#888888", "#ffffff", 63.06],
    ["#ffffff", "#888888", 68.54],
    ["#000000", "#aaaaaa", 58.15],
    ["#aaaaaa", "#000000", 56.24],
    ["#112233", "#ddeeff", 91.67],
    ["#ddeeff", "#112233", 93.07],
  ])("APCA Lc of %s on %s is %d", (text, ground, lc) => {
    expect(contrast(hexRgb(text), hexRgb(ground))).toBeCloseTo(lc, 1);
  });

  test("OKLab puts white at L 1 and black at L 0", () => {
    expect(oklab([1, 1, 1])[0]).toBeCloseTo(1, 6);
    expect(oklab([0, 0, 0])[0]).toBeCloseTo(0, 6);
  });

  test("OKLCH and OKLab are inverses inside the gamut", () => {
    const [l, a, b] = oklab(oklch(0.62, 0.1, 40));
    expect(l).toBeCloseTo(0.62, 4);
    expect(Math.hypot(a, b)).toBeCloseTo(0.1, 4);
  });
});

describe("ink", () => {
  test("styles/themes' page is PAGE_NEUTRAL pushed by PAGE_GAIN", () => {
    expect(THEMES).toContain(
      `--ink-rgb: ${INK.map((c) => Math.round(c * 255)).join(" ")};`,
    );
    expect(THEMES).toContain(`var(--ambient-page, ${PAGE_NEUTRAL})`);
    expect(THEMES).toContain(`min(c * ${PAGE_GAIN}, ${PAGE_CHROMA})`);
  });

  test("--page-warm turns the page's yellows to amber by AMBER", () => {
    expect(FLAT_THEMES).toContain(
      `calc(h - ${AMBER.shift} * pow(max(0, cos((h - ${AMBER.hue}) * 1deg)), ${AMBER.sharpness}))`,
    );
    expect(FLAT_THEMES).toContain("--ink-ground: var(--page-warm);");
    expect(warmed(AMBER.hue)).toBe(AMBER.hue - AMBER.shift);
    expect(Math.abs(warmed(240) - 240)).toBeLessThan(0.01);
    expect(Math.abs(warmed(30) - 30)).toBeLessThan(0.01);
  });

  test.each(Object.entries(INK_TONES))(
    "--%s is its INK_TONES lightness and chroma",
    (tone, { lightness, gain, cap }) => {
      const name = tone === "ink" ? "--ink" : `--ink-${tone}`;
      expect(FLAT_THEMES).toContain(
        `${name}: oklch(from var(--ink-ground) ${lightness} calc(min(c * ${gain}, ${cap})) h);`,
      );
    },
  );

  test.each(STEPS)(
    "--ink-%s is solved to its Lc on the neutral page",
    (step) => {
      const page = pageOf(hexRgb(PAGE_NEUTRAL));
      const lc = contrast(inkOn(step, page), page);
      expect(Math.abs(lc - INK_STEPS[step])).toBeLessThan(0.5);
    },
  );

  test.each(Object.entries(TEXT_ROLES))(
    "the %s text role defaults to ink %s and is a colour token",
    (role, tone) => {
      expect(FLAT_THEMES).toContain(
        `--role-${role}: ${inkVar(tone as InkTone)};`,
      );
      expect(TOKENS).toContain(`--color-role-${role}: var(--role-${role});`);
    },
  );

  test("the ladder holds on every page a picture can give", () => {
    let pagesSeen = 0;
    for (const picture of pages()) {
      pagesSeen++;
      const page = pageOf(picture);
      const lcs = STEPS.map((step) => contrast(inkOn(step, page), page));
      STEPS.forEach((step, i) => {
        expect(Math.abs(lcs[i] - INK_STEPS[step]), step).toBeLessThan(3.5);
        if (i) expect(lcs[i], step).toBeLessThan(lcs[i - 1]);
      });
      expect(contrast(inkOn("ink", page), page)).toBeGreaterThan(lcs[0]);
    }
    expect(pagesSeen).toBeGreaterThan(1000);
  });

  test("the 03 table lists each step's lightness and Lc", () => {
    const page = pageOf(hexRgb(PAGE_NEUTRAL));
    for (const step of STEPS) {
      const row = COLOUR_DOC.split("\n").find((line) =>
        line.startsWith(`| \`text-ink-${step}\``),
      );
      const [, lightness, lc] = row!
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim());
      expect(Number(lightness), step).toBe(INK_TONES[step].lightness);
      expect(Number(lc), step).toBe(fixed1(contrast(inkOn(step, page), page)));
    }
  });
});

const fixed1 = (x: number) => Math.round(x * 10) / 10;

describe("surfaces", () => {
  const lift = (names: string[], ground = hexRgb(PAGE_NEUTRAL)) => {
    const pageInk = oklch(1, 0, 0);
    const lightness = [0, ...names.map(alphaIn)].map(
      (alpha) => oklab(over(pageInk, alpha, ground))[0],
    );
    return lightness.slice(1).map((l, i) => l - lightness[i]);
  };
  const even = (steps: number[]) => {
    const mean = steps.reduce((a, b) => a + b) / steps.length;
    for (const step of steps)
      expect(Math.abs(step - mean) / mean).toBeLessThan(0.1);
  };

  test("--fill rises from a picture's page and through its states in even steps", () => {
    const picturePage = oklch(
      (PAGE_DOMAIN.lightness[0] + PAGE_DOMAIN.lightness[1]) / 2,
      0,
      0,
    );
    even(lift(["--fill", "--fill-hover", "--fill-active"], picturePage));
  });

  test("on the black neutral page --fill's states still rise in even steps", () => {
    const [, ...states] = lift(["--fill", "--fill-hover", "--fill-active"]);
    even(states);
  });

  test("--glass-control's hover and press are even steps", () => {
    const [rest, ...states] = lift([
      "--glass-control",
      "--glass-control-hover",
      "--glass-control-active",
    ]);
    even(states);
    expect(rest).toBeGreaterThan(states[0]);
  });
});

describe("heat", () => {
  test("the ramp is the grade at 1/φ³ … 1", () => {
    expect(HEAT).toEqual([23.6, 38.2, 61.8, 100]);
  });

  test.each([1, 2, 3])("--heat-%i is HEAT's step", (n) => {
    const percent = THEMES.match(
      new RegExp(
        `--heat-${n}: color-mix\\(in oklab, var\\(--grade\\) ([\\d.]+)%`,
      ),
    )?.[1];
    expect(Number(percent)).toBe(HEAT[n - 1]);
  });

  test("--heat-4 is the grade itself", () => {
    expect(THEMES).toContain("--heat-4: var(--grade);");
  });
});

describe("rims", () => {
  test("the rim ladder is φ^−4, φ^−5, φ^−7", () => {
    expect(RIM).toEqual({ key: 0.146, fill: 0.09, shade: 0.034 });
  });

  test.each(Object.keys(RIM) as (keyof typeof RIM)[])(
    "every --rim-*-%s is RIM's step",
    (step) => {
      const glass = THEMES.split("[data-reticle]")[0];
      const found = [
        ...glass.matchAll(
          new RegExp(
            `--rim-(?:grade-|chosen-)?${step}:[^;]*?rgb\\(255 255 255 / ([\\d.]+)\\)`,
            "g",
          ),
        ),
      ].map((m) => Number(m[1]));
      expect(found.length).toBe(3);
      for (const alpha of found) expect(alpha).toBe(RIM[step]);
    },
  );

  test("a picture's light folds in at φ times its presence", () => {
    const factors = [
      ...THEMES.matchAll(/--ambient-presence, 0\) \* ([\d.]+)\)/g),
    ].map((m) => Number(m[1]));
    expect(factors.length).toBeGreaterThan(0);
    for (const f of factors) expect(f).toBe(PRESENCE);
  });
});

describe("signals", () => {
  const SIGNALS = Object.keys(SIGNAL_HUES) as Signal[];

  test.each(SIGNALS)("--%s is the solved signal", (name) => {
    const [l, c, h] = signal(name);
    expect(THEMES).toContain(`--${name}: oklch(${l} ${c} ${h});`);
  });

  test.each(SIGNALS)("--%s sits inside the gamut at vivid chroma", (name) => {
    const [l, c, h] = signal(name);
    expect(c).toBeLessThanOrEqual(VIVID);
    expect(c).toBeLessThanOrEqual(maxChroma(l, h));
  });

  test("every signal holds Lc 60 on every page a picture can give", () => {
    for (const ground of pages())
      for (const name of SIGNALS) {
        const [l, c, h] = signal(name);
        expect(
          Math.abs(contrast(oklch(l, c, h), ground) - SIGNAL_LC),
          name,
        ).toBeLessThan(6);
      }
  });

  test("the 03 table lists each signal's solved OKLCH", () => {
    for (const name of SIGNALS) {
      const [l, c, h] = signal(name);
      const row = COLOUR_DOC.split("\n").find((line) =>
        line.startsWith(`| \`${name}\``),
      );
      expect(row, name).toContain(`oklch(${l} ${c} ${h})`);
    }
  });
});

describe("the grade", () => {
  test("is the page's own hue at GRADE_L, its chroma held to VIVID", () => {
    expect(THEMES).toContain(
      `from var(--page) ${GRADE_L} calc(min(c * 4.236, ${VIVID})) h`,
    );
  });

  test("the page light is the page's own hue, never a region's", () => {
    expect(THEMES).not.toMatch(/--ambient-(accent|top|left|right)/);
    for (const side of ["top", "left", "right"])
      expect(THEMES.split(`--light-${side}:`)[1].split(";")[0]).toContain(
        "from var(--light)",
      );
  });

  test("reads on the page at every hue", () => {
    const ground = hexRgb(PAGE_NEUTRAL);
    for (let h = 0; h < 360; h += 5)
      expect(contrast(oklch(GRADE_L, VIVID, h), ground)).toBeGreaterThan(
        SIGNAL_LC - 3,
      );
  });

  test("the page light glows at the rim key and fill", () => {
    const alphas = ["top", "left", "right"].map((side) => {
      const light = THEMES.split(`--light-${side}:`)[1].split(";")[0];
      return Number(
        /calc\(([\d.]+) \* var\(--presence-lit\)\)/.exec(light)?.[1],
      );
    });
    expect(alphas).toEqual([RIM.key, RIM.fill, RIM.fill]);
  });
});

const TOKENS = ["type", "colour", "shape", "motion"]
  .map((n) => read(`src/design/styles/tokens/${n}.css`))
  .join("\n");
const RECIPES = ["src/design", "src/design/primitives"]
  .flatMap((dir) =>
    readdirSync(join(process.cwd(), dir))
      .filter((path) => /\.tsx?$/.test(path))
      .map((path) => read(join(dir, path))),
  )
  .join("\n");
const SHAPE = read("docs/design/05-shape.md");
const COLOUR = read("docs/design/03-colour.md");
const MOTION = read("docs/design/06-motion.md");

function rows(doc: string, first: RegExp): string[][] {
  return doc
    .split("\n")
    .filter((line) => line.startsWith("|"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    )
    .filter(([cell]) => first.test(cell));
}

const token = (css: string, name: string) =>
  css.match(new RegExp(`${name}:\\s*([^;]+);`))?.[1].trim();

describe("radius", () => {
  test.each(Object.entries(RADIUS))(
    "%s is the same in geometry.ts and styles/tokens",
    (name, px) => {
      expect(token(TOKENS, `--radius-${name}`)).toBe(`${px}px`);
    },
  );

  test("the 05 table lists every radius at its value", () => {
    const table = Object.fromEntries(
      rows(SHAPE, /^`rounded-\w+`$/)
        .filter(([, px]) => px !== "—")
        .map(([name, px]) => [name.slice("`rounded-".length, -1), Number(px)]),
    );
    expect(table).toEqual(RADIUS);
  });
});

describe("control ladder", () => {
  test("the 05 table's heights are the tokens'", () => {
    const table = rows(SHAPE, /^`(xs|sm|chrome|md|lg)`$/);
    expect(table).toHaveLength(5);
    for (const [size, , px] of table) {
      const rem = token(TOKENS, `--spacing-control-${size.slice(1, -1)}`);
      expect(rem, size).toMatch(/rem$/);
      expect(parseFloat(rem!) * 16, size).toBe(Number(px));
    }
  });
});

describe("stacking", () => {
  test("the 05 z table is Z_INDEX's layers, in order", () => {
    const table = rows(SHAPE.slice(SHAPE.indexOf("**Stacking**")), /\w/)
      .filter(([, z]) => /^\d+( \/ \d+)?$/.test(z ?? ""))
      .flatMap(([, z]) => z.split(" / ").map(Number));
    const layers = Object.values(Z_INDEX).filter((z) => z >= 100);
    expect(table).toEqual(layers);
  });

  test("a literal z in a recipe names the Z_INDEX entry it mirrors", () => {
    const literals = [
      ...RECIPES.matchAll(/-- Z_INDEX\.(\w+)\n\s*"[^"]*\bz-(\d{3})\b/g),
    ];
    expect(literals.length).toBeGreaterThan(0);
    expect(literals.length).toBe((RECIPES.match(/\bz-\d{3}\b/g) ?? []).length);
    for (const [, name, z] of literals) {
      expect(Z_INDEX[name as keyof typeof Z_INDEX], name).toBe(Number(z));
    }
  });
});

describe("ink", () => {
  test("the 03 table's lightnesses are styles/themes'", () => {
    const table = rows(COLOUR, /^`text-ink(-\w+)?`$/);
    expect(table).toHaveLength(5);
    for (const [name, lightness] of table) {
      const value = token(FLAT_THEMES, `--${name.slice("`text-".length, -1)}`);
      const found = value?.match(/var\(--ink-ground\) ([\d.]+) /)?.[1];
      expect(Number(found), name).toBe(Number(lightness));
    }
  });
});

describe("motion vocabulary", () => {
  test("the 06 staggers row is pace.ts's STAGGER", () => {
    const [row] = rows(MOTION, /^Staggers$/);
    const named = Object.fromEntries(
      [...row[1].matchAll(/(\w+) (\d+)/g)].map(([, name, ms]) => [
        name,
        Number(ms) / 1000,
      ]),
    );
    expect(named).toEqual(pace.STAGGER);
  });

  test("the 06 curve table is pace.ts's curves", () => {
    const table = rows(MOTION, /^`[A-Z]+`$/);
    expect(table.length).toBeGreaterThan(0);
    for (const [name, bezier] of table) {
      const curve = pace[name.slice(1, -1) as keyof typeof pace];
      if (typeof curve === "string") {
        const [, n, k] = bezier.match(
          /^`springEase\((\d+), 1 - PHI \*\* -(\d+)\)`$/,
        )!;
        expect(curve, name).toBe(
          pace.springEase(Number(n), 1 - PHI ** -Number(k)),
        );
        continue;
      }
      expect(bezier.slice(1, -1).split(", ").map(Number), name).toEqual(curve);
    }
  });
});

describe("token names", () => {
  const UI = read("src/design/tokens/recipe.ts");
  const DOCS = ["03-colour", "04-type", "05-shape", "08-components", "09-glass"]
    .map((doc) => read(`docs/design/${doc}.md`))
    .join("\n");
  const FAMILIES = [
    "spacing",
    "radius",
    "container",
    "aspect",
    "blur",
    "tracking",
    "leading",
  ];
  const names = FAMILIES.flatMap((family) =>
    [...TOKENS.matchAll(new RegExp(`--${family}-([a-z0-9-]+):`, "g"))]
      .map(([, name]) => name)
      .filter((name) => !name.includes("--"))
      .map((name) => [family, name] as const),
  );
  const merged = (family: string) =>
    UI.match(new RegExp(`\\b${family}: \\[([^\\]]*)\\]`))?.[1] ?? "";

  test.each(names)("%s-%s is in the cn merge theme", (family, name) => {
    expect(merged(family)).toContain(`"${name}"`);
  });

  test.each(names)("%s-%s has a doc row", (family, name) => {
    const ranged = name.replace(/-[a-z0-9]+$/, "");
    const inRange = new RegExp(
      `\`${ranged}-[a-z0-9]+\` … \`${ranged}-[a-z0-9]+\``,
    );
    const named = new RegExp(`\`([a-z-]+-)?${name}\``);
    expect(named.test(DOCS) || inRange.test(DOCS)).toBe(true);
  });
});

describe("motion tokens", () => {
  const seconds = (value: string | undefined) =>
    Number(value?.replace(/s$/, ""));
  const beats = [...TOKENS.matchAll(/--beat-(-?\d+):/g)].map(([, n]) =>
    Number(n),
  );
  const curves = [...TOKENS.matchAll(/--curve-([a-z]+):/g)].map(
    ([, name]) => name,
  );

  test.each(beats)("--beat-%i is the same beat in pace.ts", (n) => {
    expect(seconds(token(TOKENS, `--beat-${n}`))).toBe(pace.beat(n));
  });
  test.each(curves)("--curve-%s is pace's curve", (name) => {
    const curve = pace[name.toUpperCase() as keyof typeof pace];
    expect(token(TOKENS, `--curve-${name}`)).toBe(
      `cubic-bezier(${(curve as readonly number[]).join(", ")})`,
    );
  });
  test("--stagger-item and --glide", () => {
    expect(seconds(token(TOKENS, "--stagger-item"))).toBe(pace.STAGGER.item);
    expect(seconds(token(TOKENS, "--glide"))).toBe(pace.GLIDE);
  });
});

const VIEWPORT = { height: 600, width: 800 };
const CONTENT = { height: 20, width: 100 };

const place = (overrides: Partial<Parameters<typeof placeTooltip>[0]> = {}) =>
  placeTooltip({
    align: "center",
    collisionPadding: 0,
    content: CONTENT,
    side: "top",
    sideOffset: 0,
    trigger: { height: 40, left: 350, top: 300, width: 100 },
    viewport: VIEWPORT,
    ...overrides,
  });

describe("tooltip placement", () => {
  test("centres the content on the preferred side, offset from the trigger", () => {
    const placement = place({ sideOffset: 6 });
    assert.equal(placement.side, "top");
    assert.equal(placement.x, 350);
    assert.equal(placement.y, 300 - 6 - 20);
    assert.deepEqual([placement.originX, placement.originY], [50, 20]);
  });

  test("flips to the opposite side when the preferred one has no room", () => {
    const placement = place({
      collisionPadding: 8,
      trigger: { height: 40, left: 350, top: 10, width: 100 },
    });
    assert.equal(placement.side, "bottom");
    assert.equal(placement.y, 50);
    assert.equal(placement.originY, 0);
  });

  test("stays on the preferred side when the opposite has even less room", () => {
    const placement = place({
      content: { height: 400, width: 100 },
      trigger: { height: 40, left: 350, top: 320, width: 100 },
    });
    assert.equal(placement.side, "top");
  });

  test("shifts along the cross axis to respect the collision padding", () => {
    const placement = place({
      collisionPadding: 8,
      content: { height: 20, width: 200 },
      trigger: { height: 40, left: 0, top: 300, width: 40 },
    });
    assert.equal(placement.x, 8);
    assert.equal(placement.originX, 12);
  });

  test("never detaches from the trigger while shifting", () => {
    const placement = place({
      content: { height: 20, width: 100 },
      trigger: { height: 40, left: -300, top: 300, width: 40 },
    });
    assert.equal(placement.x, -260);
  });

  test("aligns to the start or end of the trigger", () => {
    assert.equal(place({ align: "start" }).x, 350);
    assert.equal(
      place({ align: "end", content: { height: 20, width: 60 } }).x,
      390,
    );
  });

  test("places horizontally on the left and right sides", () => {
    const left = place({ side: "left", sideOffset: 4 });
    assert.deepEqual([left.side, left.x, left.y], ["left", 246, 310]);
    assert.deepEqual([left.originX, left.originY], [100, 10]);
    const right = place({ side: "right" });
    assert.deepEqual([right.x, right.originX], [450, 0]);
  });

  test("snaps coordinates to device pixels", () => {
    const placement = place({
      pixelRatio: 2,
      trigger: { height: 40, left: 350.3, top: 300.3, width: 100 },
    });
    assert.equal(placement.x, 350.5);
    assert.equal(placement.y, 280.5);
  });

  test("reports the room left in the viewport", () => {
    const placement = place({ collisionPadding: 10 });
    assert.equal(placement.availableHeight, 290);
    assert.equal(placement.availableWidth, 780);
  });
});

describe("glass feel springs", () => {
  test("every spring is a tone(q, n) lattice point", () => {
    expect(FEEL).toEqual({
      press: tone(8, 9),
      hover: tone(8),
      slide: tone(7, 7),
      drag: tone(15),
      glassOn: tone(11, 8),
      glassOff: tone(7, 13),
      jelly: tone(7, 4),
      open: tone(7, 9),
      close: tone(9, 13),
    });
  });

  test("the hover swell settles without a wobble", () => {
    const { stiffness, damping } = FEEL.hover;
    expect(damping).toBeGreaterThanOrEqual(2 * Math.sqrt(stiffness) - 1e-9);
  });
});

describe("hover swell", () => {
  test("every control grows 1px a side, whatever its size", () => {
    const { sx, sy } = hoverScale(100, 40);
    expect(sx).toBeCloseTo(1 + 2 / 100);
    expect(sy).toBeCloseTo(1 + 2 / 40);
    expect(hoverScale(600, 40).sx).toBeCloseTo(1 + 2 / 600);
  });

  test("a press grows 2px a side", () => {
    expect(pressScale(36, 36).sx).toBeCloseTo(1 + 4 / 36);
    expect(pressScale(400, 48).sy).toBeCloseTo(1 + 4 / 48);
  });
});

describe("content hand-off", () => {
  test("the leaving content goes from sharp to blurred and gone", () => {
    expect(handoffOut(0)).toEqual({ opacity: 1, blur: 0 });
    expect(handoffOut(0.3)).toEqual({ opacity: 0, blur: 3 });
  });

  test("the arriving content comes in blurred and sharpens", () => {
    expect(handoffIn(0.4)).toEqual({ opacity: 0, blur: 6 });
    expect(handoffIn(0.9)).toEqual({ opacity: 1, blur: 0 });
  });

  test("later rows arrive later", () => {
    expect(handoffIn(0.9, 2).opacity).toBeLessThan(1);
  });

  test("the stagger stops growing after eight rows", () => {
    expect(handoffIn(1, 50)).toEqual(handoffIn(1, 8));
    expect(handoffIn(0.95, 50)).toEqual(handoffIn(0.95, 8));
  });
});

describe("rows of a long list", () => {
  test("rows in the window stagger from the first one shown", () => {
    expect(handoffRow(0.9, 12, 10)).toEqual(handoffIn(0.9, 2));
  });

  test("rows out of the window never blur and wait hidden until the list lands", () => {
    expect(handoffRow(0.95, 40, 10)).toEqual({ opacity: 0, blur: 0 });
    expect(handoffRow(0.95, 3, 10)).toEqual({ opacity: 0, blur: 0 });
    expect(handoffRow(1, 40, 10)).toEqual({ opacity: 1, blur: 0 });
  });
});

describe("motion tint", () => {
  test("still glass is clear, fast glass thickens to the most", () => {
    expect(motionTint(0, 1000)).toBe(0);
    expect(motionTint(1e6, 1000)).toBe(0.3);
  });

  test("the tint is a mix toward the plate, none when clear", () => {
    expect(tintFor(0)).toBe("");
    expect(tintFor(0.3)).toContain("30%");
  });
});

const TYPE_DOC = read("docs/design/04-type.md");

const declared = (prefix: string) =>
  Object.fromEntries(
    [...TOKENS.matchAll(new RegExp(`(${prefix}[\\w-]*):\\s*([^;]+);`, "g"))]
      .filter(([, , value]) => value.trim() !== "initial")
      .map(([, name, value]) => [name, value.trim()]),
  );

describe("the seeds", () => {
  test("Binet's formula gives the Fibonacci numbers", () => {
    const series = [1, 1];
    while (series.length < 20) series.push(series.at(-1)! + series.at(-2)!);
    expect(series.map((_, i) => fib(i + 1))).toEqual(series);
  });

  test("φ is the limit of F(n + 1) / F(n)", () => {
    expect(fib(31) / fib(30)).toBeCloseTo(PHI, 10);
  });

  test("twelve semitones are an octave", () => {
    expect(semitone(12)).toBeCloseTo(32, 12);
    expect(semitone(-12)).toBeCloseTo(8, 12);
  });

  test("snap rounds or lifts to the grid without float noise", () => {
    expect(snap(10 * (6 / 5), 4, "ceil")).toBe(12);
    expect(snap(13.2, 4, "ceil")).toBe(16);
    expect(snap(21, 4)).toBe(20);
  });
});

describe("type", () => {
  test("styles/tokens declares exactly typeTokens()", () => {
    expect(declared("--type-")).toEqual(typeTokens());
  });

  test("sizes rise with the pitch, and no two steps of one measure share a size", () => {
    const steps = Object.keys(TYPE_STEPS) as TypeStep[];
    const seen = new Set<string>();
    for (const step of steps) {
      const key = `${TYPE_STEPS[step].measure}:${typeMetrics(step).size}`;
      expect(seen.has(key), step).toBe(false);
      seen.add(key);
    }
    const sizes = steps.map((step) => typeMetrics(step).size);
    expect([...sizes].sort((a, b) => a - b)).toEqual(sizes);
  });

  test("every step's leading holds its glyphs", () => {
    for (const step of Object.keys(TYPE_STEPS) as TypeStep[]) {
      const { size, line } = typeMetrics(step);
      if (TYPE_STEPS[step].measure === "display") expect(line).toBe(1);
      else expect(line, step).toBeGreaterThanOrEqual(size);
    }
  });

  test("tracking falls with size: open below the body, closed above", () => {
    expect(tracking(14)).toBe(0);
    for (let px = 10; px < 40; px++)
      expect(tracking(px + 1)).toBeLessThan(tracking(px));
  });

  const sign = (n: number, unit = "") =>
    n === 0 ? "0" : `${n > 0 ? "+" : "−"}${Math.abs(n)}${unit}`;
  const INTERVALS = {
    compact: "minor third 6:5, up",
    text: "fifth 3:2",
    heading: "fourth 4:3",
    reading: "golden φ",
    display: "unison",
  } as const;
  const cells = (step: TypeStep) => {
    const { size, line, tracking: em } = typeMetrics(step);
    return {
      pitch: sign(TYPE_STEPS[step].semitones),
      measure: `${size} / ${line}`,
      interval: INTERVALS[TYPE_STEPS[step].measure],
      tracking: em === null ? "—" : sign(em, "em"),
    };
  };

  const table = TYPE_DOC.split("\n")
    .filter((line) => line.startsWith("| `type-"))
    .map((line) =>
      line
        .split("|")
        .slice(1, -1)
        .map((cell) => cell.trim()),
    );

  test("the 04 scale table has a row per utility", () => {
    const utilities = Object.keys(TYPE_STEPS).filter((s) => s !== "prose-wide");
    expect(table.map(([name]) => name.slice("`type-".length, -1))).toEqual(
      utilities,
    );
  });

  test.each(table.map((row) => [row[0], row] as const))(
    "%s in the 04 table is the computed step",
    (_, [name, pitch, measure, interval, em]) => {
      const step = name.slice("`type-".length, -1) as TypeStep;
      const want = cells(step);
      if (step === "prose") {
        const wide = cells("prose-wide");
        expect([pitch, measure, interval, em]).toEqual([
          `${want.pitch}, ${wide.pitch} from 40rem`,
          `${want.measure}, ${wide.measure} from 40rem`,
          want.interval,
          `${want.tracking.replace("em", "")} / ${wide.tracking}`,
        ]);
      } else
        expect([pitch, measure, interval, em]).toEqual([
          want.pitch,
          want.measure,
          want.interval,
          want.tracking,
        ]);
    },
  );
});

describe("Fibonacci", () => {
  test("spacing-fib-k is F(k + 4) px", () => {
    const spacing = declared("--spacing-fib-");
    expect(Object.keys(spacing)).toHaveLength(7);
    for (const [name, rem] of Object.entries(spacing)) {
      const k = Number(name.slice("--spacing-fib-".length));
      expect(parseFloat(rem) * 16, name).toBe(fib(k + 4));
    }
  });

  test("the stagger ladder is F(8) … F(11) ms", () => {
    expect(Object.values(pace.STAGGER).map((s) => s * 1000)).toEqual([
      fib(8),
      fib(9),
      fib(10),
      fib(11),
    ]);
  });

  test("a beat is a power of φ", () => {
    for (let n = -6; n <= 1; n++) expect(pace.beat(n)).toBeCloseTo(PHI ** n, 3);
  });
});

const spacing = (classes: string, prefix: string) =>
  [...classes.matchAll(new RegExp(`(?:^|[\\s:])${prefix}-(\\d+)\\b`, "g"))].map(
    (m) => Number(m[1]) * 4,
  );

const pitches = (ns: readonly number[]) => ns.map((n) => snap(semitone(n), 4));

describe("the page frame", () => {
  test("gutters are the root, a fifth and the octave", () => {
    expect(spacing(CONTAINER_CLASS, "px")).toEqual(pitches(PAGE_PITCH.gutter));
  });

  test("the rhythm between blocks is 40, 48 and 64", () => {
    expect(spacing(pageBodyClass(false), "gap")).toEqual(
      pitches(PAGE_PITCH.rhythm),
    );
    expect(spacing(COLUMNS_CLASS, "gap-y")).toEqual(pitches(PAGE_PITCH.rhythm));
  });

  test("the body overlaps the hero on four pitches", () => {
    expect(spacing(pageBodyClass(true), "-mt")).toEqual(
      pitches(PAGE_PITCH.overlap),
    );
  });

  test("the page clears the dock by +36", () => {
    expect(spacing(PAGE_CLASS, "pb")).toEqual(pitches(PAGE_PITCH.clear));
  });

  test("every pitch is within a pixel of its class", () => {
    for (const ns of Object.values(PAGE_PITCH))
      for (const n of ns)
        expect(Math.abs(semitone(n) - Math.round(semitone(n)))).toBeLessThan(1);
  });
});

describe("aspects are just intervals", () => {
  test("a poster is a fifth (2:3) and a banner an octave (2:1)", () => {
    const ratio = (name: string) => {
      const [w, h] = TOKENS.match(
        new RegExp(`--aspect-${name}: (\\d+) / (\\d+);`),
      )!
        .slice(1)
        .map(Number);
      return w / h;
    };
    expect(1 / ratio("poster")).toBe(INTERVAL.fifth);
    expect(ratio("banner")).toBe(INTERVAL.octave);
  });
});

describe("dealing", () => {
  test("deal.css is dealCss()", () => {
    const flat = (css: string) => css.replace(/\s+/g, " ").trim();
    const css = read("src/design/styles/deal.css");
    expect(flat(css)).toBe(flat(dealCss()));
  });

  test.each([
    [343, 8, 3, 109, 1, 343],
    [592, 12, 3, 189.3, 2, 290],
    [720, 16, 4, 168, 2, 352],
    [640, 12, 4, 151, 2, 314],
    [672, 16, 4, 156, 2, 328],
  ])(
    "a %ipx row: gap %i, %i posters of %f, %i stills of %f",
    (width, gap, posters, poster, stills, still) => {
      expect(dealGap(width)).toBe(gap);
      expect(dealCount("poster", width)).toBe(posters);
      expect(dealCard("poster", width)).toBeCloseTo(poster, 1);
      expect(dealCount("still", width)).toBe(stills);
      expect(dealCard("still", width)).toBeCloseTo(still, 1);
    },
  );

  test("no card falls under its kind's minimum once the row holds its least", () => {
    for (let width = 3 * 144 + 16; width <= 1152; width++) {
      expect(dealCard("poster", width)).toBeGreaterThanOrEqual(144);
      expect(dealCard("still", width)).toBeGreaterThanOrEqual(233);
    }
  });

  test("the minimums are a golden step apart", () => {
    expect(DEAL.still.min / DEAL.poster.min).toBeCloseTo(PHI, 2);
  });
});

describe("golden grids", () => {
  const LAYOUT = readFileSync(
    join(process.cwd(), "src/design/tokens/pages.ts"),
    "utf8",
  );

  test("two-column grids split 1 : φ, so the minor column is (W − gap) / φ²", () => {
    const ratios = [...LAYOUT.matchAll(/minmax\(0,([\d.]+)fr\)/g)].map((m) =>
      Number(m[1]),
    );
    expect(ratios.filter((r) => r !== 1)).toEqual([
      fixed(PHI, 3),
      fixed(PHI, 3),
    ]);
    expect(1 / (1 + PHI)).toBeCloseTo(PHI ** -2, 12);
  });

  test("the marquee is W / φ³", () => {
    expect(MARQUEE_SIZE).toContain(`/${fixed(PHI ** 3, 3)}),192px)`);
    expect(semitone(31)).toBeCloseTo(96, 0);
    expect(semitone(43)).toBeCloseTo(192, 0);
  });
});

const stages = vi.hoisted(
  () =>
    new Map<
      string,
      { tempo: number; reach: number; parts: string[]; sections: string[] }
    >(),
);

vi.mock("@/motion/choreography/choreo", async (original) => {
  const real = await original<typeof import("@/motion/choreography/choreo")>();
  let last: {
    tempo: number;
    reach: number;
    parts: string[];
    sections: string[];
  };
  return {
    ...real,
    paced: (...args: Parameters<typeof real.paced>) => {
      const [choreo, { tempo = 1, reach = 1 }] = args;
      last = {
        tempo,
        reach,
        parts: Object.keys(choreo.parts ?? {}).sort(),
        sections: Object.keys(choreo.sections ?? {}).sort(),
      };
      return real.paced(...args);
    },
    compile: (...args: Parameters<typeof real.compile>) => {
      stages.set(args[0], last);
      return real.compile(...args);
    },
  };
});

const root = process.cwd();

function walk(dir: string, out: string[] = []): string[] {
  for (const entry of readdirSync(join(root, dir)).sort()) {
    const path = `${dir}/${entry}`;
    if (statSync(join(root, path)).isDirectory()) walk(path, out);
    else out.push(path);
  }
  return out;
}

function variables(css: string) {
  const out: Record<string, Record<string, string>> = {};
  for (const [, selector, body] of css.matchAll(/([^{};]+)\{([^{}]*)\}/g)) {
    const props = [...body.matchAll(/(--[\w-]+(?:\*)?):\s*([^;]+);/g)]
      .filter(([, , value]) => value.trim() !== "initial")
      .map(([, name, value]) => [name, value.replace(/\s+/g, " ").trim()]);
    if (!props.length) continue;
    const key = selector.replace(/\s+/g, " ").trim();
    out[key] = { ...out[key], ...Object.fromEntries(props) };
  }
  return out;
}

const exportsOf = (source: string) =>
  [
    ...source.matchAll(
      /^export (?:const|function|class|interface|type) ([A-Za-z]\w*)/gm,
    ),
  ]
    .map(([, name]) => name)
    .sort();

function surfaces(files: [string, string][]) {
  const out: Record<string, { file?: string; lazy?: string }> = {};
  for (const [path, text] of files)
    for (const [, name, kind] of text.matchAll(
      /^export const (\w+)\s*=\s*(defineSurface|lazySurface)\b/gm,
    ))
      out[name] = {
        ...out[name],
        [kind === "lazySurface" ? "lazy" : "file"]: path,
      };
  return Object.fromEntries(
    Object.entries(out)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([name, { file, lazy }]) => [name, { file, lazy }]),
  );
}

const STAGE_FILES = [
  "src/design/dock/surface.tsx",
  "src/discover/home/theme.tsx",
  "src/screen/detail/theme.tsx",
  "src/screen/person/theme.tsx",
  "src/social/account/theme.tsx",
  "src/discover/search/theme.tsx",
  "src/app/(legal)/_content/theme.tsx",
  "src/discover/top-100/shell.tsx",
];

test("docs/design/manifest.json is the code's design system", async () => {
  const { RADIUS } = await import("@/design/tokens/shape");
  const { Z_INDEX } = await import("@/design/tokens/shape");
  const pace = await import("@/motion/choreography/pace");
  const modules = await import("@/design/tokens/motion");

  const scopes: Record<string, unknown> = {};
  for (const file of STAGE_FILES) {
    const before = new Set(stages.keys());
    await import(/* @vite-ignore */ join(root, file));
    for (const [scope, stage] of stages)
      if (!before.has(scope)) scopes[scope] = { file, ...stage };
  }

  const sources = walk("src").filter((path) => /\.(ts|tsx)$/.test(path));
  const source = (path: string) => read(path);

  const manifest = {
    about: "Generated by tests/design.test.ts (npm run manifest). Do not edit.",
    tokens: variables(TOKENS),
    theme: variables(THEMES),
    radius: RADIUS,
    zIndex: Z_INDEX,
    motion: {
      vocabulary: "src/motion/choreography/pace.ts",
      tempo: pace.TEMPO,
      hero: pace.HERO,
      opening: pace.OPENING,
      stagger: pace.STAGGER,
      moduleStagger: modules.STAGGER,
      curves: Object.fromEntries(
        Object.entries(pace).filter(
          ([name, value]) =>
            /^[A-Z]+$/.test(name) && Array.isArray(value) && value.length === 4,
        ),
      ),
      stages: Object.fromEntries(
        Object.entries(scopes).sort(([a], [b]) => a.localeCompare(b)),
      ),
    },
    components: Object.fromEntries(
      sources
        .filter((path) => /^src\/design\/(?!index\.)[\w-]+\.tsx?$/.test(path))
        .map((path) => [
          `@/${relative("src", path).replace(/\.(ts|tsx)$/, "")}`,
          exportsOf(source(path)),
        ])
        .filter(([, names]) => names.length),
    ),
    surfaces: surfaces(sources.map((path) => [path, source(path)])),
    animationLoops: sources.filter((path) =>
      source(path).includes("requestAnimationFrame"),
    ),
  };

  await expect(`${JSON.stringify(manifest, null, 2)}\n`).toMatchFileSnapshot(
    "../docs/design/manifest.json",
  );
});

const h = createElement as (
  type: unknown,
  props?: Record<string, unknown> | null,
  ...children: ReactNode[]
) => ReactNode;

const PARITY_CASES: Record<string, ReactNode> = {
  "modal close": h(
    ThemeButton,
    {
      "aria-label": "Close modal",
      className: "modal-close rounded-full",
      onClick: () => {},
      type: "button",
    },
    h(ThemeIcon, { icon: "close", size: 16 }),
  ),
  "header button": h(
    ThemeButton,
    {
      "aria-label": "Share",
      className: "dock-header rounded-card",
      "data-text": false,
      disabled: true,
      onClick: () => {},
      style: { height: 36 },
      type: "button",
    },
    h(ThemeIcon, { icon: "solar:share-bold", size: 18 }),
  ),
  "control button": h(
    ThemeButton,
    {
      "aria-label": "Back",
      className: "dock-control rounded-l-full",
      title: "Back",
      type: "button",
    },
    h(ThemeIcon, { className: "rtl:rotate-180", icon: "back", size: 18 }),
  ),
  "icon unsized": h(ThemeIcon, { icon: "solar:play-bold" }),
  "icon styled": h(ThemeIcon, {
    color: "red",
    icon: "x:y",
    size: 12,
    style: { opacity: 0.5 },
  }),
  spinner: h(ThemeSpinner),
  "spinner sized": h(ThemeSpinner, { className: "text-ink", size: 30 }),
  "command tip": h(
    FloatTipProvider,
    { delayDuration: 300, skipDelayDuration: 150 },
    h(
      ThemeTooltip,
      { className: "dock-tip", sideOffset: 6, text: "Search" },
      h("button", { "aria-label": "Search", type: "button" }, "s"),
    ),
  ),
  "tip empty": h(
    ThemeTooltip,
    { text: undefined },
    h("button", { type: "button" }, "s"),
  ),
};

test("modules draw through Guffin exactly as the framework's 3.x parts did", async () => {
  const drawn = Object.fromEntries(
    Object.entries(PARITY_CASES).map(([name, node]) => [
      name,
      renderToStaticMarkup(h(DesignProvider, null, node)),
    ]),
  );
  await expect(JSON.stringify(drawn, null, 2) + "\n").toMatchFileSnapshot(
    "__snapshots__/render/framework-parts.json",
  );
});

const html = (node: ReactNode) => renderToStaticMarkup(node);

function Item({ id }: { id: string }) {
  const { node, props } = useHighlight(id);
  return h("button", { ...props, type: "button" }, node, id);
}

const RENDER_CASES: Record<string, ReactNode> = {
  "button bare": h(Button, null, "Save"),
  "button bare placed": h(Button, { className: "w-full" }, "Save"),
  ...Object.fromEntries(
    [
      "neutral",
      "outline",
      "chosen",
      "primary",
      "danger",
      "armed",
      "glass",
      "ghost",
    ].map((intent) => [
      `button ${intent}`,
      h(Button, { intent: intent as "neutral" }, "Save"),
    ]),
  ),
  ...Object.fromEntries(
    (["xs", "sm", "chrome", "md", "lg"] as const).map((size) => [
      `button icon ${size}`,
      h(
        Button,
        {
          "aria-label": "Close",
          icon: true,
          intent: "ghost",
          shape: "pill",
          size,
        },
        "x",
      ),
    ]),
  ),
  "button width full": h(Button, { intent: "primary", width: "full" }, "Go"),
  "button width fill thumb": h(
    Button,
    { intent: "neutral", shape: "thumb", width: "fill" },
    "Go",
  ),
  "button loading": h(Button, { intent: "primary", loading: true }, "Saving"),
  "button disabled": h(Button, { disabled: true, intent: "neutral" }, "No"),
  "button submit": h(Button, { intent: "primary", type: "submit" }, "Send"),
  "button link": h(Button, { href: "/movie/1", intent: "neutral" }, "Open"),
  "button link bare": h(Button, { href: "/" }, "Home"),
  "button link loading": h(
    Button,
    { href: "/", intent: "primary", loading: true },
    "Home",
  ),
  "button data": h(
    Button,
    { "data-part": "x", intent: "neutral", onClick: () => {} },
    "Go",
  ),
  loader: h(Loader),
  "loader over": h(
    Loader,
    { className: "ml-2", color: "red", size: 10 },
    "Busy",
  ),
  spinner: h(Spinner),
  "spinner sized": h(Spinner, { className: "text-ink", size: 18 }),
  "spinner icon": h(Spinner, { icon: "solar:check-bold" }),
  input: h(Input, { placeholder: "Name" }),
  "input sm pill": h(Input, { shape: "pill", size: "sm", type: "email" }),
  "input bare": h(Input, { appearance: "bare", className: "flex-1" }),
  "input disabled": h(Input, { disabled: true, value: "x", readOnly: true }),
  textarea: h(Textarea, { rows: 3 }),
  "textarea sized": h(Textarea, {
    className: "h-40",
    maxHeight: 200,
    minHeight: 80,
    size: "md",
  }),
  image: h(Image, { alt: "Poster", src: "/a.jpg" }),
  "image none": h(Image, { src: null }),
  "image fallback": h(Image, { fallback: h("span", null, "?"), src: "" }),
  "image intrinsic": h(Image, {
    fit: "contain",
    height: 40,
    layout: "intrinsic",
    src: "/b.png",
    width: 30,
  }),
  "image priority": h(Image, {
    className: "rounded-card",
    priority: true,
    src: "/c.jpg",
    wrapperClassName: "aspect-poster",
  }),
  "image sized": h(Image, { height: 10, src: "/d.jpg", width: 10 }),
  "image fill": h(Image, { fill: false, src: "/e.jpg" }),
  "image cors": h(Image, { crossOrigin: "anonymous", src: "/f.jpg" }),
  avatar: h(Avatar, { name: "Ada Lovelace", src: "/u.jpg" }),
  "avatar initials": h(Avatar, { name: "Ada Lovelace" }),
  "avatar one name": h(Avatar, { name: "cher" }),
  "avatar empty": h(Avatar, {}),
  "avatar sized": h(Avatar, {
    className: "size-10",
    classNames: { image: "a", initials: "b", root: "c" },
    size: 40,
  }),
  "avatar px string": h(Avatar, { fallback: "!", size: "2rem" }),
  icon: h(Icon, { icon: "solar:check-bold" }),
  "icon sized": h(Icon, {
    className: "text-ink",
    icon: "solar:star-bold",
    size: 14,
  }),
  carousel: h(
    Carousel,
    { label: "Cast", part: "cast" },
    h("div", { key: "a" }, "A"),
    h("div", { key: "b" }, "B"),
  ),
  "carousel dealt": h(
    Carousel,
    {
      arrowClassName: "top-1/3",
      className: "px-4",
      deal: "poster",
      itemClassName: "w-32",
      part: "film",
    },
    h("div", { key: "a" }, "A"),
  ),
  highlight: h(
    HighlightGroup,
    { className: "flex" },
    h(Item, { id: "one" }),
    h(Item, { id: "two" }),
  ),
};

test("primitive markup", async () => {
  const out = Object.fromEntries(
    Object.entries(RENDER_CASES).map(([name, node]) => [name, html(node)]),
  );
  await expect(`${JSON.stringify(out, null, 2)}\n`).toMatchFileSnapshot(
    "./__snapshots__/render/primitives.json",
  );
});

const px = (name: string) => {
  const value = TOKENS.match(new RegExp(`${name}:\\s*([\\d.]+)(px|rem);`));
  if (!value) return NaN;
  return Number(value[1]) * (value[2] === "rem" ? 16 : 1);
};

const pitchIn = (first: string, column: number) => {
  const row = SHAPE.split("\n").find((line) => line.startsWith(`| ${first}`));
  const cell = row!.split("|")[column + 1].trim();
  return Number(cell.replace("−", "-").replace("+", ""));
};

describe("radius", () => {
  test.each(Object.keys(RADIUS_PITCH) as (keyof typeof RADIUS)[])(
    "--radius-%s is its pitch, rounded to the pixel",
    (name) => {
      expect(RADIUS[name]).toBe(Math.round(semitone(RADIUS_PITCH[name])));
      expect(px(`--radius-${name}`)).toBe(RADIUS[name]);
      expect(pitchIn(`\`rounded-${name}\``, 2)).toBe(RADIUS_PITCH[name]);
    },
  );

  test("every pitch lands within a third of a pixel of its value", () => {
    for (const [name, n] of Object.entries(RADIUS_PITCH))
      expect(
        Math.abs(semitone(n) - RADIUS[name as keyof typeof RADIUS]),
        name,
      ).toBeLessThanOrEqual(0.5);
  });

  test("the inset is the card nested 6px in: pitch and curve agree", () => {
    expect(nested(RADIUS.card, 6)).toBe(RADIUS.inset);
  });

  test("corners climb with their pitch", () => {
    const sizes = Object.values(RADIUS);
    sizes.slice(1).forEach((size, i) => expect(size).toBeGreaterThan(sizes[i]));
  });
});

describe("control ladder", () => {
  test("is 24, 32, 36, 40, 48", () => {
    expect(CONTROL).toEqual({ xs: 24, sm: 32, chrome: 36, md: 40, lg: 48 });
  });

  test.each(Object.keys(CONTROL_PITCH) as (keyof typeof CONTROL)[])(
    "--spacing-control-%s is its pitch",
    (size) => {
      expect(px(`--spacing-control-${size}`)).toBe(CONTROL[size]);
      expect(pitchIn(`\`${size}\``, 3)).toBe(CONTROL_PITCH[size]);
    },
  );
});

describe("spacing", () => {
  test.each(Object.entries(FIB_SPACING))(
    "--spacing-fib-%s is F(k + 4)",
    (k, n) => {
      expect(px(`--spacing-fib-${k}`)).toBe(n);
    },
  );

  test("hair and swell are F(4) and F(5)", () => {
    expect([HAIR, SWELL]).toEqual([3, 5]);
    expect(px("--spacing-hair")).toBe(HAIR);
    expect(px("--spacing-swell")).toBe(SWELL);
  });
});

type Space = Record<string, readonly unknown[]>;
type Call = (props?: Record<string, unknown>) => string;

const PLACED = "m-2 w-auto rounded-full p-0 text-ink";

function sweep(call: Call, space: Space): Record<string, string> {
  const names = Object.keys(space);
  const out: Record<string, string> = { "{}": call() };
  const put = (props: Record<string, unknown>) => {
    out[JSON.stringify(props)] = call(props);
  };
  for (const name of names)
    for (const value of space[name]) put({ [name]: value });
  names.forEach((a, i) => {
    for (const b of names.slice(i + 1))
      for (const va of space[a])
        for (const vb of space[b]) put({ [a]: va, [b]: vb });
  });
  out.placed = call({ className: PLACED });
  return out;
}

const spaceOf = (variants: Record<string, Record<string, unknown>>): Space =>
  Object.fromEntries(
    Object.entries(variants).map(([name, values]) => [
      name,
      Object.keys(values).map((v) =>
        v === "true" ? true : v === "false" ? false : v,
      ),
    ]),
  );

const LIVE_PARTS = {
  avatar: AVATAR,
  button: BUTTON,
  carousel: CAROUSEL,
  highlight: HIGHLIGHT,
  image: IMAGE,
  input: INPUT,
  loader: LOADER,
  select: SELECT,
  skeleton: SKELETON_PARTS,
  tooltip: TOOLTIP_PARTS,
} as const;

type Part = Call & {
  def: { variants?: Record<string, Record<string, unknown>> };
};

function sweepParts(group: object) {
  const parts = group as Record<string, Part>;
  const out: Record<string, unknown> = {};
  for (const name of Object.keys(parts).sort())
    out[name] = sweep(parts[name], spaceOf(parts[name].def.variants ?? {}));
  return out;
}

const file = (name: string) => `./__snapshots__/classes/${name}.json`;
const json = (value: unknown) =>
  `${JSON.stringify(value, (_, v: unknown) => (typeof v === "function" ? "[fn]" : v), 2)}\n`;

function strings(module: Record<string, unknown>) {
  const out: Record<string, unknown> = {};
  for (const [name, value] of Object.entries(module).sort()) {
    if (typeof value === "string") out[name] = value;
    else if (value && typeof value === "object") {
      const entries = Object.entries(value).filter(
        ([, v]) => typeof v === "string",
      );
      if (entries.length) out[name] = Object.fromEntries(entries);
    }
  }
  return out;
}

describe("design classes", () => {
  test.each(Object.keys(LIVE_PARTS))("parts: %s", async (component) => {
    const group = LIVE_PARTS[component as keyof typeof LIVE_PARTS];
    await expect(json(sweepParts(group))).toMatchFileSnapshot(
      file(`part-${component}`),
    );
  });

  test("guffin recipes", async () => {
    const recipes: Record<string, [Call, Space]> = {
      groupRow: [surface.groupRowVariants as Call, { action: [false, true] }],
      link: [
        linkVariants as Call,
        { variant: ["inline", "reveal", "hairline", "label", "quiet"] },
      ],
      listMark: [listMarkVariants as Call, { chosen: [false, true] }],
      listRow: [listRowVariants as Call, { chosen: [false, true] }],
      mediaCard: [
        mediaCardVariants as Call,
        { aspect: ["free", "poster", "square", "video"] },
      ],
      mediaFrame: [
        mediaFrameVariants as Call,
        {
          aspect: ["free", "poster", "square", "video"],
          framed: [false, true],
        },
      ],
      row: [surface.rowVariants as Call, { intent: ["neutral", "chosen"] }],
      tile: [surface.tileVariants as Call, { interactive: [false, true] }],
    };
    const out = Object.fromEntries(
      Object.entries(recipes).map(([name, [call, space]]) => [
        name,
        sweep(call, space),
      ]),
    );
    await expect(json(out)).toMatchFileSnapshot(file("recipes"));
  });

  test("tones and surface classes", async () => {
    const out = {
      surface: strings(surface),
      tones: strings(tones),
    };
    await expect(json(out)).toMatchFileSnapshot(file("constants"));
  });

  test("module theme slots and styles", async () => {
    const out = Object.fromEntries(
      themes.map((theme) => [
        theme.id,
        { slots: theme.config.slots, styles: theme.config.styles ?? {} },
      ]),
    );
    await expect(json(out)).toMatchFileSnapshot(file("themes"));
  });

  test("the icons the framework's modules show", async () => {
    await expect(json(FRAMEWORK_ICONS)).toMatchFileSnapshot(
      file("framework-icons"),
    );
  });

  test("cn merges with Guffin's vocabulary", async () => {
    const cases = [
      ["rounded-card", "rounded-sheet"],
      ["type-meta", "type-body"],
      ["h-control-sm", "h-control-md"],
      ["gap-fib-2", "gap-fib-3"],
      ["max-w-prose", "max-w-article"],
      ["tracking-label", "tracking-slate"],
      ["aspect-poster", "aspect-banner"],
      ["text-ink", "type-meta"],
    ];
    const out = Object.fromEntries(
      cases.map(([a, b]) => [`${a} + ${b}`, cn(a, b)]),
    );
    await expect(json(out)).toMatchFileSnapshot(file("cn"));
  });
});

describe("continuous corners", () => {
  const radii = Object.values(RADIUS);
  const smoothings = [0.5, SMOOTHING, 0.6];

  test("reach is (1 + xi) * r and the arc sits on a circle of radius r", () => {
    const seg = cornerSegments(18);
    expect(seg.reach).toBeCloseTo((1 + SMOOTHING) * 18, 9);
    for (const pt of [seg.arc.from, seg.arc.to])
      expect(
        Math.hypot(pt.x - seg.arc.center.x, pt.y - seg.arc.center.y),
      ).toBeCloseTo(18, 9);
  });

  test.each(radii)("handles stay inside the lead-in for r=%i", (r) => {
    for (const xi of smoothings) {
      const { a, reach } = cornerSegments(r, xi);
      expect(a[1].x).toBeLessThanOrEqual(reach + 1e-9);
      expect(a[2].y).toBeCloseTo(0, 9);
      expect(a[1].y).toBeCloseTo(0, 9);
    }
  });

  test.each(radii)(
    "curvature is 0 at the edge and 1/r on the arc, r=%i",
    (r) => {
      for (const xi of smoothings) {
        expect(curvatureAt(r, 0, xi)).toBeCloseTo(0, 9);
        expect(curvatureAt(r, 1, xi)).toBeCloseTo(0, 9);
        expect(curvatureAt(r, 0.5, xi)).toBeCloseTo(1 / r, 9);
        // both cubic/arc joints, approached from the cubic side
        expect(curvatureAt(r, 1 / 3 - 1e-12, xi)).toBeCloseTo(1 / r, 6);
        expect(curvatureAt(r, 2 / 3 + 1e-12, xi)).toBeCloseTo(1 / r, 6);
      }
    },
  );

  test("position and tangent are continuous at the joints", () => {
    const { a, arc, b } = cornerSegments(24);
    const dir = (u: { x: number; y: number }, v: { x: number; y: number }) => {
      const l = Math.hypot(v.x - u.x, v.y - u.y);
      return { x: (v.x - u.x) / l, y: (v.y - u.y) / l };
    };
    expect(a[3]).toEqual(arc.from);
    expect(b[0]).toEqual(arc.to);
    const tIn = dir(a[2], a[3]);
    const tArc = {
      x: -(arc.from.y - arc.center.y),
      y: arc.from.x - arc.center.x,
    };
    const l = Math.hypot(tArc.x, tArc.y);
    // the arc's tangent at its start is parallel to the cubic's end tangent
    expect(Math.abs(tIn.x * (tArc.y / l) - tIn.y * (tArc.x / l))).toBeLessThan(
      1e-9,
    );
  });

  test.each(radii)("diagonal depth equals the circle's, r=%i", (r) => {
    const depth = r * (Math.SQRT2 - 1);
    const d = depth / Math.SQRT2;
    expect(
      Math.abs(cornerDistance(r, 400, 400, { x: d, y: d }).distance),
    ).toBeLessThan(2e-3);
  });

  test("distance is zero on the outline and negative inside", () => {
    for (const pt of cornerPolyline(18))
      expect(Math.abs(cornerDistance(18, 200, 200, pt).distance)).toBeLessThan(
        1e-9,
      );
    expect(
      cornerDistance(18, 200, 200, { x: 100, y: 100 }).distance,
    ).toBeCloseTo(-100, 9);
    expect(
      cornerDistance(18, 200, 200, { x: 100, y: -5 }).distance,
    ).toBeCloseTo(5, 9);
  });

  test("cornerPath closes a path through all four corners", () => {
    const d = cornerPath(200, 120, 18);
    expect(d.startsWith("M")).toBe(true);
    expect(d.endsWith("Z")).toBe(true);
    expect(d.match(/A/g)).toHaveLength(4);
  });

  test("corner.css is cornerCss()", () => {
    const flat = (css: string) => css.replace(/\s+/g, " ").trim();
    expect(
      flat(
        read("src/design/styles/tokens/corner.css").replace(
          /^\/\*.*?\*\/\s*/s,
          "",
        ),
      ),
    ).toBe(flat(cornerCss()));
  });

  test("every radius token has an outline, a ring and a rounded utility", () => {
    const css = cornerCss();
    for (const token of Object.keys(RADIUS)) {
      expect(css).toContain(
        `--corner-${token}: shape(evenodd from -4000px -4000px`,
      );
      expect(css).toContain(`--corner-${token}-ring-1: shape(evenodd from`);
      expect(css).toContain(`@utility rounded-${token} {`);
    }
    for (const [token, sides] of Object.entries(TOKEN_SIDES))
      for (const side of sides)
        expect(css).toContain(`@utility rounded-${side}-${token} {`);
    const used = new Set<string>();
    const walkSrc = (dir: string) => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walkSrc(path);
        else if (/\.(tsx?|css)$/.test(name))
          for (const m of readFileSync(path, "utf8").matchAll(
            /rounded-(tl|tr|bl|br|t|b|l|r)-([a-z]+)\b/g,
          ))
            if (m[2] in RADIUS) used.add(`${m[1]}-${m[2]}`);
      }
    };
    walkSrc(join(process.cwd(), "src"));
    for (const u of used) expect(css, u).toContain(`@utility rounded-${u} {`);
    expect(css).toContain(
      "@supports (clip-path: shape(from 0 0, line to 0 0))",
    );
  });

  test("rounded-full and rounded-none drop the corner clip", () => {
    const css = cornerCss();
    expect(css).toContain(
      "@utility rounded-full { --corner: none; clip-path: none; }",
    );
    expect(css).toContain(
      "@utility rounded-none { --corner: none; clip-path: none; }",
    );
  });

  test("unsmoothed corners stay square in side variants", () => {
    const top = shapeOf(RADIUS.shell, "t");
    expect(top).toContain("line to 100% 100%, line to 0 100%");
    expect(top.match(/arc to/g)).toHaveLength(2);
    expect(shapeOf(RADIUS.shell, "tl").match(/arc to/g)).toHaveLength(1);
    expect(shapeOf(RADIUS.shell, "all").match(/arc to/g)).toHaveLength(4);
  });

  test.each([
    [RADIUS.card, 5],
    [RADIUS.card, 6],
    [RADIUS.card, 4],
    [RADIUS.shell, 6],
  ])(
    "nested(%i, %i) stays within 0.5px of the true parallel curve",
    (outer, pad) => {
      expect(nestedGap(outer, pad)).toBeLessThan(0.5);
      expect(nestedGap(outer, pad)).toBeGreaterThan(0);
    },
  );

  test("a zero pad has no gap", () => {
    expect(nestedGap(RADIUS.card, 0)).toBeLessThan(1e-9);
  });

  test("rims, rings and bevels are drawn on the curve", () => {
    const css = cornerCss();
    // rim: full-size ::after clipped to the ring band, no mask-xor padding
    expect(css).toMatch(
      /:is\(\.liquid, \.rim, \.liquid-control\):is\([^)]*\.rounded-card[^)]*\)::after \{[^}]*clip-path: var\(--corner-ring-1\)/,
    );
    expect(css).toMatch(
      /\[data-reticle\][^{]*::after \{[^}]*clip-path: var\(--corner-ring-1-5\)/,
    );
    // ring-1 ring-inset: tailwind's box-shadow ring is zeroed, an ::after draws it
    expect(css).toMatch(
      /\[class~="ring-1"\]\[class~="ring-inset"\][^{]*\{[^}]*--tw-ring-shadow: 0 0 #0000/,
    );
    expect(css).toMatch(
      /\[class~="ring-inset"\][^{]*::after \{[^}]*background: var\(--tw-ring-color, currentcolor\)[^}]*clip-path: var\(--corner-ring-1\)/,
    );
    // rim and ring hosts never lose their own ::after
    expect(css).toContain(":not(.liquid, .rim, .liquid-control)");
  });

  test("control bevels and focus no longer use inset box-shadows", () => {
    const glass = read("src/design/styles/themes/glass.css");
    expect(glass).not.toMatch(/--glass-control-(lit-)?bevel:\s*inset/);
    expect(glass).not.toMatch(/--glass-control-focus:\s*inset/);
    const liquid = read("src/design/styles/liquid.css");
    expect(liquid).not.toMatch(/box-shadow:[^;]*glass-control-(lit-)?bevel/);
    expect(liquid).not.toMatch(/box-shadow:[^;]*glass-control-focus/);
  });

  test("the clip is open outside the box: only the corner wedges are cut", () => {
    const wedges = (css: string, name: string) => {
      const line =
        css.split("\n").find((l) => l.includes(`${name}: shape(`)) ?? "";
      return line.match(/move to/g)?.length ?? 0;
    };
    const css = cornerCss();
    expect(wedges(css, "--corner-shell")).toBe(4);
    expect(wedges(css, "--corner-shell-t")).toBe(2);
    expect(wedges(css, "--corner-mark-tl")).toBe(1);
    // shadows and overflowing children outside the box are not clipped
    expect(css).toContain("calc(100% + 4000px) calc(100% + 4000px)");
    expect(css).not.toContain("- -");
  });

  test("the smoothed curve never leaves the circular corner it clips", () => {
    for (const r of Object.values(RADIUS))
      for (const p of cornerPolyline(r)) {
        const qx = r - p.x;
        const qy = r - p.y;
        const out =
          qx > 0 && qy > 0 ? Math.hypot(qx, qy) - r : Math.max(-p.x, -p.y);
        expect(out).toBeLessThan(1e-9);
      }
  });

  test("the carousel rack clip draws smoothed corners from the shared curve", () => {
    const d = clipPathFor(400, 200, 20, 120, 18);
    expect(d.startsWith('path("M0 0H400V20')).toBe(true);
    expect(d).toContain(
      cornerSvg(18, (p) => ({ x: 400 - p.x, y: 20 + p.y }), false),
    );
    expect(d).toContain(
      cornerSvg(18, (p) => ({ x: p.x, y: 120 - p.y }), false),
    );
    expect(d.match(/A/g)).toHaveLength(4);
    expect(d.match(/C/g)).toHaveLength(8);
  });

  test("cornerPath is built from cornerSvg", () => {
    expect(cornerPath(200, 120, 18)).toContain(
      cornerSvg(18, (p) => ({ x: 200 - p.x, y: p.y }), false),
    );
  });

  test("the dock scroll surface no longer hand-clips with a circular inset()", async () => {
    const { SURFACE_SCROLL } = await import("@/design/dock/surface");
    expect(SURFACE_SCROLL).not.toContain("inset(");
    expect(SURFACE_SCROLL).toContain("rounded-card");
  });

  test.each([
    [60, 60, 18],
    [120, 44, 14],
    [90, 90, 28],
  ])("the glass lib's %ix%i probe (r=%i) matches cornerDistance", (w, h, r) => {
    const probe = smoothedProbe(w, h, r, SMOOTHING);
    const out = new Float64Array(3);
    for (let px = -w / 2 - 3; px <= w / 2 + 3; px += 1.7)
      for (let py = -h / 2 - 3; py <= h / 2 + 3; py += 1.3) {
        probe(px, py, out);
        const want = cornerDistance(r, w, h, { x: px + w / 2, y: py + h / 2 });
        expect(out[0]).toBeCloseTo(-want.distance, 9);
        expect(out[1]).toBeCloseTo(want.normal.x, 9);
        expect(out[2]).toBeCloseTo(want.normal.y, 9);
      }
  });

  test("the glass is told the corner smoothing", () => {
    expect(read("src/design/liquid-glass.theme.ts")).toContain(
      "smoothing: SMOOTHING",
    );
  });

  test("cornerStyle gives inline radii the same curve as the rounded-* classes", () => {
    const style = cornerStyle(26);
    expect(style.borderRadius).toBe(26);
    expect(style.clipPath).toBe(openShapeOf(26));
    expect(style["--corner-ring-1" as keyof typeof style]).toBe(
      shapeOf(26, "all", 1),
    );
  });

  test("the corner sweep finds no small boxes, inline radii or layered hosts", () => {
    expect(() =>
      execFileSync("node", ["scripts/corner-sweep.mjs", "--strict"], {
        cwd: process.cwd(),
        stdio: "pipe",
      }),
    ).not.toThrow();
  });

  test("the 05 table's reach column is (1 + xi) * r", () => {
    const table = rows(SHAPE, /^`rounded-\w+`$/).filter(([, px]) => px !== "—");
    expect(table).toHaveLength(Object.keys(RADIUS).length);
    for (const [name, px, , reach] of table)
      expect(reach, name).toBe(((1 + SMOOTHING) * Number(px)).toFixed(1));
  });

  test("the docs describe the curve, the glass and the mistakes", () => {
    expect(SHAPE).toContain(`ξ = ${SMOOTHING}`);
    expect(SHAPE).toContain("styles/tokens/corner.css");
    expect(read("docs/design/09-glass.md")).toContain("`smoothing`");
    expect(read("docs/design/11-mistakes-checklist.md")).toContain(
      "inset box-shadow ring",
    );
  });

  test("each wedge's arc turns the way its mirrored corner does", () => {
    // tl and br are mirrored zero or two times: their arc runs counter-clockwise
    const [tl, tr, br, bl] = openShapeOf(70).split("move to").slice(1);
    expect(tl).toContain(" ccw");
    expect(tr).toMatch(/ cw[,)]/);
    expect(br).toContain(" ccw");
    expect(bl).toMatch(/ cw[,)]/);
  });
});
