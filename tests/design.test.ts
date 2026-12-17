import { readdirSync, readFileSync, statSync } from "node:fs";
import { spawnSync } from "node:child_process";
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
import { Carousel, CAROUSEL } from "@/design/primitives/carousel";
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
import { FloatTipProvider } from "@/design/primitives/tooltip";
import { TOOLTIP_PARTS } from "@/design/primitives/tip";
import {
  CONTENT as CONTENT_TONES,
  GLASS_FILL,
  GLASS_TINT,
  GLASS_TONE,
  type ContentRank,
  contrast,
  glare,
  GRADE_L,
  hexRgb,
  INK,
  AMBER,
  warmed,
  maxChroma,
  oklab,
  oklch,
  contentOn,
  glassGround,
  pageGrounds,
  ratio,
  over,
  PAGE_CHROMA,
  PAGE_DOMAIN,
  PAGE_GAIN,
  ICON_PLATE,
  PAGE_NEUTRAL,
  PRESENCE,
  RIM,
  signal,
  type Signal,
  SIGNAL_HUES,
  SIGNAL_LC,
  VIVID,
  COLOURS,
} from "@/design/tokens/colour";
import { CONTROL_BOX, nested, RADIUS, Z_INDEX } from "@/design/tokens/shape";
import { SWELL_CLIP } from "@/design/tokens";
import { fib, fixed, PHI, snap } from "@/design/tokens/harmony";
import { MARQUEE_SIZE } from "@/design/tokens/layout";
import { DEAL, dealCard, dealCount, dealGap } from "@/design/tokens/deal";
import * as tones from "@/design/tokens/tones";
import { MOVIE_HERO } from "@/design/tokens/pages";
import { TYPE, type TypeStep } from "@/design/tokens/type";
import {
  FEEL,
  GLASS,
  MATERIALS,
  materialOf,
  SWELL_REACH,
  THUMB_SWELL,
} from "@/design/liquid-glass.theme";
import { DesignProvider, keyboardAfter } from "@/design/provider";
import { Specimen } from "@/design/specimen";
import { cn } from "@/design/tokens/recipe";
import * as surface from "@/design/dock/surface";
import { FRAMEWORK_ICONS, themes } from "@/design/framework.theme";
import { listMarkVariants, listRowVariants } from "@/social/lists/model";

const read = (path: string) => readFileSync(join(process.cwd(), path), "utf8");
const THEMES = [
  "page",
  "surfaces",
  "accent",
  "glass",
  "palette",
  "content",
  "contexts",
]
  .map((n) => read(`src/design/styles/themes/${n}.css`))
  .join("\n");
const COLOUR_DOC = read("docs/design/03-colour.md");
const COLOUR_TOKENS = read("src/design/styles/tokens/colour.css");

