# Design Foundation Implementation Plan (phase 1 of 4)

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace Guffin's colour, type and spacing tokens with a smaller, standard-named set whose text passes WCAG AA on the page and on glass.

**Architecture:** Every token keeps one name, registered with Tailwind and valued once in `src/design/styles/themes/`. A tested codemod renames call sites group by group (colour, type, space), so each commit leaves one vocabulary. Values change only after the names have, in their own commit, so a visual change is never hidden inside a rename.

**Tech Stack:** Next 16.4, React 19.3, Tailwind 4.3.5, TypeScript 6, Vitest 5. No new dependency in this phase.

**Spec:** `docs/superpowers/specs/2026-12-10-design-system-rework-design.md`, sections 4, 5 and 6, and phase 1 of section 10.

## Who does what

The user chose: planning, analysis and review by Opus; code written by Sonnet. Implementer subagents run with `model: "sonnet"`, reviewers with `model: "opus"`. Steps marked **[controller]** belong to the main session.

## Global Constraints

- Work in place on branch `design-foundation`, cut from a clean `main`. Not a worktree: `node_modules/@omerdlw/liquid-glass` holds a hand-copied build that a fresh install would lose.
- Read the relevant guide in `node_modules/next/dist/docs/` before writing Next code (`AGENTS.md`).
- No `v2`, `new` or `next` in any file, token or component name.
- Radius does not change: `RADIUS`, `RADIUS_PITCH`, `--radius-*`, `nested()`.
- Do not edit `@omerdlw/base-framework`, `@omerdlw/liquid-glass`, the WebGL projector, `src/discover/top-100/tunnel.ts`, `mobile/` or `admin/`.
- Keyboard focus stays off in this phase: no `focus-visible`, no outlines. Phase 3 turns it on.
- `--liquid-*`, `--glass-*`, `--rim-*`, `--lit` and `--lift` keep their names until phase 2, except where a task names one.
- Docs in `docs/design` are held to the code by tests: change the chapter in the same commit as the value. Plain English, no history of what used to be.
- Prettier formats every file touched. Write classes in Tailwind's canonical form.
- Every commit message ends with `Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>`.

### Where this plan departs from the spec

| Spec                                              | Plan                                                                                   | Why                                                                                                                            |
| ------------------------------------------------- | -------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------ |
| 11 type steps                                     | 12: adds `text-figure` (40px, fixed)                                                   | 20 or so numerals and titles inside cards are set at a fixed 36 or 48px. A fluid step would grow them to 60px on a wide screen |
| `rated-off` becomes `content-quaternary`          | It becomes `fill-pressed` (15%, its value today)                                       | An unlit star must stay faint beside a lit one                                                                                 |
| Tertiary text on glass at L 0.79; glass tone 0.62 | Secondary 0.88, tertiary 0.80, quaternary 0.68; tone 0.50; fills on glass 6 / 10 / 14% | Text in a filled row inside glass measured 3.75:1 over a white picture; now every rank passes there too                        |
| Stronger edges on fields and switches             | Token defined here, applied in phase 3                                                 | `.liquid-control` overrides the ring today; phase 3 rebuilds those parts                                                       |
| `menu` heights folded into `scroll-*`             | One `menu` height kept                                                                 | It reads `--select-room`, which phase 3 replaces                                                                               |

## Review Focus

1. **A picture lit in a bright yellow or cyan.** Text must still pass; the sweep covers every hue, not the neutral page only (Task 1).
2. **A menu or modal opened over a white poster, in Safari too.** Text stays readable without the Chromium lens (Task 4).
3. **A name that is also an ordinary word** (`"page"`, `"rule"`, `"ink"`, `from "…/plate"`). The codemod must leave non-class text alone (Task 2).
4. **A visitor with a 20px browser text size.** Text grows and controls do not clip it (Task 5).
5. **Digits that change in place** (timers, counts, calendar). They must not jitter once small text stops being tabular by itself (Task 5).

## Names

This table is the codemod's content and the reference for every task.

### Colour

Utilities (`text- bg- ring- border- divide- from- via- to- fill- stroke- decoration- …`):

