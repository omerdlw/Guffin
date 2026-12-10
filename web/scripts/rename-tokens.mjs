// Renames design tokens at their call sites, one group at a time (colour, type,
// space). Names live in the tables below; the code underneath only applies them.
// Deleted at the end of the design-foundation phase.
import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { join, relative } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

// ---------------------------------------------------------------- the names

const COLOUR = {
  page: "surface",
  plate: "surface-raised",
  glass: "surface-overlay",
  veil: "scrim",
  dim: "scrim",
  "fill-lift": "fill-hover",
  "fill-active": "fill-pressed",
  ink: "content",
  "ink-lead": "content",
  "ink-plain": "content",
  "role-title": "content",
  "role-name": "content",
  "role-quote": "content",
  "ink-body": "content-secondary",
  "role-copy": "content-secondary",
  "role-action": "content-secondary",
  "ink-muted": "content-tertiary",
  "role-figure": "content-tertiary",
  "role-meta": "content-tertiary",
  "role-handle": "content-tertiary",
  "role-note": "content-tertiary",
  "role-label": "content-tertiary",
  "ink-faint": "content-quaternary",
  "role-mark": "content-quaternary",
  "on-primary": "content-inverse",
  "on-accent": "content-inverse",
  edge: "border",
  rule: "border",
  "edge-hover": "border-strong",
  line: "border-strong",
  "edge-focus": "border-control", // "border-strong" behind a hover: variant
  grade: "accent",
  chosen: "accent-fill",
  "chosen-hover": "accent-fill-hover",
  "chosen-edge": "accent-border",
  "chosen-edge-hover": "accent-border",
  "chosen-ink": "accent-content",
  "heat-1": "accent/25",
  "heat-2": "accent/40",
  "heat-3": "accent/60",
  "heat-4": "accent",
  primary: "action",
  "primary-hover": "action-hover",
  "rated-off": "fill-pressed",
};
// Same name before and after: a class stays, a raw variable gains `color-`.
const COLOUR_KEPT = [
  "fill",
  "fill-hover",
  "danger",
  "watched",
  "listed",
  "liked",
  "rated",
];
const COLOUR_UTILITIES = [
  "text",
  "bg",
  "ring",
  "ring-offset",
  "inset-ring",
  "border",
  "border-[xytrblse]",
  "divide",
  "from",
  "via",
  "to",
  "fill",
  "stroke",
  "decoration",
  "outline",
  "shadow",
  "caret",
  "placeholder",
];

const TYPE = {
  micro: "caption",
  label: "caption",
  meta: "footnote",
  control: "body",
  body: "body",
  copy: "callout",
  base: "callout",
  prose: "reading",
  title: "title",
  heading: "heading",
};
// A display class set (variant: size, in breakpoint order) and its one class.
const DISPLAY = {
  xs: "figure",
  sm: "figure",
  "xs sm:sm": "figure",
  "xs sm:sm lg:md": "display-sm",
  "sm sm:md": "display-sm",
  "sm sm:md lg:lg": "display-md",
  "md sm:lg": "display-md",
  "md sm:lg lg:xl": "display-lg",
  "md sm:xl": "display-lg",
  "lg sm:xl lg:2xl": "display-xl",
};

const FIB = { 1: 1, 2: 2, 3: 3, 4: 5, 5: 8, 6: 14, 7: 22 };
const HAIR = 0.75;
const SPACE_CLASSES = {
  "max-w-article": "max-w-measure",
  "max-w-prose": "max-w-measure",
  "max-w-legal": "max-w-measure",
  "max-w-copy": "max-w-measure-narrow",
  "max-w-quote": "max-w-measure-narrow",
  "max-w-synopsis": "max-w-measure-narrow",
  "max-h-scroll-xs": "max-h-scroll-sm",
  "max-h-scroll-sm": "max-h-scroll-sm",
  "max-h-scroll-md": "max-h-scroll-sm",
  "max-h-scroll-lg": "max-h-scroll-lg",
  "max-h-scroll-xl": "max-h-scroll-lg",
  "max-h-menu-tall": "max-h-menu",
  "tracking-tagline": "tracking-label",
  "tracking-slate": "tracking-[0.32em]",
};
const SPACE_VARS = {
  "--container-article": "--container-measure",
  "--container-prose": "--container-measure",
  "--container-legal": "--container-measure",
  "--container-copy": "--container-measure-narrow",
  "--container-quote": "--container-measure-narrow",
  "--container-synopsis": "--container-measure-narrow",
  "--tracking-tagline": "--tracking-label",
};

