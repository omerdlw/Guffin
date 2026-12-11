import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { type Rule, RuleTester } from "eslint";
import { describe, expect, it } from "vitest";
import guffin from "./../scripts/eslint-guffin.mjs";

RuleTester.describe = describe;
RuleTester.it = it;
RuleTester.itOnly = it.only;

const tester = new RuleTester({
  languageOptions: { ecmaVersion: "latest", sourceType: "module" },
});

const raw = (code: string, filename = "src/screen/x.tsx") => ({
  code,
  filename,
  errors: [{ messageId: "raw" }],
});

tester.run(
  "guffin/class-roles",
  guffin.rules["class-roles"] as Rule.RuleModule,
  {
    valid: [
      {
        code: `const a = "text-content-tertiary bg-fill rounded-card text-footnote";`,
      },
      { code: "const a = `ring-1 ring-border ${x} shadow-(--glass-shadow)`;" },
      { code: `const a = "glass glass-lens liquid-touch liquid-field";` },
      { code: `const a = "shadow-raised shadow-none";` },
      { code: `import { GLASS } from "@/design/liquid-glass.theme";` },
      { code: `import { mountGlass } from "@omerdlw/liquid-glass";` },
      { code: `const a = "shadow-none font-medium tracking-label";` },
      {
        code: `const a = "text-content ring-border bg-surface bg-surface-raised text-content-inverse";`,
      },
      {
        code: `const a = "text-footnote text-callout p-8 gap-3 max-w-measure";`,
      },
      {
        code: `const a = "primary page plate edge rule line glass ink the type of a role";`,
      },
      {
        code: `const a = { intent: "primary", tone: "chosen", type: "body" };`,
      },
      { code: `const a = "text-sm";`, filename: "src/server/x.ts" },
      {
        code: `const MARQUEE_SIZE = "text-[96px]";`,
        filename: "src/design/tokens/layout.ts",
      },
      {
        code: `const a = "w-[50%] h-[1lh] mx-[var(--radius-tile)] h-[0.72em]";`,
      },
      {
        code: `const a = "max-w-[32rem]";`,
        filename: "src/design/tokens/layout.ts",
      },
      { code: "const a = `${MASK_KEEP} ${shade(0.5)}`;" },
      {
        code: `const MASK_KEEP = "#000";`,
        filename: "src/design/tokens/colour.ts",
      },
    ],
    invalid: [
      ...[
        "liquid-lens",
        "[--liquid-tint:transparent]",
        "[--rim-key:red]",
        "shadow-(--lift)",
        "bg-(--glass-control)",
      ].map((name) => ({
        code: `const a = "${name}";`,
        filename: "src/design/tokens/tones.ts",
        errors: 1,
      })),
      raw(`const a = "bg-fill/[0.3]";`),
      raw(`const a = "shadow-lg";`),
      raw(`const a = "text-red-500";`),
      raw(`const a = "text-sm";`),
      raw("const a = `px-3 ${x} rounded-lg`;"),
      raw(`const a = "tracking-wide";`),
      raw(`const a = "bg-white";`),
      raw(`const a = "hover:underline";`),
      raw(`const a = "text-ink-body hover:text-ink";`),
      raw(`const a = "ring-edge bg-page";`),
      raw(`const a = "text-role-meta";`),
      raw(`const a = "type-meta";`),
      raw(`const a = "p-fib-3 max-w-prose tracking-tagline";`),
      raw(`const a = "max-w-[40ch]";`),
      raw("const a = `grid ${x} lg:grid-cols-[minmax(0,28rem)_1fr]`;"),
      raw(`const a = "[transition:opacity_1s]";`),
      raw(`const a = "linear-gradient(#000, transparent)";`),
      raw("const a = `rgb(0 0 0 / ${x})`;", "src/motion/x.tsx"),
    ],
  },
);

const BANNED: [RegExp, string][] = [
  [/["`]Could not /, 'say "Couldn\'t …"'],
  [/, try again["`]/, 'end a retryable failure with ". Please try again"'],
  [
    /((fail|toast|UserError)\(|error: )\s*["`]Invalid /,
    "say what to do, or use BAD_REQUEST",
  ],
  [/must be at (least|most)/, 'say "need at least" / "can be up to"'],
  [/(fail|toast|UserError)\(\s*["`][^"`]*—/, "no em dash in a message"],
  [/(fail|toast|UserError)\(\s*["`][^"`]*\.["`]/, "no full stop at the end"],
];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return sources(path);
    return /\.tsx?$/.test(name) ? [path] : [];
  });
}

describe("message voice", () => {
  it("every user-facing message follows it", () => {
    const found: string[] = [];
    for (const file of sources("src")) {
      readFileSync(file, "utf8")
        .split("\n")
        .forEach((line, index) => {
          for (const [pattern, fix] of BANNED) {
            if (pattern.test(line)) {
              found.push(`${file}:${index + 1}: ${fix}`);
            }
          }
        });
    }
    expect(found).toEqual([]);
  });
});