| Old                                                                               | New                                                |
| --------------------------------------------------------------------------------- | -------------------------------------------------- |
| `page`                                                                            | `surface`                                          |
| `plate` / `glass`                                                                 | `surface-raised` / `surface-overlay`               |
| `veil`, `dim`                                                                     | `scrim`                                            |
| `fill`, `fill-hover`                                                              | unchanged                                          |
| `fill-lift` / `fill-active`                                                       | `fill-hover` / `fill-pressed`                      |
| `ink`, `ink-lead`, `ink-plain`, `role-title`, `role-name`, `role-quote`           | `content`                                          |
| `ink-body`, `role-copy`, `role-action`                                            | `content-secondary`                                |
| `ink-muted`, `role-figure`, `role-meta`, `role-handle`, `role-note`, `role-label` | `content-tertiary`                                 |
| `ink-faint`, `role-mark`                                                          | `content-quaternary`                               |
| `on-primary`, `on-accent`                                                         | `content-inverse`                                  |
| `edge`, `rule`                                                                    | `border`                                           |
| `edge-hover`, `line`                                                              | `border-strong`                                    |
| `edge-focus` behind a `hover:` variant                                            | `border-strong`                                    |
| `edge-focus` anywhere else                                                        | `border-control`                                   |
| `grade`                                                                           | `accent`                                           |
| `chosen` / `chosen-hover`                                                         | `accent-fill` / `accent-fill-hover`                |
| `chosen-edge`, `chosen-edge-hover`                                                | `accent-border`                                    |
| `chosen-ink`                                                                      | `accent-content`                                   |
| `heat-1` / `-2` / `-3` / `-4`                                                     | `accent/25` / `accent/40` / `accent/60` / `accent` |
| `primary` / `primary-hover`                                                       | `action` / `action-hover`                          |
| `rated-off`                                                                       | `fill-pressed`                                     |
| `danger`, `watched`, `listed`, `liked`, `rated`                                   | unchanged                                          |

An opacity suffix is carried over (`text-ink-plain/80` becomes `text-content/80`). Component props (`intent="primary"`, `intent="chosen"`) are not classes and do not change in this phase.

Raw variables follow the same table as `--color-<new>`: `var(--ink)` becomes `var(--color-content)`, `var(--page)` becomes `var(--color-surface)`.

### Type

| Old                           | New                           |
| ----------------------------- | ----------------------------- |
| `type-micro`, `type-label`    | `text-caption`                |
| `type-meta`                   | `text-footnote`               |
| `type-control`, `type-body`   | `text-body`                   |
| `type-copy`, `type-base`      | `text-callout`                |
| `type-prose`                  | `text-reading`                |
| `type-title` / `type-heading` | `text-title` / `text-heading` |

Display classes are replaced per class string, as a set:

| The string holds             | New               |
| ---------------------------- | ----------------- |
| `xs`; `sm`; `xs sm:sm`       | `text-figure`     |
| `xs sm:sm lg:md`; `sm sm:md` | `text-display-sm` |
| `sm sm:md lg:lg`; `md sm:lg` | `text-display-md` |
| `md sm:lg lg:xl`; `md sm:xl` | `text-display-lg` |
| `lg sm:xl lg:2xl`            | `text-display-xl` |

Two steps that fold into one after renaming (`text-callout sm:text-callout`) collapse to one class.

### Space

| Old                                            | New                                    |
| ---------------------------------------------- | -------------------------------------- |
| `fib-1` … `fib-7`                              | `1`, `2`, `3`, `5`, `8`, `14`, `22`    |
| `hair`                                         | `0.75`                                 |
| `max-w-article`, `-prose`, `-legal`            | `max-w-measure`                        |
| `max-w-copy`, `-quote`, `-synopsis`            | `max-w-measure-narrow`                 |
| `max-h-scroll-xs`, `-sm`, `-md` / `-lg`, `-xl` | `max-h-scroll-sm` / `max-h-scroll-lg`  |
| `max-h-menu-tall`                              | `max-h-menu`                           |
| `tracking-tagline` / `tracking-slate`          | `tracking-label` / `tracking-[0.32em]` |

---

### Task 0: Clear the ground [controller]

- [ ] **Step 1:** `git status --short` prints nothing but this plan and the spec. If the user's home and design work is still uncommitted, stop and ask. Never commit, stash or discard it unasked.
- [ ] **Step 2:** `git switch -c design-foundation`, then commit the spec and this plan: `docs(design): foundation spec and plan`.
- [ ] **Step 3:** Record the baseline: `npm test`, `npm run typecheck`, `npm run lint`, `npm run audit:design`, `npm run build`. On 2026-12-11 it was 2 stale snapshots failing, types clean, 15 lint errors, 2 audit hits (`scrim.tsx`); the build was not run. A task passes when it adds nothing to these.
- [ ] **Step 4:** Read the two stale snapshot diffs (`themes.json`, one other). If they only record a change already committed on `main`, run `npx vitest run tests/design.test.ts -u` and commit `test(design): refresh stale snapshots`. The suite is green from here on.
- [ ] **Step 5:** Start the dev server and save screenshots at 1440 and 390 wide to the scratchpad's `before/`: home, a film, a person, a profile, search with results, one dock surface, one open select over a bright poster.

### Task 1: Solve contrast for WCAG

**Files:**

- Modify: `src/design/tokens/colour.ts`
- Test: `tests/contrast.test.ts` (create)

**Interfaces:**

