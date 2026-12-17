#!/usr/bin/env node
/*
 * Writes what the token tables generate (src/design/tokens/generate.ts): the
 * derived stylesheets and the doc tables between `<!-- tokens:name -->`
 * markers. The 6.1 stage table reads docs/design/manifest.json, which the
 * design test keeps (`npm run manifest`).
 *
 *   npm run tokens            write every output
 *   node scripts/tokens.mjs --check   fail if any output is stale (npm test)
 */
import { readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import * as prettier from "prettier";
import { runnerImport } from "vite";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const src = join(root, "src");
const check = process.argv.includes("--check");

const { module: generate } = await runnerImport(
  join(src, "design/tokens/generate.ts"),
  { configFile: false, logLevel: "silent", resolve: { alias: { "@": src } } },
);

const read = (path) => readFileSync(join(root, path), "utf8");
const format = async (path, text) =>
  prettier.format(text, {
    ...(await prettier.resolveConfig(join(root, path))),
    filepath: join(root, path),
  });

const outputs = new Map();

for (const [path, css] of Object.entries(generate.STYLESHEETS))
  outputs.set(path, await format(path, css()));

/* Write, or report what is stale. */
const stale = [];
for (const [path, text] of outputs) {
  let current = "";
  try {
    current = read(path);
  } catch {}
  if (current === text) continue;
  stale.push(path);
  if (!check) writeFileSync(join(root, path), text);
}

if (check && stale.length) {
  console.error(
    `tokens: ${stale.length} generated file(s) are stale; run \`npm run tokens\`:\n` +
      stale.map((path) => `  ${path}`).join("\n"),
  );
  process.exit(1);
}
console.log(
  check
    ? `tokens: ${outputs.size} outputs fresh`
    : `tokens: ${stale.length} of ${outputs.size} outputs written`,
);
