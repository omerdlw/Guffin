import { readdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { dirname, extname, join, relative } from "node:path";
import { __unstable__loadDesignSystem } from "@tailwindcss/node";
import { Scanner } from "@tailwindcss/oxide";

const root = process.cwd();
const ENTRY = join(root, "src/app/globals.css");
const FILES = /\.(ts|tsx|css|mjs)$/;
const REM = 16;

const SKIP =
  /^src\/(discover|screen|social)\/[^/]+\/theme\.tsx$|^src\/app\/\(legal\)\/_content\/theme\.tsx$|^src\/motion\/choreography\//;

const fix = process.argv.includes("--fix");

function walk(dir, out = []) {
  for (const entry of readdirSync(dir)) {
    const path = join(dir, entry);
    if (statSync(path).isDirectory()) walk(path, out);
    else if (FILES.test(entry)) out.push(path);
  }
  return out;
}

const design = await __unstable__loadDesignSystem(readFileSync(ENTRY, "utf8"), {
  base: dirname(ENTRY),
});
const scanner = new Scanner({});
const memo = new Map();

function canonical(candidate) {
  if (memo.has(candidate)) return memo.get(candidate);
  let result = null;
  if (design.candidatesToCss([candidate])[0] !== null) {
    const [next] = design.canonicalizeCandidates([candidate], { rem: REM });
    if (next && next !== candidate) result = next;
  }
  memo.set(candidate, result);
  return result;
}

let hits = 0;
for (const path of walk(join(root, "src"))) {
  if (SKIP.test(relative(root, path))) continue;
  const bytes = readFileSync(path);
  const css = path.endsWith(".css");
  const found = scanner.getCandidatesWithPositions({
    content: bytes.toString("utf8"),
    extension: extname(path).slice(1),
  });
  const edits = [];
  for (const { candidate, position } of found) {
    const next = canonical(candidate);
    if (!next) continue;
    const size = Buffer.byteLength(candidate);
    if (css) {
      const start = bytes.lastIndexOf(10, position) + 1;
      const line = bytes.subarray(start, position).toString();
      if (!/@apply\b/.test(line)) continue;
    }
    if (bytes.subarray(position, position + size).toString() !== candidate)
      continue;
    // `follow: { of: ["flex-grow"] }` names a CSS property, not a class.
    const from = bytes.lastIndexOf(10, position) + 1;
    if (/\bof:\s*\[/.test(bytes.subarray(from, position).toString())) continue;
    edits.push({ position, size, candidate, next });
  }
  if (!edits.length) continue;
  hits += edits.length;
  const file = relative(root, path);
  if (!fix) {
    for (const { position, candidate, next } of edits) {
      const line = bytes.subarray(0, position).toString().split("\n").length;
      console.error(`  ${file}:${line}  ${candidate} → ${next}`);
    }
    continue;
  }
  let out = bytes;
  for (const { position, size, next } of edits.sort(
    (a, b) => b.position - a.position,
  )) {
    out = Buffer.concat([
      out.subarray(0, position),
      Buffer.from(next),
      out.subarray(position + size),
    ]);
  }
  writeFileSync(path, out);
  console.log(`  ${file}: ${edits.length}`);
}

if (hits && !fix) {
  console.error(
    `tailwind:canonical: ${hits} class(es) not in canonical form (npm run tailwind:fix)`,
  );
  process.exit(1);
}
console.log(
  fix
    ? `tailwind:canonical: rewrote ${hits} class(es)`
    : "tailwind:canonical: clean",
);