// Every rule of a stylesheet with the @media conditions it sits in. Media
// blocks are kept apart: a value under a visitor's setting is never the
// theme's value.
function rulesOf(css: string) {
  const text = css.replace(/\/\*[\s\S]*?\*\//g, "");
  const out: { media: string; selector: string; body: string }[] = [];
  const open: (string | null)[] = [];
  let start = 0;
  for (let at = 0; at < text.length; at++) {
    if (text[at] === "}") {
      open.pop();
      start = at + 1;
    } else if (text[at] === "{") {
      const prelude = text.slice(start, at).replace(/\s+/g, " ").trim();
      if (/^@(media|layer)\b/.test(prelude)) {
        open.push(prelude.startsWith("@media") ? prelude : null);
        start = at + 1;
        continue;
      }
      const end = text.indexOf("}", at);
      out.push({
        media: open.filter(Boolean).join(" and "),
        selector: prelude,
        body: text.slice(at + 1, end),
      });
      at = end;
      start = end + 1;
    }
  }
  return out;
}

// The custom properties valued in themes/ under a selector list, which must
// hold every selector of `scope`. Rules under a media condition are not the
// theme's values and are left out.
function valuesIn(scope: string): Record<string, string> {
  const wanted = scope.split(",").map((part) => part.trim());
  const found: Record<string, string> = {};
  for (const { media, selector, body } of rulesOf(THEMES)) {
    if (media) continue;
    const have = selector.split(",").map((part) => part.trim());
    if (!wanted.every((part) => have.includes(part))) continue;
    for (const [, name, value] of body.matchAll(/(--[\w-]+):\s*([^;]+);/g))
      found[name] = value.trim();
  }
  return found;
}
const RANKS = Object.keys(CONTENT_TONES) as ContentRank[];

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

test("every colour has one name, registered once and valued on every page scope", () => {
  const registered = [
    ...COLOUR_TOKENS.matchAll(/--color-([a-z-]+): var\(--color-\1\);/g),
  ].map((m) => m[1]);
  expect(registered).toHaveLength(28);
  for (const name of registered)
    expect(valuesIn(":root, [data-page-scope]"), name).toHaveProperty(
      `--color-${name}`,
    );
});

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

describe("page and content", () => {
  test("the app icon's tile is ICON_PLATE", () => {
    expect(read("src/app/icon.svg")).toContain(`fill="${ICON_PLATE}"`);
  });

  test("styles/themes' page is PAGE_NEUTRAL pushed by PAGE_GAIN", () => {
    expect(glare(0.5)).toBe(
      `rgb(${INK.map((c) => Math.round(c * 255)).join(" ")} / 0.5)`,
    );
    expect(THEMES).toContain(`var(--ambient-page, ${PAGE_NEUTRAL})`);
    expect(THEMES).toContain(`min(c * ${PAGE_GAIN}, ${PAGE_CHROMA})`);
  });

  test("--_light-ground turns the page's yellows to amber by AMBER", () => {
    expect(FLAT_THEMES).toContain(
      `calc(h - ${AMBER.shift} * pow(max(0, cos((h - ${AMBER.hue}) * 1deg)), ${AMBER.sharpness}))`,
    );
    expect(FLAT_THEMES).toContain("--_content-ground: var(--_light-ground);");
    expect(warmed(AMBER.hue)).toBe(AMBER.hue - AMBER.shift);
    expect(Math.abs(warmed(240) - 240)).toBeLessThan(0.01);
    expect(Math.abs(warmed(30) - 30)).toBeLessThan(0.01);
  });

  test("the glass in CSS is the glass the contrast was solved on", () => {
    expect(FLAT_THEMES).toMatch(
      new RegExp(
        `--glass-tint: color-mix\\(in oklab, oklch\\(from var\\(--color-surface\\) calc\\(l - 0\\.03\\) c h\\) ${GLASS_TINT * 100}%, transparent\\)`,
      ),
    );
    expect(FLAT_THEMES).toContain(
      `--glass-frost: blur(18px) saturate(1.9) brightness(${GLASS_TONE});`,
    );
    expect(FLAT_THEMES).toMatch(
      new RegExp(`--glass-tone: [^;]*brightness\\(${GLASS_TONE}\\)`),
    );
    expect(FLAT_THEMES).toContain(
      "--glass-tint-hover: color-mix(in oklab, var(--color-surface) 52%, oklch(from var(--_light-white) l c h / 0.08));",
    );
  });

  test("more contrast is honoured", () => {
    expect(THEMES).toContain("@media (prefers-contrast: more)");
  });

  describe("contexts", () => {
    const glass = () =>
      valuesIn(":is(.dock-root, .glass, .glass-sheer, .glass-lens)");
    const media = () => {
      const block =
        [
          ...read("src/design/styles/themes/contexts.css")
            .split("@media (prefers-contrast: more)")[0]
            .matchAll(/\.on-media \{([^}]*)\}/g),
        ].at(-1)?.[1] ?? "";
      const found: Record<string, string> = {};
      for (const [, name, value] of block.matchAll(/(--[\w-]+):\s*([^;]+);/g))
        found[name] = value.trim();
      return found;
    };
    const more = () => {
      const block =
        read("src/design/styles/themes/contexts.css").split(
          "@media (prefers-contrast: more)",
        )[1] ?? "";
      const found: Record<string, string> = {};
      for (const [, name, value] of block.matchAll(/(--[\w-]+):\s*([^;]+);/g))
        found[name] = value.trim();
      return found;
    };
    const flat = (value: string | undefined) =>
      (value ?? "")
        .replace(/\s+/g, " ")
        .replace(/\( /g, "(")
        .replace(/ \)/g, ")");
    const ink = (n: number) => `oklch(from var(--_light-white) l c h / ${n})`;

    test("glass fills are GLASS_FILL of --glass-light, 6 / 10 / 14%", () => {
      const share = (n: number) =>
        `color-mix(in oklab, var(--glass-light) ${Math.round(n * 100)}%, transparent)`;
      expect(flat(glass()["--color-fill"])).toBe(share(GLASS_FILL));
      expect(flat(glass()["--color-fill-hover"])).toBe(share(0.1));
      expect(flat(glass()["--color-fill-pressed"])).toBe(share(0.14));
    });

    test("glass edges are 8 / 12 / 35% of the page's ink", () => {
      expect(flat(glass()["--color-border"])).toBe(ink(0.08));
      expect(flat(glass()["--color-border-strong"])).toBe(ink(0.12));
      expect(flat(glass()["--color-border-control"])).toBe(ink(0.35));
    });

    test("glass reaches a page scope inside it", () => {
      expect(FLAT_THEMES).toContain(
        ":is(.dock-root, .glass, .glass-sheer, .glass-lens), :where(.dock-root, .glass, .glass-sheer, .glass-lens) [data-page-scope] {",
      );
    });

    test("glass leaves the page controls' own variables alone", () => {
      for (const name of Object.keys(glass()))
        expect(name).not.toMatch(/^--(glass-control|_light-white)/);
    });

    test("on-media keeps the page's edges, with fills 10 / 15 / 20%", () => {
      for (const [name, n] of [
        ["fill", 0.1],
        ["fill-hover", 0.15],
        ["fill-pressed", 0.2],
        ["border", 0.06],
        ["border-strong", 0.11],
        ["border-control", 0.35],
      ] as const)
        expect(flat(media()[`--color-${name}`]), name).toBe(ink(n));
    });

    test("more contrast: page fills, strong edges", () => {
      const v = more();
      for (const [name, n] of [
        ["fill", 0.05],
        ["fill-hover", 0.1],
        ["fill-pressed", 0.15],
        ["border", 0.35],
        ["border-strong", 0.35],
        ["border-control", 0.5],
      ] as const)
        expect(flat(v[`--color-${name}`]), name).toBe(ink(n));
    });

    test("contexts come last, in the order glass, media, more contrast", () => {
      const at = (needle: string) => THEMES.lastIndexOf(needle);
      expect(at(".on-media {")).toBeGreaterThan(
        at(":is(.dock-root, .glass, .glass-sheer, .glass-lens)"),
      );
      expect(at("@media (prefers-contrast: more)")).toBeGreaterThan(
        at(".on-media {"),
      );
    });

    test("the well colours are gone", () => {
      expect(THEMES).not.toMatch(/--(liquid-well|well-lit)/);
    });

    describe.each([
      ["prefers-contrast: more"],
      ["prefers-reduced-transparency: reduce"],
    ])("under %s", (query) => {
      const SOLID = "var(--color-surface-overlay)";
      const media = () =>
        rulesOf(THEMES).filter((rule) => rule.media.includes(`(${query})`));

      test.each(["--glass-tint", "--glass-tint-hover"])(
        "%s is solid surface-overlay on every page scope",
        (name) => {
          const base = media().find(
            (rule) => rule.selector === ":root, [data-page-scope]",
          );
          expect(flat(base!.body)).toContain(`${name}: ${SOLID};`);
        },
      );

      test("a surface that writes its own tint under text turns solid too", () => {
        const own = media().find((rule) =>
          rule.selector.startsWith("[data-glass-text]"),
        );
        expect(flat(own!.body)).toContain(`--glass-tint: ${SOLID} !important;`);
        expect(own!.selector).toContain('[data-layout="account"]');
        expect(own!.selector).not.toContain(".glass-lens");
      });
    });

    test("the base scope keeps the 60% tint", () => {
      const base = valuesIn(":root, [data-page-scope]");
      expect(flat(base["--glass-tint"])).toBe(
        `color-mix(in oklab, oklch(from var(--color-surface) calc(l - 0.03) c h) ${GLASS_TINT * 100}%, transparent)`,
      );
    });

    test("the manifest keeps a visitor's setting apart from the theme", () => {
      const manifest = JSON.parse(read("docs/design/manifest.json")).theme;
      expect(manifest[":root, [data-page-scope]"]["--glass-tint"]).not.toBe(
        "var(--color-surface-overlay)",
      );
      expect(
        manifest[
          "@media (prefers-contrast: more), (prefers-reduced-transparency: reduce) { :root, [data-page-scope] }"
        ]["--glass-tint"],
      ).toBe("var(--color-surface-overlay)");
    });

    test("glass is never painted solid by element: clear glass stays clear", () => {
      // The one query is a page control's edge, which is not glass.
      const css = read("src/design/styles/liquid.css").replace(
        /\n\.glass-control \{[\s\S]*?\n\}/,
        "",
      );
      expect(css).not.toContain("prefers-contrast");
      expect(css).not.toContain("prefers-reduced-transparency");
    });
  });

  function* darkPages() {
    for (let hue = 0; hue < 360; hue += 5)
      for (const lightness of PAGE_DOMAIN.lightness)
        yield oklch(lightness, PAGE_CHROMA, hue);
  }

  test("every rank holds the contrast the 03 table asks of it", () => {
    const table = rows(
      COLOUR_DOC,
      /^`content(-(secondary|tertiary|quaternary))?`$/,
    );
    expect(table.map(([name]) => name.slice(1, -1))).toEqual(RANKS);
    const ratioOf = (cell: string) => Number(cell.replace(":1", ""));
    for (const [name, onPage, onGlass] of table) {
      const rank = name.slice(1, -1) as ContentRank;
      for (const ground of pageGrounds())
        expect(
          ratio(contentOn(rank, ground), ground),
          `${rank} on the page`,
        ).toBeGreaterThanOrEqual(ratioOf(onPage));
      for (const page of darkPages())
        expect(
          ratio(contentOn(rank, page, "glass"), glassGround(page)),
          `${rank} on glass`,
        ).toBeGreaterThanOrEqual(ratioOf(onGlass));
    }
  });

  test("tertiary misses 4.5:1 on a hovered fill and secondary reaches it", () => {
    const worst = (rank: ContentRank) =>
      Math.min(
        ...[...pageGrounds()].map((ground) =>
          ratio(contentOn(rank, ground), over([1, 1, 1], 0.1, ground)),
        ),
      );
    expect(worst("content-tertiary")).toBeLessThan(4.5);
    expect(worst("content-secondary")).toBeGreaterThanOrEqual(4.5);
  });

  test("the 03 table lists each content rank", () => {
    const ranks = rows(
      COLOUR_DOC,
      /^`text-content(-(secondary|tertiary|quaternary))?`$/,
    ).map(([name]) => name.slice("`text-".length, -1));
    expect(ranks).toEqual(RANKS);
  });
});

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

  test("--color-fill rises from a picture's page and through its states in even steps", () => {
    const picturePage = oklch(
      (PAGE_DOMAIN.lightness[0] + PAGE_DOMAIN.lightness[1]) / 2,
      0,
      0,
    );
    even(
      lift(
        ["--color-fill", "--color-fill-hover", "--color-fill-pressed"],
        picturePage,
      ),
    );
  });

  test("on the black neutral page --color-fill's states still rise in even steps", () => {
    const [, ...states] = lift([
      "--color-fill",
      "--color-fill-hover",
      "--color-fill-pressed",
    ]);
    even(states);
  });
});