- Consumes: `oklch`, `over`, `warmed`, `lch`, `Rgb` from `colour.ts`.
- Produces, all exported from `@/design/tokens/colour`:
  - `ratio(a: Rgb, b: Rgb): number`: the WCAG 2 contrast ratio, order-free.
  - `type ContentRank = "content" | "content-secondary" | "content-tertiary" | "content-quaternary"`
  - `CONTENT: Record<ContentRank, { lightness: number; gain: number; cap: number }>`
  - `CONTENT_ON_GLASS`: the same shape, for every rank but `content`.
  - `contentOn(rank: ContentRank, page: Rgb, context?: "page" | "glass"): Rgb`
  - `pageGrounds(): Generator<Rgb>`: for hue 0 to 355 in steps of 5: `oklch(0.14, 0.065, h)`, `oklch(0.18, 0.065, h)`, and the lit top `oklch(0.29, 0.06, h)`.
  - `glassGround(page: Rgb, scene?: Rgb): Rgb`: `scene` (default white) times `GLASS_TONE` in sRGB, under `page` at `GLASS_TINT` opacity.
  - `GLASS_TINT = 0.6`, `GLASS_TONE = 0.5`, `GLASS_CHROMA = 0.382`, `GLASS_FILL = 0.06`

| Rank                 | lightness |  gain |   cap | on glass |
| -------------------- | --------: | ----: | ----: | -------: |
| `content`            |         1 | 0.382 | 0.015 |     same |
| `content-secondary`  |     0.842 |     2 | 0.055 |     0.88 |
| `content-tertiary`   |      0.72 | 2.618 |  0.07 |     0.80 |
| `content-quaternary` |      0.58 | 2.618 |  0.07 |     0.68 |

The old ink exports stay until Task 3 removes them.

- [ ] **Step 1: Write the failing tests**

```ts
const WHITE = [1, 1, 1] as const;
const NEEDS = {
  content: { page: 7, glass: 7 },
  "content-secondary": { page: 7, glass: 4.5 },
  "content-tertiary": { page: 4.5, glass: 4.5 },
  "content-quaternary": { page: 3, glass: 3 },
} as const;

test("ratio matches WCAG's own anchors", () => {
  expect(ratio([0, 0, 0], WHITE)).toBeCloseTo(21, 5);
  expect(ratio(hexRgb("#767676"), WHITE)).toBeCloseTo(4.54, 2);
  expect(ratio(WHITE, hexRgb("#767676"))).toBeCloseTo(4.54, 2);
});

test.each(RANKS)("%s reads on every page a picture can give", (rank) => {
  for (const ground of pageGrounds())
    expect(ratio(contentOn(rank, ground), ground)).toBeGreaterThanOrEqual(
      NEEDS[rank].page,
    );
});

test("tertiary also reads on a resting fill", () => {
  for (const ground of pageGrounds())
    expect(
      ratio(contentOn("content-tertiary", ground), over(WHITE, 0.05, ground)),
    ).toBeGreaterThanOrEqual(4.5);
});

test.each(RANKS)("%s reads on glass over a white picture", (rank) => {
  for (const page of darkPages())
    // the L 0.14 and 0.18 grounds, every hue
    expect(
      ratio(contentOn(rank, page, "glass"), glassGround(page)),
    ).toBeGreaterThanOrEqual(NEEDS[rank].glass);
});

test("the ranks never cross", () => {
  for (const ground of pageGrounds()) {
    const r = RANKS.map((rank) => ratio(contentOn(rank, ground), ground));
    expect([...r].sort((a, b) => b - a)).toEqual(r);
  }
});
```

- [ ] **Step 2:** `npx vitest run tests/contrast.test.ts`. Expected: fails, `ratio` is not exported.
- [ ] **Step 3:** Implement. Luminance uses the file's `toLinear`. If a ratio misses, stop and report the rank, hue and ratio; do not change a lightness or a need.
- [ ] **Step 4:** The same command passes; `npm run typecheck` is clean.
- [ ] **Step 5:** Commit `feat(design): solve text contrast for WCAG on page and glass`.

### Task 2: The codemod

**Files:**

- Create: `scripts/rename-tokens.mjs`, `tests/rename-tokens.test.ts`

**Interfaces:**

- Produces: `rename(source: string, group: "colour" | "type" | "space"): string` and `node scripts/rename-tokens.mjs <group> [--check]`. It rewrites `.ts`, `.tsx` and `.css` under `src/`, and `tests/*.test.ts`, except `src/design/styles/tokens/`, `src/design/styles/themes/`, `src/design/styles/type.css`, `src/design/tokens/colour.ts`, `src/design/tokens/type.ts` and its own test. `--check` writes nothing and exits 1 if anything would change.

Rules: the Names tables above, as data. A class matches only as `(?<![\w-])<utility>-<old>(?![\w-])`, longest old name first, with any variant prefix and `/opacity` suffix kept. A raw variable matches as `--<old>(?![\w-])`. The display rule works on one string literal at a time.