const SKIP =
  /^src\/design\/styles\/(tokens|themes)\/|^src\/design\/styles\/type\.css$|^src\/design\/tokens\/(colour|type)\.ts$|^tests\/rename-tokens\.test\.ts$/;

// ---------------------------------------------------------------- machinery

const longestFirst = (names) => [...names].sort((a, b) => b.length - a.length);
const any = (names) => longestFirst(names).join("|");
const BEFORE = "(?<![\\w-])";
const AFTER = "(?![\\w-])";
// A class, or a variant chain ending in one, starts at a word boundary.
const WORD = "(?<![^\\s\"'`}])";
const CHAIN = "((?:[^\\s:\"'`]+:)*)";

/** The variants written in front of the class at `offset` (`md:hover:`). */
function variantsAt(source, offset) {
  const from = Math.max(
    ...[..."\n \t\"'`"].map((c) => source.lastIndexOf(c, offset)),
  );
  return source.slice(from + 1, offset);
}

function colour(source) {
  const classes = new RegExp(
    `${BEFORE}(${any(COLOUR_UTILITIES)})-(${any(Object.keys(COLOUR))})${AFTER}`,
    "g",
  );
  const out = source.replace(classes, (hit, util, old, offset, whole) => {
    let next = COLOUR[old];
    if (
      old === "edge-focus" &&
      /(^|[:-])hover:/.test(variantsAt(whole, offset))
    )
      next = "border-strong";
    if (next.includes("/") && whole[offset + hit.length] === "/")
      throw new Error(`${hit} has an opacity, and ${next} is already one`);
    return `${util}-${next}`;
  });
  const vars = new RegExp(
    `${BEFORE}--(?:color-)?(${any([...Object.keys(COLOUR), ...COLOUR_KEPT])})${AFTER}`,
    "g",
  );
  return out.replace(vars, (hit, old) => {
    const next = COLOUR[old] ?? old;
    return next.includes("/") ? hit : `--color-${next}`;
  });
}

const BREAKPOINTS = ["", "sm:", "md:", "lg:", "xl:", "2xl:"];
const DISPLAY_CLASS = `type-display-(xs|sm|md|lg|xl|2xl)${AFTER}`;
const STRINGS = /"(?:[^"\\\n]|\\.)*"|'(?:[^'\\\n]|\\.)*'|`(?:[^`\\]|\\.)*`/g;

function display(string) {
  const hits = [
    ...string.matchAll(new RegExp(`${WORD}${CHAIN}${DISPLAY_CLASS}`, "g")),
  ];
  if (hits.length === 0) return string;
  const refuse = () => {
    throw new Error(`no class for this set of display sizes: ${string}`);
  };
  const steps = hits
    .map((hit) => [hit[1], hit[2]])
    .sort((a, b) => BREAKPOINTS.indexOf(a[0]) - BREAKPOINTS.indexOf(b[0]));
  if (steps.some(([variant]) => !["", "sm:", "lg:"].includes(variant)))
    refuse();
  const set = steps.map(([variant, size]) => `${variant}${size}`).join(" ");
  const next = DISPLAY[set];
  if (!next) refuse();
  let out = string;
  for (const hit of [...hits].reverse()) {
    const start = hit.index;
    const end = start + hit[0].length;
    if (hit === hits[0]) {
      out = `${out.slice(0, start)}text-${next}${out.slice(end)}`;
    } else if (/\s/.test(out[start - 1] ?? "")) {
      out = out.slice(0, start - 1) + out.slice(end);
    } else {
      out = out.slice(0, start) + out.slice(end).replace(/^\s/, "");
    }
  }
  return out;
}

