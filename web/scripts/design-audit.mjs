import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { CLASS_ROLES, loopAllowed } from "./design-rules.mjs";

const root = process.cwd();
const SCRIPT = /\.(ts|tsx)$/;
const ANY = /\.(ts|tsx|css|js|mjs|json)$/;

// The generator writes the token stylesheets: their theme keys are the
// values these rules point everyone else to (eslint.config.mjs skips it too).
const GENERATOR = "src/design/tokens/generate.ts";

const AUDITS = [
  ...CLASS_ROLES.map((rule) => ({
    ...rule,
    files: rule.stylesheets ? ANY : SCRIPT,
    skip: (path) => path === GENERATOR,
  })),
  {
    name: "the animation library outside the engine (use @/motion/index)",
    pattern: /from "(motion(\/react)?|framer-motion)"/,
    files: SCRIPT,
    skip: (path) => path.startsWith("src/motion/"),
  },
  {
    name: "an animation loop of your own (allowed files: scripts/design-rules.mjs)",
    pattern: /requestAnimationFrame/,
    files: SCRIPT,
    skip: loopAllowed,
  },
];

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else out.push(relative(root, path));
  }
  return out;
}

const files = walk(join(root, "src")).map((path) => ({
  path,
  lines: readFileSync(join(root, path), "utf8").split("\n"),
}));

let failed = 0;
for (const audit of AUDITS) {
  const hits = [];
  for (const { path, lines } of files) {
    if (!audit.files.test(path)) continue;
    if (audit.under && !audit.under.test(path)) continue;
    if (audit.skip?.(path)) continue;
    lines.forEach((line, i) => {
      if (audit.pattern.test(line) && !audit.allow?.test(line))
        hits.push(`  ${path}:${i + 1}  ${line.trim().slice(0, 120)}`);
    });
  }
  if (!hits.length) continue;
  failed += hits.length;
  console.error(`${audit.name}:`);
  for (const hit of hits) console.error(hit);
}

if (failed) {
  console.error(`audit:design: ${failed} hit(s)`);
  process.exit(1);
}
console.log(
  `audit:design: ${AUDITS.length} audits, ${files.length} files, clean`,
);