- [ ] **Step 1: Write the failing tests**

```ts
test.each([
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
])("colour: %s", (from, to) => expect(rename(from, "colour")).toBe(to));

test.each([
  'intent="primary"',
  'aria-current={on ? "page" : undefined}',
  'parts: ["rule", "cover"]',
  'import x from "./plate"',
  "const ink = line(page)",
])("colour leaves %s alone", (code) =>
  expect(rename(code, "colour")).toBe(code),
);

test.each([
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
])("type: %s", (from, to) => expect(rename(from, "type")).toBe(to));

test.each([
  [
    "gap-fib-5 -mt-fib-3 not-first:pt-fib-7 size-hair",
    "gap-8 -mt-3 not-first:pt-22 size-0.75",
  ],
  ["max-w-article max-h-scroll-md", "max-w-measure max-h-scroll-sm"],
  ["var(--spacing-fib-5)", "--spacing(8)"],
])("space: %s", (from, to) => expect(rename(from, "space")).toBe(to));

test.each(["colour", "type", "space"] as const)("%s is idempotent", (group) => {
  const once = rename(SAMPLE, group); // every left-hand side above, joined
  expect(rename(once, group)).toBe(once);
});
```

- [ ] **Step 2:** `npx vitest run tests/rename-tokens.test.ts`. Expected: fails, module not found.
- [ ] **Step 3:** Implement. Run no group over `src` yet.
- [ ] **Step 4:** Tests pass.
- [ ] **Step 5:** Commit `chore(design): codemod for token names`.

### Task 3: Rename the colours

Names only. Any value that moves here is listed in Step 3.

**Files:**

- Rewrite: `src/design/styles/tokens/colour.css`; `src/design/styles/themes/{page,surfaces,grade,palette,ink,contexts}.css` (rename `ink.css` to `content.css`, `grade.css` to `accent.css`)
- Modify: `src/design/styles/themes/glass.css` (variable names only), `src/design/tokens/{colour,tones,index}.ts`, `src/design/liquid-glass.theme.ts`, `src/design/styles/{base,loading,interaction,liquid,cinema,tip}.css`, `scripts/design-rules.mjs` messages, every file the codemod touches
- Modify: `tests/design.test.ts`, snapshots, `docs/design/{README,01-working,03-colour,05-shape,07-interaction,08-components,09-glass,11-mistakes-checklist}.md`, `manifest.json`

**Interfaces:**

- Produces 28 colour tokens: `surface`, `surface-raised`, `surface-overlay`, `scrim`, `fill`, `fill-hover`, `fill-pressed`, `content`, `content-secondary`, `content-tertiary`, `content-quaternary`, `content-inverse`, `border`, `border-strong`, `border-control`, `accent`, `accent-fill`, `accent-fill-hover`, `accent-border`, `accent-content`, `action`, `action-hover`, `danger`, `watched`, `listed`, `liked`, `rated`, `focus`.
- Removes from `colour.ts`: `INK_STEPS`, `INK_TONES`, `InkStep`, `InkTone`, `inkOn`, `TEXT_ROLES`, `InkMap`, `inkVar`, `inkRules`, `HEAT`. `stage.tsx` loses `StageInk`, `inkCss` and the `ink` option, and `home/theme.tsx` its `ink` block.

- [ ] **Step 1: Write the failing test** in `tests/design.test.ts`

```ts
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

test("no retired colour name is left in src", () => {
  expect(
    spawnSync("node", ["scripts/rename-tokens.mjs", "colour", "--check"])
      .status,
  ).toBe(0);
});
```

- [ ] **Step 2:** Run it. Expected: both fail.
- [ ] **Step 3:** Write the tokens. Register with `@theme reference inline { --color-content: var(--color-content); … }` after `@theme { --color-*: initial; }`; checked on 4.3.5: utilities emit `var(--color-content)` with no mirror and no fallback. Each value is today's, under its new name, except:
  - `scrim`: surface at 45% (was 46% and 30%).
  - `surface-overlay`: page-ink 8% in surface (was 4%); it also takes over the solid skeleton.
  - `accent-border`: today's `chosen-edge`.
  - `border-control`: page-ink 35%.
  - `focus`: `color-mix(in oklab, var(--color-accent) 35%, white)`. Nothing uses it until phase 3.
  - `--skeleton` becomes `fill-hover`, `--skeleton-soft` becomes `fill`, inside `loading.css`.
  - Text ranks keep today's lightness (0.842, 0.669, 0.506). Task 4 moves them.
