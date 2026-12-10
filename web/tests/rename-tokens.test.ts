import { expect, test } from "vitest";
import { rename } from "../scripts/rename-tokens.mjs";

const COLOUR = [
  ["text-ink-body hover:text-ink", "text-content-secondary hover:text-content"],
  [
    "ring-edge hover:ring-edge-focus aria-expanded:ring-edge-focus",
    "ring-border hover:ring-border-strong aria-expanded:ring-border-control",
  ],
  ["text-ink-plain/80 bg-page/70", "text-content/80 bg-surface/70"],
  [
    "bg-linear-to-t from-page via-page/50 bg-line",
    "bg-linear-to-t from-surface via-surface/50 bg-border-strong",
  ],
  ["bg-heat-1 bg-heat-4 bg-fill-lift", "bg-accent/25 bg-accent bg-fill-hover"],
  [
    "var(--ink) var(--ink-rgb) var(--page) var(--page-light)",
    "var(--color-content) var(--ink-rgb) var(--color-surface) var(--page-light)",
  ],
  // forms found in the tree
  [
    "!text-ink -mt-2 data-[on]:bg-plate",
    "!text-content -mt-2 data-[on]:bg-surface-raised",
  ],
  [
    "border-t border-rule divide-x divide-line",
    "border-t border-border divide-x divide-border-strong",
  ],
  ["border-t-edge", "border-t-border"],
  [
    "bg-glass text-role-title bg-veil bg-dim",
    "bg-surface-overlay text-content bg-scrim bg-scrim",
  ],
  [
    "text-role-copy text-role-meta text-role-mark",
    "text-content-secondary text-content-tertiary text-content-quaternary",
  ],
  [
    "bg-chosen hover:ring-chosen-edge-hover text-chosen-ink",
    "bg-accent-fill hover:ring-accent-border text-accent-content",
  ],
  [
    "bg-primary hover:bg-primary-hover text-on-primary text-on-accent",
    "bg-action hover:bg-action-hover text-content-inverse text-content-inverse",
  ],
  [
    "fill-rated-off bg-fill-active text-grade",
    "fill-fill-pressed bg-fill-pressed text-accent",
  ],
  [
    "md:hover:ring-edge-focus group-hover:ring-edge-focus",
    "md:hover:ring-border-strong group-hover:ring-border-strong",
  ],
  [
    "bg-[color-mix(in_oklab,var(--page)_50%,transparent)] text-(--ink-muted)",
    "bg-[color-mix(in_oklab,var(--color-surface)_50%,transparent)] text-(--color-content-tertiary)",
  ],
  [
    "[--rated-off:var(--rated-off-glass)]",
    "[--color-fill-pressed:var(--rated-off-glass)]",
  ],
  [
    "--color-ink-body --color-edge-focus --fill --fill-lift",
    "--color-content-secondary --color-border-control --color-fill --color-fill-hover",
  ],
  ["`${A} bg-page\n  text-ink`", "`${A} bg-surface\n  text-content`"],
] as const;

test.each(COLOUR)("colour: %s", (from, to) =>
  expect(rename(from, "colour")).toBe(to),
);

test.each([
  'intent="primary"',
  'aria-current={on ? "page" : undefined}',
  'parts: ["rule", "cover"]',
  'import x from "./plate"',
  "const ink = line(page)",
  "line-clamp-2 text-line-through bg-page-x --page-ink --ink-rgb --ink-ground",
  "--liquid-tint-chosen --rim-chosen-key --glass-control --rated-off-glass --skeleton-soft --scrim-ink",
  "bg-fill hover:bg-fill-hover text-danger bg-watched text-rated",
  "var(--ambient-page) var(--modal-glass) var(--sheen-primary)",
])("colour leaves %s alone", (code) =>
  expect(rename(code, "colour")).toBe(code),
);

test("colour refuses an opacity on a heat step", () => {
  expect(() => rename("bg-heat-2/50", "colour")).toThrow(/heat-2/);
});

test("colour leaves a heat variable that has no single name", () => {
  expect(rename("--heat-3: x; --heat-4: y", "colour")).toBe(
    "--heat-3: x; --color-accent: y",
  );
});

