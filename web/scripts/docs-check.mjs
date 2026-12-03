import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";

const root = process.cwd();
const docs = join(root, "docs/design");
const EXT = ["", ".ts", ".tsx", ".css", ".mjs", "/index.ts", "/index.tsx"];
const BASES = [
  "",
  "src/",
  "src/design/",
  "src/motion/",
  "src/design/components/",
  "src/motion/choreography/",
];

const looksLikePath = (t) =>
  /^@\/[\w/.-]+$/.test(t) ||
  /^(src|docs|scripts|public)\/[\w/.[\]<>*-]+$/.test(t) ||
  /^[\w.-]+(\/[\w.-]+)*\.(ts|tsx|css|mjs|md|woff2|json)$/.test(t) ||
  /^[\w-]+\/[\w/.-]+$/.test(t);

const skip = (t) =>
  /[<*[]/.test(t) ||
  /^(robinwongm|platform|next|guffin)\//.test(t) ||
  t.startsWith("@omerdlw/") ||
  /^\d/.test(t) ||
  t.startsWith("--") ||
  /\/\d+$/.test(t) ||
  /^(text|bg|ring|rounded|h|size|type|z|from)-/.test(t);

const names = new Set();
(function walk(dir) {
  for (const entry of readdirSync(join(root, dir))) {
    const rel = `${dir}/${entry}`;
    if (statSync(join(root, rel)).isDirectory()) walk(rel);
    else names.add(entry);
  }
})("src");

function exists(token) {
  if (!token.includes("/"))
    return names.has(token) || existsSync(join(root, token));
  const path = token.startsWith("@/") ? `src/${token.slice(2)}` : token;
  const bases = /^(src|docs)\//.test(path) ? [""] : BASES;
  return bases.some((base) =>
    EXT.some((ext) => existsSync(join(root, base + path + ext))),
  );
}

const FRAMEWORK = "@omerdlw/base-framework";
const frameworkExports = JSON.parse(
  readFileSync(join(root, "node_modules", FRAMEWORK, "package.json"), "utf8"),
).exports;

const firstFile = (base) =>
  [...EXT, ".d.ts"]
    .map((ext) => base + ext)
    .find((path) => existsSync(path) && statSync(path).isFile());

function moduleFile(specifier) {
  if (specifier.startsWith(`${FRAMEWORK}/`)) {
    const types =
      frameworkExports[`.${specifier.slice(FRAMEWORK.length)}`]?.types;
    return types ? join(root, "node_modules", FRAMEWORK, types) : null;
  }
  return firstFile(join(root, "src", specifier.slice(2))) ?? null;
}

function moduleSource(file, seen = new Set()) {
  if (seen.has(file)) return "";
  seen.add(file);
  const source = readFileSync(file, "utf8");
  let all = source;
  for (const [, from] of source.matchAll(/export \* from "(\.[^"]+)"/g)) {
    const base = join(dirname(file), from.replace(/\.js$/, ""));
    const next = firstFile(base);
    if (next) all += `\n${moduleSource(next, seen)}`;
  }
  return all;
}

const exported = (source, name) =>
  new RegExp(
    `export\\s+(?:declare\\s+)?(?:async\\s+)?(?:const|let|function|class|interface|type|enum)\\s+${name}\\b|export\\s*(?:type\\s*)?\\{[^}]*\\b${name}\\b[^}]*\\}`,
  ).test(source);

function checkImports(code) {
  const out = [];
  for (const [, names, specifier] of code.matchAll(
    /import\s+(?:type\s+)?\{([^}]*)\}\s+from\s+"((?:@\/|@omerdlw\/base-framework\/)[^"]+)"/g,
  )) {
    const file = moduleFile(specifier);
    if (!file) {
      out.push(`${specifier} does not exist`);
      continue;
    }
    const source = moduleSource(file);
    for (const raw of names.split(",")) {
      const name = raw
        .replace(/^\s*type\s+/, "")
        .split(/\s+as\s+/)[0]
        .trim();
      if (name && !exported(source, name))
        out.push(`${name} is not exported by ${specifier}`);
    }
  }
  return out;
}

const problems = [];
let checked = 0;
const DOCS = [
  ...readdirSync(docs)
    .filter((f) => f.endsWith(".md"))
    .sort()
    .map((f) => `docs/design/${f}`),
  "docs/framework.md",
];
for (const path of DOCS) {
  const file = path.replace(/^docs\/(design\/)?/, "");
  const lines = readFileSync(join(root, path), "utf8").split("\n");
  const sections = new Map();
  let fence = false;
  let code = [];
  let opened = 0;
  lines.forEach((line, i) => {
    const at = `${file}:${i + 1}`;
    if (line.startsWith("```")) {
      if (fence)
        for (const problem of checkImports(code.join("\n")))
          problems.push(`${file}:${opened}  ${problem}`);
      fence = !fence;
      code = [];
      opened = i + 1;
      return;
    }
    if (fence) code.push(line);
    const heading = !fence && line.match(/^#{2,4} (\d+(?:\.\d+)+)\s/);
    if (heading) {
      const seen = sections.get(heading[1]);
      if (seen)
        problems.push(`${at}  section ${heading[1]} also at line ${seen}`);
      else sections.set(heading[1], i + 1);
    }
    const tokens = fence
      ? [
          ...line.matchAll(
            /(?:^|\s)((?:src\/)?[\w./-]+\.(?:ts|tsx|css))(?=\s|,|$)/g,
          ),
        ]
      : [...line.matchAll(/`([^`\s]+)`/g)];
    for (const match of tokens) {
      const token = match[1].replace(/[),.;:]+$/, "").replace(/^\(/, "");
      if (!looksLikePath(token) || skip(token)) continue;
      checked++;
      if (!exists(token)) problems.push(`${at}  ${token} does not exist`);
    }
  });
}

if (problems.length) {
  console.error(`docs:check: ${problems.length} problem(s) in the docs`);
  for (const problem of problems) console.error(`  ${problem}`);
  process.exit(1);
}
console.log(`docs:check: ${checked} paths, all sections unique`);