- [ ] **Step 4:** Rename the page's light to private names, formulas unchanged: `--page-ink` `--_light-white`, `--page-warm` `--_light-ground`, `--page-tint` `--_light-tint`, `--page-top/middle/foot` `--_light-fall-top/-middle/-foot`, `--page-fall` `--_light-fall`, `--page-vibrant` `--_light-vivid`, `--glow` `--_light-glow`, `--presence-lit` `--_light-presence`, `--lit-share` `--_light-share`, `--light` `--_light-key`, `--light-top` `--_light-key-top`, `--light-left` and `-right` (equal) `--_light-key-side`, `--page-light` `--_light-pool`, `--ink-ground` `--_content-ground`. Delete `--ink-rgb` (write `255 255 255`), `--rated-off-glass`, `--sheen-primary`, `--selection` (inline in `cinema.css`), the three `--font-weight-*` (Tailwind's defaults are the same), and `--liquid-tint-lit`.
- [ ] **Step 5:** `node scripts/rename-tokens.mjs colour`, then by hand:
  - `reviews/feed.tsx:198` and `account/overview.tsx:143` set `[--rated-off:…]` so stars over a poster stay visible. Give the star components in `reviews/rating.tsx` an `offClassName` prop, default `bg-fill-pressed`, and pass `bg-content/30` there.
  - `GLASS.vars.paper` becomes `--color-surface`; `glare()` becomes `rgb(255 255 255 / a)`.
  - `home/scrim.tsx` keeps its own `--scrim-*` variables.
  - Where rest and hover now name the same border (`tones.ts` outline and chosen, `overview.tsx:98`, `lists/form.surface.tsx:112`), drop the hover class; text or fill still answers. `reviews/editor.surface.tsx:92` has no other answer: give it `hover:bg-fill`.
- [ ] **Step 6:** Prove the rename changed nothing else. For each file in `tests/__snapshots__/classes` and `render`, `rename(git show HEAD:<file>, "colour")` must equal the regenerated file. List every line that differs and why in the report.
- [ ] **Step 7:** Rewrite the parts of `tests/design.test.ts` that read old names (`ink`, `surfaces`, `heat`, `the grade`, `ink` table); drop `heat` and the text-role tests. Rename in the docs; chapter 3's "Text roles" section becomes a short table of the four ranks and what each is for.
- [ ] **Step 8:** `npm run manifest`, `npm test`, `npm run typecheck`, `npm run lint`, `npm run audit:design`: nothing beyond the baseline.
- [ ] **Step 9 [controller]:** Screenshots against `before/`. Only skeletons, modal veils and dividers may differ.
- [ ] **Step 10:** Commit `refactor(design): standard colour names, one per value`.

### Task 4: Re-value the colours and add contexts

**Files:**

- Modify: `src/design/styles/themes/{content,contexts,glass,surfaces}.css`, `src/design/tokens/tones.ts`, `src/discover/home/{reel,reviews}.tsx`
- Modify: `tests/design.test.ts`, `docs/design/{02-principles,03-colour,09-glass}.md`, `manifest.json`

**Interfaces:**

- Consumes: `CONTENT`, `CONTENT_ON_GLASS`, `GLASS_TINT`, `GLASS_TONE` (Task 1).
- Produces: the class `on-media`, and the glass context, which needs no class: it is `:is(.dock-root, .liquid)`.

|                                   | Page         | Glass                        | `on-media`            | `prefers-contrast: more` |
| --------------------------------- | ------------ | ---------------------------- | --------------------- | ------------------------ |
| `content-secondary` L             | 0.842        | 0.88                         | page's                | page's                   |
| `content-tertiary` L              | 0.72         | 0.80                         | = `content-secondary` | = `content-secondary`    |
| `content-quaternary` L            | 0.58         | 0.68                         | = page's tertiary     | = page's tertiary        |
| `fill` / `-hover` / `-pressed`    | 5 / 10 / 15% | 6 / 10 / 14% of `--well-lit` | 10 / 15 / 20%         | page's                   |
| `border` / `-strong` / `-control` | 6 / 11 / 35% | 8 / 12 / 35%                 | page's                | 35 / 35 / 50%            |
| `--_content-ground` chroma        | × 1          | × 0.382                      | × 1                   | × 1                      |

- [ ] **Step 1: Write the failing tests** in `tests/design.test.ts`

```ts
test.each(Object.entries(CONTENT))(
  "--color-%s is CONTENT's lightness and tint",
  (rank, { lightness, gain, cap }) => {
    expect(FLAT_THEMES).toContain(
      `--color-${rank}: oklch(from var(--_content-ground) ${lightness} calc(min(c * ${gain}, ${cap})) h);`,
    );
  },
);
test.each(Object.entries(CONTENT_ON_GLASS))(
  "glass raises --color-%s",
  (rank, { lightness }) => {
    expect(valuesIn(":is(.dock-root, .liquid)")[`--color-${rank}`]).toContain(
      `var(--_content-ground) ${lightness} `,
    );
  },
);
test("the glass in CSS is the glass the contrast was solved on", () => {
  expect(FLAT_THEMES).toMatch(
    new RegExp(
      `--liquid-tint: color-mix\\(in oklab, [^;]* ${GLASS_TINT * 100}%, transparent\\)`,
    ),
  );
  expect(FLAT_THEMES).toContain(
    `--liquid-frost: blur(18px) saturate(1.9) brightness(${GLASS_TONE});`,
  );
  expect(FLAT_THEMES).toMatch(
    new RegExp(`--liquid-lens-tone: [^;]*brightness\\(${GLASS_TONE}\\)`),
  );
});
test("more contrast is honoured", () => {
  expect(THEMES).toContain("@media (prefers-contrast: more)");
});
```

- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Set the values. All four content ranks are redeclared in the glass context, because they are computed where they are declared. `--liquid-tint` 60%, `--liquid-tint-hover` 52% with page-ink 8%, `--liquid-tint-dock` 0.6, frost and lens brightness 0.5. Under more contrast `.liquid` takes `surface-overlay`. Contexts come last in `themes/index.css`.
- [ ] **Step 4:** Delete the six `--liquid-well*` colour variables (the shadow stays). `WELL` becomes `bg-fill ring-1 ring-border ring-inset shadow-(--liquid-well-shadow)`, `WELL_HOVER` becomes `hover:bg-fill-hover active:bg-fill-pressed`.
- [ ] **Step 5:** Put `on-media` on the parts that lost their rebinding: `eyebrow`, `meta`, `pick` in `home/reel.tsx` and `cover` in `home/reviews.tsx`.
- [ ] **Step 6:** Chapter 3 gets the elevation table from spec section 5, the contexts table above, and both contrast columns, held by a test that reads each ratio from `CONTENT`. Chapter 9's token table follows.
- [ ] **Step 7:** All checks at baseline or better; `npm run manifest`.
- [ ] **Step 8 [controller]:** In Chrome, read the computed colour of one tertiary line on a film page, in the dock and in an open select, and confirm each ratio. Compare glass with `before/` over a dark and a bright film.
- [ ] **Step 9:** Commit `feat(design): readable text on page and glass, contexts for glass and media`.

### Task 5: The type scale

**Files:**

- Rewrite: `src/design/tokens/type.ts`, `src/design/styles/tokens/type.css`. Delete: `src/design/styles/type.css` and its import
- Modify: `src/design/tokens/{recipe,layout,pages,tones}.ts`, `src/design/styles/{cast,tip}.css`, `scripts/design-rules.mjs` (message: use `text-caption … text-display-xl`), every file the codemod touches, `tests/design.test.ts`, snapshots, `docs/design/{README,04-type,05-shape,08-components,11-mistakes-checklist}.md`, `manifest.json`

**Interfaces:**

- Produces: `TYPE: Record<TypeStep, { size: string; line: string; tracking?: string; weight: number }>` and `typeTokens(): Record<string, string>` giving `--text-<step>`, `--text-<step>--line-height`, `--letter-spacing`, `--font-weight`. Removes `TYPE_STEPS`, `typeMetrics`, `tracking`.

| Step         | Size (rem)                                    | Line (rem)  | Tracking | Weight |
| ------------ | --------------------------------------------- | ----------- | -------- | -----: |
| `caption`    | 0.6875                                        | 1           | 0.013em  |    500 |
| `footnote`   | 0.75                                          | 1           | 0.008em  |    400 |
| `body`       | 0.875                                         | 1.25        | 0em      |    400 |
| `callout`    | 1                                             | 1.5         | -0.005em |    400 |
| `reading`    | 1; 1.0625 from 40rem                          | 1.625; 1.75 | -0.003em |    400 |
| `title`      | 1.125                                         | 1.5         | -0.009em |    600 |
| `heading`    | 1.5                                           | 1.875       | -0.014em |    600 |
| `figure`     | 2.5                                           | 1           | none     |    700 |
| `display-sm` | `clamp(2.25rem, -0.25rem + 6.25vw, 3.75rem)`  | 1           | none     |    700 |
| `display-md` | `clamp(3rem, 0.5rem + 6.25vw, 4.5rem)`        | 1           | none     |    700 |
| `display-lg` | `clamp(3.75rem, 9.375vw, 6rem)`               | 1           | none     |    700 |
| `display-xl` | `clamp(4.5rem, -1.3333rem + 14.5833vw, 8rem)` | 1           | none     |    700 |

Register with `@theme static` (CSS files read these variables). `reading` changes by overriding its variables on `:root` at 40rem. `tracking-label` becomes 0.08em.

- [ ] **Step 1: Write the failing tests**