const TYPE = [
  [
    '"type-display-xs leading-none sm:type-display-sm"',
    '"text-figure leading-none"',
  ],
  [
    '"type-display-lg sm:type-display-xl lg:type-display-2xl"',
    '"text-display-xl"',
  ],
  ['"type-base sm:type-copy"', '"text-callout"'],
  ['"type-base sm:type-prose"', '"text-callout sm:text-reading"'],
  [
    '"[&_p]:type-body text-(length:--type-meta)"',
    '"[&_p]:text-body text-(length:--text-footnote)"',
  ],
  // forms found in the tree
  ['"type-display-sm"', '"text-figure"'],
  ["'type-display-xs sm:type-display-sm'", "'text-figure'"],
  ['"type-display-sm sm:type-display-md"', '"text-display-sm"'],
  [
    "`${BOX} type-display-md leading-none sm:type-display-lg`",
    "`${BOX} text-display-md leading-none`",
  ],
  ['"type-display-md sm:type-display-xl"', '"text-display-lg"'],
  [
    '"type-display-xs lg:type-display-md sm:type-display-sm"',
    '"text-display-sm"',
  ],
  [
    '"type-micro type-label type-meta"',
    '"text-caption text-caption text-footnote"',
  ],
  [
    '"type-control type-title sm:type-heading"',
    '"text-body text-title sm:text-heading"',
  ],
  ['"type-control sm:type-body"', '"text-body"'],
  [
    "font-size: var(--type-meta); line-height: var(--type-meta--line-height); letter-spacing: var(--type-label--tracking)",
    "font-size: var(--text-footnote); line-height: var(--text-footnote--line-height); letter-spacing: var(--text-caption--tracking)",
  ],
  [
    "var(--type-copy) var(--type-prose-wide)",
    "var(--text-callout) var(--type-prose-wide)",
  ],
  [
    '"hover:type-body import ./type-body type-body-x"',
    '"hover:text-body import ./type-body type-body-x"',
  ],
] as const;

test.each(TYPE)("type: %s", (from, to) =>
  expect(rename(from, "type")).toBe(to),
);

test.each([
  '"type-display-md"',
  '"type-display-sm sm:type-display-lg"',
  '"hover:type-display-xs"',
  '"type-display-xs sm:type-display-md"',
  '"md:type-display-sm type-display-xs"',
])("type refuses the display set in %s", (code) => {
  expect(() => rename(code, "type")).toThrow(/type-display/);
});

test("type names the string it refused", () => {
  expect(() => rename('x = "a type-display-md b"', "type")).toThrow(
    /a type-display-md b/,
  );
});

test("type refuses a display class outside any string", () => {
  expect(() => rename("@apply type-display-xs;", "type")).toThrow(
    /type-display-xs/,
  );
});

const SPACE = [
  [
    "gap-fib-5 -mt-fib-3 not-first:pt-fib-7 size-hair",
    "gap-8 -mt-3 not-first:pt-22 size-0.75",
  ],
  ["max-w-article max-h-scroll-md", "max-w-measure max-h-scroll-sm"],
  ["var(--spacing-fib-5)", "--spacing(8)"],
  // forms found in the tree
  [
    "p-fib-1 p-fib-2 p-fib-3 p-fib-4 p-fib-5 p-fib-6 p-fib-7",
    "p-1 p-2 p-3 p-5 p-8 p-14 p-22",
  ],
  [
    "gap-x-fib-3 !mt-fib-2 sm:-translate-y-fib-1 py-fib-4/50",
    "gap-x-3 !mt-2 sm:-translate-y-1 py-5/50",
  ],
  [
    "max-w-prose max-w-legal max-w-copy max-w-quote max-w-synopsis",
    "max-w-measure max-w-measure max-w-measure-narrow max-w-measure-narrow max-w-measure-narrow",
  ],
  [
    "max-h-scroll-xs max-h-scroll-sm max-h-scroll-lg max-h-scroll-xl max-h-menu-tall max-h-menu",
    "max-h-scroll-sm max-h-scroll-sm max-h-scroll-lg max-h-scroll-lg max-h-menu max-h-menu",
  ],
  [
    "tracking-tagline tracking-slate tracking-label",
    "tracking-label tracking-[0.32em] tracking-label",
  ],
  [
    "w-[calc(100%-var(--spacing-hair))] var(--spacing-fib-1)",
    "w-[calc(100%---spacing(0.75))] --spacing(1)",
  ],
  [
    "var(--container-article) var(--container-copy) var(--tracking-tagline)",
    "var(--container-measure) var(--container-measure-narrow) var(--tracking-label)",
  ],
  [
    "var(--spacing-swell) var(--spacing-control-sm) max-w-[40rem]",
    "var(--spacing-swell) var(--spacing-control-sm) max-w-[40rem]",
  ],
  ['"fib-1" hairline max-h-scrollbar', '"fib-1" hairline max-h-scrollbar'],
] as const;

test.each(SPACE)("space: %s", (from, to) =>
  expect(rename(from, "space")).toBe(to),
);

const SAMPLE = {
  colour: [...COLOUR.map(([from]) => from)].join("\n"),
  type: [...TYPE.map(([from]) => from)].join("\n"),
  space: [...SPACE.map(([from]) => from)].join("\n"),
};

test.each(["colour", "type", "space"] as const)("%s is idempotent", (group) => {
  const once = rename(SAMPLE[group], group);
  expect(once).not.toBe(SAMPLE[group]);
  expect(rename(once, group)).toBe(once);
});

test("a group leaves the other groups' names alone", () => {
  const code = '"text-ink gap-fib-3 type-body"';
  expect(rename(code, "colour")).toBe('"text-content gap-fib-3 type-body"');
  expect(rename(code, "type")).toBe('"text-ink gap-fib-3 text-body"');
  expect(rename(code, "space")).toBe('"text-ink gap-3 type-body"');
});
