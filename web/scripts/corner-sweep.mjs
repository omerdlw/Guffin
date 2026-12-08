// Lists call sites that a continuous corner cannot serve as-is:
//   small   a box shorter than 2p (p = (1 + xi) * r) on a side
//   inline  a pixel borderRadius in a style prop, which bypasses the clip
//   layers  an element that already uses both ::before and ::after
// `--strict` exits non-zero while anything is listed.
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const XI = 0.528;
const root = process.cwd();
const strict = process.argv.includes("--strict");
const css = readFileSync(
  join(root, "src/design/styles/tokens/shape.css"),
  "utf8",
);
const RADIUS = Object.fromEntries(
  [...css.matchAll(/--radius-([a-z]+): (\d+)px;/g)].map((m) => [
    m[1],
    Number(m[2]),
  ]),
);
const CONTROL = { xs: 24, sm: 32, chrome: 36, md: 40, lg: 48 };

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (/\.tsx$/.test(name)) out.push(path);
  }
  return out;
}

const px = (token) => {
  const n = token.match(/^(?:size|h|w|min-h|min-w)-(.+)$/);
  if (!n) return null;
  const v = n[1];
  if (/^\d+(\.\d+)?$/.test(v)) return Number(v) * 4;
  const c = v.match(/^control-([a-z]+)$/);
  if (c && CONTROL[c[1]]) return CONTROL[c[1]];
  const b = v.match(/^\[(\d+)px\]$/);
  return b ? Number(b[1]) : null;
};

const found = { small: [], inline: [], layers: [] };
for (const file of walk(join(root, "src"))) {
  const rel = relative(root, file);
  const text = readFileSync(file, "utf8");
  for (const m of text.matchAll(/(["'`])((?:\\.|(?!\1)[^\\])*?)\1/gs)) {
    const str = m[2];
    const line = text.slice(0, m.index).split("\n").length;
    const r = str.match(
      /(?:^|\s)rounded-(?:(?:tl|tr|bl|br|t|b|l|r)-)?(mark|thumb|inset|tile|card|panel|sheet|shell)(?:\s|$)/,
    );
    if (r) {
      const reach = (1 + XI) * RADIUS[r[1]];
      const sizes = str
        .split(/\s+/)
        .map(px)
        .filter((n) => n !== null && n > 0);
      if (sizes.length && Math.min(...sizes) < 2 * reach)
        found.small.push(
          `${rel}:${line} rounded-${r[1]} on ${Math.min(...sizes)}px (< ${2 * reach})`,
        );
      const rim = /(?:^|\s)(?:liquid|liquid-control|rim)(?:\s|$)/.test(str);
      const own = ["before", "after"].filter((p) =>
        new RegExp(`(?:^|[\\s:])${p}:`).test(str),
      );
      if (own.length === 2 || (rim && own.length))
        found.layers.push(
          `${rel}:${line} rounded-${r[1]} uses ${own.join(" and ")}${rim ? " on a rim host" : ""}`,
        );
    }
  }
  for (const m of text.matchAll(/borderRadius:\s*([^,}\n]+)/g))
    found.inline.push(
      `${rel}:${text.slice(0, m.index).split("\n").length} borderRadius: ${m[1].trim()}`,
    );
}

for (const [kind, list] of Object.entries(found)) {
  console.log(`\n${kind} (${list.length})`);
  for (const l of list) console.log(`  ${l}`);
}
const total = Object.values(found).reduce((n, l) => n + l.length, 0);
if (strict && total) process.exit(1);