```ts
test("styles/tokens declares exactly typeTokens()", () =>
  expect(declared("--text-")).toEqual(typeTokens()));
test("no text is set under 11px", () => {
  for (const { size } of Object.values(TYPE))
    expect(parseFloat(size.replace("clamp(", "")) * 16).toBeGreaterThanOrEqual(
      11,
    );
});
test("every size scales with the reader's setting", () => {
  for (const { size } of Object.values(TYPE)) expect(size).toMatch(/rem/);
});
test.each([
  ["display-sm", 36, 60],
  ["display-md", 48, 72],
  ["display-lg", 60, 96],
  ["display-xl", 72, 128],
] as const)("%s runs from %i at 640px to %i at 1024px", (step, low, high) => {
  expect(fluid(step, 640)).toBeCloseTo(low, 0); // evaluates the clamp at a viewport width
  expect(fluid(step, 1024)).toBeCloseTo(high, 0);
});
test("cn keeps a size and a colour apart", () => {
  expect(cn("text-body", "text-content")).toBe("text-body text-content");
  expect(cn("text-body", "text-caption")).toBe("text-caption");
});
test("no retired type name is left in src", () => {
  expect(
    spawnSync("node", ["scripts/rename-tokens.mjs", "type", "--check"]).status,
  ).toBe(0);
});
```

- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Write the tokens; in `recipe.ts` the `font-size` group lists the 12 `text-*` names; run `node scripts/rename-tokens.mjs type`; `HEADLINE_SIZES` becomes `["text-display-xl", "text-display-lg", "text-display-md", "text-display-sm"]`.
- [ ] **Step 4:** Remove weights a step now carries: `font-semibold` beside `text-title` or `text-heading`, `font-medium` beside `text-caption`, `font-bold` beside `text-display-*` or `text-figure`. Keep one that differs from the step's own.
- [ ] **Step 5:** Small text is no longer tabular by itself. Add `tabular-nums` where digits sit in a column or change in place: `diary/months.tsx`, `account/activity.tsx`, `pagination.tsx`, `follows/social-proof.tsx`, `detail/awards.tsx`, `person/strip.tsx`, `series/` progress and episode rows, the dock's media time and badge (`dock/theme.ts`), `home/films.tsx` ranks. List what was added in the report.
- [ ] **Step 6:** Skeletons copy the type classes of the page they stand for. Check that each page's `skeleton.tsx` uses the same step as its view.
- [ ] **Step 7:** Rewrite chapter 4 around the table above, held by the existing row test, reduced to size, line, tracking and weight. `npm run manifest`; all checks at baseline or better.
- [ ] **Step 8 [controller]:** Compare with `before/` at 390, 768 and 1440. Look for wrapped buttons (13px labels are now 14px), headlines cut or orphaned between 640 and 1024, and a page at a 20px browser text size.
- [ ] **Step 9:** Commit `feat(design): twelve type steps, fluid display sizes`.

### Task 6: Spacing, measures and control heights

**Files:**

- Modify: `src/design/styles/tokens/shape.css`, `src/design/tokens/{shape,recipe,index}.ts`, `src/design/styles/dock.css`, `src/design/dock/theme.ts`, `src/design/primitives/{button,carousel}.tsx`, `src/screen/person/cover.tsx`, `src/social/account/{notifications.surface,settings/passkeys,theme}.tsx`, every file the codemod touches, `tests/design.test.ts`, snapshots, `docs/design/{01-working,05-shape,11-mistakes-checklist}.md`, `manifest.json`

**Interfaces:**

- Produces: `--spacing-control-{xs,sm,md,lg}`, `--spacing-scroll-sm: min(52dvh, 24rem)`, `--spacing-scroll-lg: min(56dvh, 34rem)`, `--spacing-menu: min(20rem, var(--select-room))`, `--container-measure: 62ch`, `--container-measure-narrow: 44ch`; `SWELL_CLIP` exported from `@/design/tokens` (`"overflow-clip [overflow-clip-margin:5px]"`).
- Removes: `FIB_SPACING`, `HAIR`, `SWELL`, `CONTROL_PITCH.chrome`, `Button`'s `size="chrome"`, `--spacing-dock-shelf`, `--blur-wash`, `tracking-tagline`, `tracking-slate`.

- [ ] **Step 1: Write the failing tests**

```ts
test("the control ladder is 24, 32, 40, 48", () =>
  expect(CONTROL).toEqual({ xs: 24, sm: 32, md: 40, lg: 48 }));
test("two measures, two scroll heights, one menu height", () => {
  expect(Object.keys(declared("--container-"))).toEqual([
    "--container-measure",
    "--container-measure-narrow",
  ]);
  expect(Object.keys(declared("--spacing-scroll-"))).toEqual([
    "--spacing-scroll-sm",
    "--spacing-scroll-lg",
  ]);
});
test("no retired spacing name is left in src", () => {
  expect(
    spawnSync("node", ["scripts/rename-tokens.mjs", "space", "--check"]).status,
  ).toBe(0);
});
```