describe("rims", () => {
  const css = read("src/design/styles/liquid.css").replace(/\s+/g, " ");

  test("the rim ladder is φ^−4, φ^−5, φ^−7", () => {
    expect(RIM).toEqual({ key: 0.146, fill: 0.09, shade: 0.034 });
  });

  test.each(Object.keys(RIM) as (keyof typeof RIM)[])(
    "the %s stop is RIM's step in --glass-light times --glass-rim",
    (step) => {
      expect(css).toContain(
        `rgb(from var(--glass-light) r g b / calc(${RIM[step]} * var(--glass-rim)))`,
      );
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

  test.each(SIGNALS)("--color-%s is the solved signal", (name) => {
    const [l, c, h] = signal(name);
    expect(THEMES).toContain(`--color-${name}: oklch(${l} ${c} ${h});`);
  });

  test.each(SIGNALS)(
    "--color-%s sits inside the gamut at vivid chroma",
    (name) => {
      const [l, c, h] = signal(name);
      expect(c).toBeLessThanOrEqual(VIVID);
      expect(c).toBeLessThanOrEqual(maxChroma(l, h));
    },
  );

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
});

describe("the grade", () => {
  test("is the page's own hue at GRADE_L, its chroma held to VIVID", () => {
    expect(THEMES).toContain(
      `from var(--color-surface) ${GRADE_L} calc(min(c * 4.236, ${VIVID})) h`,
    );
  });

  test("the page light is the page's own hue, never a region's", () => {
    expect(THEMES).not.toMatch(/--ambient-(accent|top|left|right)/);
    for (const side of ["top", "side"])
      expect(THEMES.split(`--_light-key-${side}:`)[1].split(";")[0]).toContain(
        "from var(--_light-key)",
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
    const alphas = ["top", "side"].map((side) => {
      const light = THEMES.split(`--_light-key-${side}:`)[1].split(";")[0];
      return Number(
        /calc\(([\d.]+) \* var\(--_light-presence\)\)/.exec(light)?.[1],
      );
    });
    expect(alphas).toEqual([RIM.key, RIM.fill]);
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

test("every generated stylesheet and doc table is fresh (npm run tokens)", () => {
  const run = spawnSync(process.execPath, ["scripts/tokens.mjs", "--check"], {
    cwd: process.cwd(),
    encoding: "utf8",
  });
  expect(run.stderr).toBe("");
  expect(run.status).toBe(0);
}, 30_000);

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

describe("motion vocabulary", () => {
  test("no entrance blurs", () => {
    for (const file of STAGE_FILES) expect(read(file)).not.toMatch(/\bblur:/);
    expect(read("src/design/styles/tip.css")).not.toContain("blur(");
  });
});

describe("token names", () => {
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

  test.each(names)("%s-%s has a doc row", (family, name) => {
    const ranged = name.replace(/-[a-z0-9]+$/, "");
    const inRange = new RegExp(
      `\`${ranged}-[a-z0-9]+\` … \`${ranged}-[a-z0-9]+\``,
    );
    const named = new RegExp(`\`([a-z-]+-)?${name}\``);
    expect(named.test(DOCS) || inRange.test(DOCS)).toBe(true);
  });
});

describe("glass feel springs", () => {
  test("the hover swell settles without a wobble", () => {
    const { stiffness, damping } = FEEL.hover;
    expect(damping).toBeGreaterThanOrEqual(2 * Math.sqrt(stiffness) - 1e-9);
  });
});

describe("the seeds", () => {
  test("Binet's formula gives the Fibonacci numbers", () => {
    const series = [1, 1];
    while (series.length < 20) series.push(series.at(-1)! + series.at(-2)!);
    expect(series.map((_, i) => fib(i + 1))).toEqual(series);
  });

  test("φ is the limit of F(n + 1) / F(n)", () => {
    expect(fib(31) / fib(30)).toBeCloseTo(PHI, 10);
  });

  test("snap rounds or lifts to the grid without float noise", () => {
    expect(snap(10 * (6 / 5), 4, "ceil")).toBe(12);
    expect(snap(13.2, 4, "ceil")).toBe(16);
    expect(snap(21, 4)).toBe(20);
  });
});

describe("type", () => {
  const STEPS = Object.keys(TYPE) as TypeStep[];
  test("no text is set under 11px", () => {
    for (const { size } of Object.values(TYPE))
      expect(
        parseFloat(size.replace("clamp(", "")) * 16,
      ).toBeGreaterThanOrEqual(11);
  });

  test("every size scales with the reader's setting", () => {
    for (const { size } of Object.values(TYPE)) expect(size).toMatch(/rem/);
  });

  test("a line holds its glyphs", () => {
    for (const step of STEPS) {
      const { size, line } = TYPE[step];
      if (line === "1") expect(step).toMatch(/^(figure|display-)/);
      else
        expect(parseFloat(line), step).toBeGreaterThanOrEqual(
          parseFloat(size.replace("clamp(", "")),
        );
    }
  });

  // Evaluates `clamp(min, a + b vw, max)` or a plain rem at a viewport width.
  const fluid = (step: TypeStep, width: number) => {
    const { size } = TYPE[step];
    const rem = (n: number) => n * 16;
    const clamp =
      /^clamp\(([\d.]+)rem, (?:(-?[\d.]+)rem \+ )?([\d.]+)vw, ([\d.]+)rem\)$/.exec(
        size,
      );
    if (!clamp) return rem(parseFloat(size));
    const [, lo, base = "0", vw, hi] = clamp;
    return Math.min(
      Math.max(rem(Number(base)) + (Number(vw) / 100) * width, rem(Number(lo))),
      rem(Number(hi)),
    );
  };

  test.each([
    ["display-sm", 36, 60],
    ["display-md", 48, 72],
    ["display-lg", 60, 96],
    ["display-xl", 72, 128],
  ] as const)("%s runs from %i at 640px to %i at 1024px", (step, low, high) => {
    expect(fluid(step, 640)).toBeCloseTo(low, 0);
    expect(fluid(step, 1024)).toBeCloseTo(high, 0);
  });

  test("cn keeps a size and a colour apart", () => {
    expect(cn("text-body", "text-content")).toBe("text-body text-content");
    expect(cn("text-body", "text-caption")).toBe("text-caption");
  });

  test("cn knows every step", () => {
    for (const step of STEPS)
      expect(cn("text-body", `text-${step}`), step).toBe(`text-${step}`);
  });
});

describe("dealing", () => {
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

test("a page class set in pages.ts is read by more than one feature", () => {
  const sets = [
    ...read("src/design/tokens/pages.ts").matchAll(
      /^export const (\w+) = \{/gm,
    ),
  ].map((m) => m[1]);
  expect(sets.length).toBeGreaterThan(0);
  const sources = walk("src").filter(
    (path) => /\.tsx?$/.test(path) && !path.startsWith("src/design/tokens/"),
  );
  for (const name of sets) {
    const features = new Set(
      sources
        .filter((path) => new RegExp(`\\b${name}\\b`).test(read(path)))
        .map((path) => path.split("/").slice(0, 3).join("/")),
    );
    expect(features.size, name).toBeGreaterThan(1);
  }
});

test("pages speak to the cursor only through cursorProps()", () => {
  const spelled = walk("src").filter(
    (path) =>
      /\.tsx?$/.test(path) &&
      !/src\/motion\/cursor\//.test(path) &&
      /data-(cursor|reticle)[\w-]*(=|"\s*:)/.test(read(path)),
  );
  expect(spelled).toEqual([]);
});

describe("golden grids", () => {
  // The home page's grids: the reel and the guest panel.
  const LAYOUT = read("src/discover/home/classes.ts");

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
  });
});

const stages = vi.hoisted(() => new Map<string, { parts: string[] }>());

vi.mock("@/motion/choreography/choreo", async (original) => {
  const real = await original<typeof import("@/motion/choreography/choreo")>();
  return {
    ...real,
    compile: (...args: Parameters<typeof real.compile>) => {
      const [scope, choreo] = args;
      stages.set(scope, {
        parts: Object.keys(choreo.parts ?? {}).sort(),
      });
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
  for (const { media, selector, body } of rulesOf(css)) {
    const props = [...body.matchAll(/(--[\w-]+(?:\*)?):\s*([^;]+);/g)]
      .filter(([, , value]) => value.trim() !== "initial")
      .map(([, name, value]) => [name, value.replace(/\s+/g, " ").trim()]);
    if (!props.length) continue;
    const key = media ? `${media} { ${selector} }` : selector;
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

/** Every file that declares a stage with a stylesheet, found, not listed. */
const STAGE_FILES = walk("src").filter(
  (path) => /\.tsx?$/.test(path) && /defineStage\(\{\s*scope:/.test(read(path)),
);

test("docs/design/manifest.json is the code's design system", async () => {
  const { RADIUS } = await import("@/design/tokens/shape");
  const { Z_INDEX } = await import("@/design/tokens/shape");
  const pace = await import("@/motion/choreography/pace");

  for (const file of STAGE_FILES)
    await import(/* @vite-ignore */ join(root, file));
  const scopes: Record<string, unknown> = {};
  for (const [scope, stage] of stages) {
    const file = STAGE_FILES.find((path) =>
      read(path).includes(`scope: "${scope}"`),
    );
    if (file) scopes[scope] = { file, ...stage };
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
      springs: pace.SPRINGS,
      stagger: pace.STAGGER,
      curves: { light: pace.EASE_LIGHT, exit: pace.EASE_EXIT },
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
  "spinner sized": h(ThemeSpinner, { className: "text-content", size: 30 }),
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
    ["neutral", "chosen", "primary", "danger", "armed", "glass", "ghost"].map(
      (intent) => [
        `button ${intent}`,
        h(Button, { intent: intent as "neutral" }, "Save"),
      ],
    ),
  ),
  ...Object.fromEntries(
    (["xs", "sm", "md", "lg"] as const).map((size) => [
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
  "spinner sized": h(Spinner, { className: "text-content", size: 18 }),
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
    className: "text-content",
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

describe("radius ladder", () => {
  test("the inset is the card nested 6px in", () => {
    expect(nested(RADIUS.card, 6)).toBe(RADIUS.inset);
  });

  test("corners climb, and every one is a whole pixel", () => {
    const sizes = Object.values(RADIUS);
    sizes.slice(1).forEach((size, i) => expect(size).toBeGreaterThan(sizes[i]));
    for (const size of sizes) expect(Number.isInteger(size)).toBe(true);
  });
});

describe("swell clip", () => {
  test("the overflow clip margin is the reach of a swell", () => {
    expect(SWELL_CLIP).toBe(
      `overflow-clip [overflow-clip-margin:${SWELL_REACH}px]`,
    );
  });

  test("a thumb's swell stops at the clip margin", () => {
    // Half the most a thumb swells, less the 2px it sits inside its track.
    expect(THUMB_SWELL / 2 - 2).toBe(SWELL_REACH);
  });

  test("nothing lets a swell out past a clip", () => {
    for (const path of walk("src").filter((p) => p.endsWith(".css")))
      expect(read(path), path).not.toMatch(/overflow:\s*visible\s*!important/);
  });
});

type Space = Record<string, readonly unknown[]>;
type Call = (props?: Record<string, unknown>) => string;

const PLACED = "m-2 w-auto rounded-full p-0 text-content";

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
      ["shadow-raised", "shadow-none"],
      ["text-footnote", "text-body"],
      ["h-control-sm", "h-control-md"],
      ["gap-2", "gap-3"],
      ["max-w-measure", "max-w-measure"],
      ["tracking-label", "tracking-[0.32em]"],
      ["aspect-poster", "aspect-banner"],
      ["text-content", "text-footnote"],
    ];
    const out = Object.fromEntries(
      cases.map(([a, b]) => [`${a} + ${b}`, cn(a, b)]),
    );
    await expect(json(out)).toMatchFileSnapshot(file("cn"));
  });
});

describe("the specimen", () => {
  const html = renderToStaticMarkup(
    createElement(DesignProvider, null, createElement(Specimen)),
  );

  test("COLOURS is the registered colour list, in the stylesheet's order", () => {
    const registered = [
      ...COLOUR_TOKENS.matchAll(/--color-([a-z-]+): var\(--color-\1\);/g),
    ].map((m) => m[1]);
    expect([...COLOURS]).toEqual(registered);
    expect(COLOURS).toHaveLength(28);
  });

  test.each([...COLOURS])("shows the colour %s", (name) => {
    expect(html).toContain(`--color-${name}`);
  });

  test.each(Object.keys(TYPE))("shows the type step %s", (step) => {
    expect(html).toContain(`text-${step}`);
  });

  test.each(Object.keys(RADIUS))("shows the radius %s", (name) => {
    expect(html).toContain(`rounded-${name}`);
  });

  test("three page scopes, each with its own ambient colour", () => {
    expect(html.match(/data-page-scope/g)).toHaveLength(3);
    for (const hex of ["#000000", "#1a2436", "#3a2c10"])
      expect(html).toContain(`--ambient-page:${hex}`);
  });
});

function customProperties(dir: string): Set<string> {
  const names = new Set<string>();
  for (const path of walk(dir).filter((p) => p.endsWith(".css"))) {
    const css = read(path).replace(/\/\*[\s\S]*?\*\//g, "");
    for (const m of css.matchAll(/(?:^|[;{\s])(--[\w-]+)\s*:/g))
      names.add(m[1]);
    for (const m of css.matchAll(/@property\s+(--[\w-]+)/g)) names.add(m[1]);
  }
  return names;
}

test("the design system stays small", () => {
  // A new custom property replaces one, or is shared (chapter 11.3).
  expect(customProperties("src").size).toBeLessThanOrEqual(158);
});

describe("three materials, three classes", () => {
  const surface = (classes: string, glass?: string) => {
    const list = classes.split(" ");
    return {
      dataset: { glass },
      classList: { contains: (name: string) => list.includes(name) },
    } as unknown as Element;
  };

  test("the engine is handed three materials", () => {
    expect(Object.keys(MATERIALS)).toEqual(["regular", "sheer", "lens"]);
  });

  test.each([
    ["glass", undefined, "regular"],
    ["glass-sheer", undefined, "sheer"],
    ["glass-lens", undefined, "lens"],
    ["glass-sheer", "regular", "regular"],
    ["glass-control", undefined, null],
  ])("%s with data-glass=%s is %s", (classes, glass, expected) => {
    expect(materialOf(surface(classes, glass))).toBe(expected);
  });

  test("the engine fits the three classes and skips what asks it to", () => {
    expect(GLASS.selector).toBe(".glass, .glass-sheer, .glass-lens");
    expect(GLASS.skip).toBe("[data-glass-skip]");
  });

  test("without a lens, glass and sheer frost and a lens has no backdrop", () => {
    const css = read("src/design/styles/liquid.css").replace(/\s+/g, " ");
    expect(css).toContain(
      "backdrop-filter: var(--_glass-lens, var(--glass-frost))",
    );
    expect(css).toContain("backdrop-filter: var(--_glass-lens, none)");
    expect(css).not.toContain("@utility liquid-frost");
  });
});

describe("twelve glass variables", () => {
  const PUBLIC = [
    "tint",
    "tint-hover",
    "light",
    "rim",
    "rim-width",
    "shadow",
    "frost",
    "tone",
    "bend",
    "bezel",
    "glow",
    "glow-wash",
  ].map((name) => `--glass-${name}`);

  test("the public names are these and no others", () => {
    const found = [...customProperties("src")].filter(
      (name) =>
        name.startsWith("--glass-") && !name.startsWith("--glass-control"),
    );
    expect(found.sort()).toEqual([...PUBLIC].sort());
  });

  test("no old glass variable is left", () => {
    const old = [...customProperties("src")].filter((name) =>
      /^--(liquid|rim|reticle|well|touch)-|^--lit$/.test(name),
    );
    expect(old).toEqual([]);
  });

  test("the engine writes private names", () => {
    const { lens, lightTurn, lightX, lightY, stain, bezelShare } = GLASS.vars;
    for (const name of [lens, lightTurn, lightX, lightY, stain, bezelShare])
      expect(name).toMatch(/^--_glass-/);
    expect(GLASS.vars.glint("chosen")).toBe("--_glass-glint");
  });
});

describe("a page control is fill and rim", () => {
  const css = read("src/design/styles/liquid.css").replace(/\s+/g, " ");

  test("it has no values of its own", () => {
    expect(
      [...customProperties("src")].filter((name) =>
        name.startsWith("--glass-control"),
      ),
    ).toEqual([]);
    expect(css).not.toContain("liquid-control");
  });

  test("it swaps the tone's ring for the shared rim, wherever it sits", () => {
    expect(css).toContain(
      ":is(.glass, .glass-sheer, .glass-lens, .rim, .glass-control)::after",
    );
    expect(css).toContain(".glass-control { box-shadow: none;");
  });

  test("outline and lit are gone", () => {
    const button = read("src/design/primitives/button.tsx");
    expect(Object.keys(tones.TONES)).not.toContain("outline");
    expect(button).not.toMatch(/\b(lit|outline):/);
  });

  test("the film hero's actions take their values from the picture", () => {
    expect(MOVIE_HERO.actions).toContain("on-media");
  });
});

// A <Button> without an intent draws no box at all: dropping "lit" must not
// drop the intent with it.
test.each([
  "src/screen/movie/log-actions.tsx",
  "src/screen/series/log-actions.tsx",
  "src/design/dock/header.tsx",
])("every pill button in %s says its intent", (path) => {
  const buttons = read(path).match(/<Button\n[\s\S]*?\n\s*>\n/g) ?? [];
  const bare = buttons.filter(
    (jsx) => jsx.includes('shape="pill"') && !jsx.includes("intent="),
  );
  expect(buttons.length).toBeGreaterThan(0);
  expect(bare).toEqual([]);
});

describe("keyboard and focus", () => {
  const css = read("src/design/styles/base.css").replace(/\s+/g, " ");

  test("nothing blocks Tab or switches the outline off", () => {
    expect(read("src/app/providers.tsx")).not.toContain("NoTab");
    expect(css).not.toContain(":where(:focus, :focus-visible)");
  });

  test("focus is a 2px outline 2px outside, from the keyboard only", () => {
    expect(css).toContain(
      ":focus-visible { outline: 2px solid var(--color-focus); outline-offset: 2px;",
    );
  });

  test("a field draws it on its shell, and only under the keyboard", () => {
    expect(css).toContain("html[data-keyboard] .liquid-field:focus-within");
    expect(css).toContain(".liquid-field :focus-visible { outline: none;");
    expect(css).toContain(
      "html:not([data-keyboard]) :is(input, textarea):focus-visible",
    );
  });

  test.each([
    [{ type: "keydown", key: "Tab" }, true],
    [{ type: "keydown", key: "ArrowDown" }, true],
    [{ type: "keydown", key: "a" }, null],
    [{ type: "pointerdown" }, false],
    [
      {
        type: "keydown",
        key: "ArrowLeft",
        target: { tagName: "TEXTAREA" } as unknown as EventTarget,
      },
      null,
    ],
  ])("%o puts the keyboard %s", (event, expected) => {
    expect(keyboardAfter(event)).toBe(expected);
  });
});

describe("one control table", () => {
  const SIZES = ["xs", "sm", "md", "lg"] as const;

  test("the table is the spec's", () => {
    expect(
      SIZES.map((size) => {
        const { height, text, px, icon, gap, radius } = CONTROL_BOX[size];
        return [height, text, px, icon, gap, radius];
      }),
    ).toEqual([
      ["h-control-xs", "text-caption", "px-2.5", 12, "gap-1", "rounded-thumb"],
      ["h-control-sm", "text-footnote", "px-3", 14, "gap-1.5", "rounded-inset"],
      ["h-control-md", "text-body", "px-4", 16, "gap-2", "rounded-card"],
      ["h-control-lg", "text-callout", "px-5", 20, "gap-2.5", "rounded-card"],
    ]);
  });

  test.each(SIZES)("button, field and select share the %s box", (size) => {
    const box = CONTROL_BOX[size];
    const drawn = [
      BUTTON.root({ size, shape: "card" }),
      INPUT.field({ size, shape: "card" }),
      SELECT.trigger({ size, shape: "card" }),
    ];
    for (const classes of drawn)
      for (const part of [box.height, box.text, box.px, box.radius])
        expect(classes.split(" ")).toContain(part);
  });

  test("six intents, one of them accent", () => {
    expect(Object.keys(tones.TONES).sort()).toEqual(
      ["accent", "danger", "ghost", "glass", "neutral", "primary"].sort(),
    );
  });
});

describe("segmented values", () => {
  test.each([
    ["src/social/lists/form.surface.tsx", "What the list holds"],
    ["src/screen/company/view.tsx", "Order of "],
  ])("%s sets a value with radios", (path, label) => {
    const source = read(path);
    const tag = source.slice(source.lastIndexOf("<", source.indexOf(label)));
    expect(tag.slice(0, tag.indexOf("/>"))).toContain('kind="value"');
  });
});

test("pages and modules press kit buttons, never a raw one", () => {
  const raw = walk("src")
    .filter((file) => file.endsWith(".tsx") && !file.startsWith("src/design/"))
    .filter((file) => /<button\b/.test(read(file)));
  expect(raw).toEqual([]);
});
