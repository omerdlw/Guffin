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

/* Doc tables. */
const cellsOf = (line) =>
  line
    .split("|")
    .slice(1, -1)
    .map((cell) => cell.trim());

function render(name, table, current) {
  const open = `<!-- tokens:${name} -->`;
  const close = `<!-- /tokens:${name} -->`;
  const start = current.indexOf(open);
  const end = current.indexOf(close);
  if (start < 0 || end < start)
    throw new Error(`${table.doc}: no ${open} … ${close} block`);

  const kept = new Map(
    current
      .slice(start, end)
      .split("\n")
      .filter((line) => line.startsWith("|"))
      .slice(2)
      .map((line) => {
        const cells = cellsOf(line);
        return [cells[0], cells];
      }),
  );
  const width = table.header.length;
  const rows = table.rows.map(({ key, cells }) => {
    const before = kept.get(key) ?? [];
    return Array.from({ length: width }, (_, i) =>
      i === 0 ? key : (cells[i - 1] ?? before[i] ?? ""),
    );
  });
  const align = table.align ?? table.header.map(() => "left");
  const line = (cells) => `| ${cells.join(" | ")} |`;
  const body = [
    line(table.header),
    line(align.map((a) => (a === "right" ? "--:" : "---"))),
    ...rows.map(line),
  ].join("\n");
  return `${current.slice(0, start)}${open}\n\n${body}\n\n${current.slice(end)}`;
}

const manifest = JSON.parse(read("docs/design/manifest.json"));
const docs = new Map();
for (const [name, table] of Object.entries(generate.docTables(manifest)))
  docs.set(
    table.doc,
    render(name, table, docs.get(table.doc) ?? read(table.doc)),
  );
for (const [path, text] of docs) outputs.set(path, await format(path, text));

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