- [ ] **Step 2:** Run them. Expected: fail.
- [ ] **Step 3:** Change the tokens, run `node scripts/rename-tokens.mjs space`, then by hand:
  - `control-chrome` in `dock/theme.ts` becomes `size-9` and `h-9` through one constant `CHROME`, with a comment that 36px belongs to the dock and modal only.
  - The carousel's arrows, `cover.tsx`'s button and the four `size="chrome"` buttons become `md`. A row must not grow: if one does, use `sm` there and report it.
  - `account/theme.tsx:165` becomes `calc(100% - 3.5rem + 0.25rem + 3px)`, the same three parts under their new sizes.
  - `account/skeleton.tsx:110` passes `extra="2rem"`: the prop goes into a runtime `calc()`, where `--spacing()` does not exist.
  - The three `[overflow-clip-margin:var(--spacing-swell)]` use `SWELL_CLIP`; `dock.css` writes `6rem` for the shelf.
- [ ] **Step 4:** Update chapter 5's tables and the tests that read them. `npm run manifest`; all checks at baseline or better.
- [ ] **Step 5 [controller]:** Compare with `before/`. No block moves more than 2px per gap; the profile's drawer still lands flush.
- [ ] **Step 6:** Commit `refactor(design): one spacing grid, two measures`.

### Task 7: The specimen page

**Files:**

- Create: `src/design/specimen.tsx` (client component, `export function Specimen(): JSX.Element`), `src/app/design/page.tsx`
- Modify: `eslint.config.mjs` (let `src/app/design/**` import `@/design/specimen`), `docs/design/01-working.md`
- Test: `tests/design.test.ts`

Not exported from `@/design`, so no page bundles it.

- [ ] **Step 1: Write the failing test:** `renderToStaticMarkup(<DesignProvider><Specimen /></DesignProvider>)` contains each of the 28 colour names, each of the 12 type steps and each radius name, all read from the token files, not typed into the component twice.
- [ ] **Step 2:** Run it. Expected: fails, module not found.
- [ ] **Step 3:** Build it. Three panels side by side, each `data-page-scope` with its own `--ambient-page` and `--ambient-presence`: neutral (`#000000`, 0), dark (`#1a2436`, 1), bright (`#3a2c10`, 1). In each: every colour with its measured ratio, every type step, the radii, then `Button` in every intent and size, `Input`, `Textarea`, `Select`, `Segmented`, `Switch`, and a `SHELL` panel over a white block with all four content ranks on it.
- [ ] **Step 4:** The route calls `notFound()` when `process.env.NODE_ENV === "production"`, and is `robots: { index: false }`.
- [ ] **Step 5:** Tests pass; `npm run build` succeeds.
- [ ] **Step 6 [controller]:** Open `/design` in Chrome at 1440 and judge it by eye. Anything that looks wrong goes back to the task that owns it.
- [ ] **Step 7:** Commit `feat(design): specimen page for tokens and controls`.

### Task 8: Hold the line and clean up

**Files:**

- Modify: `tests/design.test.ts`, `scripts/design-rules.mjs`, `docs/design/{README,01-working,11-mistakes-checklist}.md`
- Delete: `scripts/rename-tokens.mjs`, `tests/rename-tokens.test.ts`

- [ ] **Step 1: Write the test**

```ts
test("the design system stays small", () => {
  // Phase 2 takes this to 170, phase 4 to 150 (spec, section 4).
  expect(customProperties("src/**/*.css").size).toBeLessThanOrEqual(215);
});
```

- [ ] **Step 2:** Run it. If the count is under 215, lower the number to the count. If it is over, list the properties used once or never, and remove those that rule 3 of the spec's section 4 rejects. Do not raise the number; report instead.
- [ ] **Step 3:** Add one `CLASS_ROLES` rule, "a retired token name", matching the old utilities (`text-ink`, `text-role-`, `bg-page`, `type-`, `-fib-` …), so lint keeps them out once the codemod is gone. Add a failing case to `tests/lint.test.ts` first. Then delete the codemod and the three `--check` tests.
- [ ] **Step 4:** Read the docs chapters from start to end for old names and contradictions. `grep -rnE "ink-(lead|body|muted|faint)|role-|type-(meta|body|copy)|fib-|veil|bg-page" docs/design` prints nothing.
- [ ] **Step 5:** `npm test`, `npm run typecheck`, `npm run lint`, `npm run lint:css`, `npm run audit:design`, `npm run format:check`, `npm run build`, `npm run build:vinext`.
- [ ] **Step 6 [controller]:** Full set of screenshots again, in Chromium and Safari, beside `before/`, for the user to see. Opus reviews the whole branch.
- [ ] **Step 7:** Commit `test(design): hold the token budget and retired names`.

## After this phase

Phase 2 (glass) gets its own plan once this branch is merged. Left for it on purpose: the `--liquid-*`, `--glass-*`, `--rim-*` and `--lift` names; `TONE.bar`, whose light tint still fails AA over a white picture; and the `lit` button.