// `text-callout sm:text-callout` is one step; later steps that repeat the one
// before them drop out.
function fold(string) {
  const names = any([
    ...new Set(Object.values(TYPE)),
    "figure",
    ...Object.values(DISPLAY).filter((name) => name.startsWith("display")),
  ]);
  const hits = [
    ...string.matchAll(
      new RegExp(
        `${WORD}((?:(?:sm|md|lg|xl|2xl):)?)text-(${names})${AFTER}`,
        "g",
      ),
    ),
  ].sort((a, b) => BREAKPOINTS.indexOf(a[1]) - BREAKPOINTS.indexOf(b[1]));
  let out = string;
  let before = null;
  const drop = [];
  for (const hit of hits) {
    if (hit[1] !== "" && hit[2] === before) drop.push(hit);
    else before = hit[2];
  }
  for (const hit of drop.sort((a, b) => b.index - a.index)) {
    const start = hit.index;
    const end = start + hit[0].length;
    out = /\s/.test(out[start - 1] ?? "")
      ? out.slice(0, start - 1) + out.slice(end)
      : out.slice(0, start) + out.slice(end).replace(/^\s/, "");
  }
  return out;
}

function type(source) {
  let out = source.replace(STRINGS, (string) => fold(display(string)));
  const left = out.match(new RegExp(`${BEFORE}${DISPLAY_CLASS}`));
  if (left) throw new Error(`a display class outside a string: ${left[0]}`);
  out = out.replace(
    new RegExp(`(?<![\\w/-])type-(${any(Object.keys(TYPE))})${AFTER}`, "g"),
    (hit, old) => `text-${TYPE[old]}`,
  );
  out = out.replace(
    new RegExp(
      `${BEFORE}--type-(${any(Object.keys(TYPE))})(?!\\w|-(?!-))`,
      "g",
    ),
    (hit, old) => `--text-${TYPE[old]}`,
  );
  return out.replace(STRINGS, fold);
}

function space(source) {
  const fib = `(${any(Object.keys(FIB))})`;
  return source
    .replace(
      new RegExp(`var\\(--spacing-fib-${fib}\\)`, "g"),
      (hit, n) => `--spacing(${FIB[n]})`,
    )
    .replace(/var\(--spacing-hair\)/g, `--spacing(${HAIR})`)
    .replace(
      new RegExp(`${BEFORE}(-?)([a-z][\\w-]*?)-fib-${fib}${AFTER}`, "g"),
      (hit, minus, util, n) => `${minus}${util}-${FIB[n]}`,
    )
    .replace(
      new RegExp(`${BEFORE}(-?)([a-z][\\w-]*?)-hair${AFTER}`, "g"),
      (hit, minus, util) => `${minus}${util}-${HAIR}`,
    )
    .replace(
      new RegExp(`${BEFORE}(${any(Object.keys(SPACE_CLASSES))})${AFTER}`, "g"),
      (hit) => SPACE_CLASSES[hit],
    )
    .replace(
      new RegExp(`${BEFORE}(${any(Object.keys(SPACE_VARS))})${AFTER}`, "g"),
      (hit) => SPACE_VARS[hit],
    );
}

const GROUPS = { colour, type, space };

/**
 * @param {string} source
 * @param {"colour" | "type" | "space"} group
 * @returns {string}
 */
export function rename(source, group) {
  return GROUPS[group](source);
}

// ---------------------------------------------------------------------- CLI

function files(root) {
  const found = [];
  const walk = (dir, only) => {
    for (const name of readdirSync(dir)) {
      const path = join(dir, name);
      if (statSync(path).isDirectory()) {
        if (!only) walk(path, only);
      } else if (only ? only.test(name) : /\.(ts|tsx|css)$/.test(name)) {
        found.push(path);
      }
    }
  };
  walk(join(root, "src"));
  walk(join(root, "tests"), /\.test\.ts$/);
  return found.filter((path) => !SKIP.test(relative(root, path)));
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(process.argv[1]).href
) {
  const [group, ...flags] = process.argv.slice(2);
  if (!(group in GROUPS)) {
    console.error("usage: rename-tokens.mjs <colour|type|space> [--check]");
    process.exit(2);
  }
  const root = join(fileURLToPath(import.meta.url), "../..");
  const check = flags.includes("--check");
  const changed = [];
  for (const path of files(root)) {
    const before = readFileSync(path, "utf8");
    let after;
    try {
      after = rename(before, group);
    } catch (error) {
      console.error(`${relative(root, path)}: ${error.message}`);
      process.exit(1);
    }
    if (after === before) continue;
    changed.push(relative(root, path));
    if (!check) writeFileSync(path, after);
  }
  for (const path of changed) console.log(path);
  if (check && changed.length > 0) process.exit(1);
}
