# Motion engine core Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Give a page the tools to compose its own motion: timeless shapes, an opening written in relative time, sections as scenes, and a sweep tick the page owns.

**Architecture:** Everything still compiles to one static stylesheet per stage. A new resolver runs inside `defineStage` before `compile()`: it walks the choreography, turns every relative `cue` into an absolute `delay`, and hands `compile()` the same `Choreography` shape it reads today. Scenes reuse the existing `along: "section"` gate and `--lead`; the per-section tick is read by `useCue` at runtime.

**Tech Stack:** TypeScript, React 19, CSS animations compiled by `src/motion/choreography/choreo.ts`.

**Spec:** `docs/superpowers/specs/2026-12-12-motion-composition-design.md` (sections 1–3; this plan is "Order of work" step 1. Spatial properties and continuity come with the pilot, step 3.)

## Global Constraints

- Ömer: tests, build, lint and documentation are the last job. Verification here is a compile-output check by script and an eye check in the browser; no test suite work in this plan.
- No version-suffixed names (`v2`, `new`, `next`); real names only.
- Unconverted stages (home, detail, person, company, account, search, surface, salon, legal) must render exactly as today: nothing in `pace.ts` changes behaviour.
- Output stays compiled CSS, one stylesheet per stage, scoped by `[data-choreo]`.
- Reduced motion stays the one global rule (opacity only, at most 0.3s) — the resolver runs before `compile()`, which already applies it.

## Review Focus

- A cue that names a role that does not exist, or a cycle (`a after b`, `b after a`): defineStage throws at module load with the chain named, not silent zero delay.
- A cue on an entrance that also sets `delay`: the cue wins and `delay` becomes an extra offset added to it (so a page can nudge one cue without rewriting the graph).
- A text entrance (`text.enter`) referenced by `after`: its span is `enter.duration + (budget ?? 0)`, so "after the title" means after the last letter lands, not the first.
- A stage with no `cue` anywhere: resolver returns the choreography unchanged (by reference), so every current stage compiles byte-identical.
- A section listed in `ticks` with a row whose lead sits in a nested section: the tick of the nearest `[data-section]` ancestor of that row's first node is used.

---

### Task 1: Shapes and curves without time

**Files:**
- Create: `src/motion/choreography/shapes.ts`
- Modify: `src/motion/choreography/pace.ts` (curves become re-exports from `shapes.ts`; nothing else changes)

**Interfaces:**
- Consumes: `Look`, `Bezier` from `choreo.ts`.
- Produces (all return `Look`, never a time):
  - `rise(distance: number | string = 24): Look` → `{ opacity: 0, y: distance }`
  - `slide(from: "left" | "right" | "up" | "down", distance: number | string): Look`
  - `rack(blur: number, more?: Look): Look` → `{ opacity: 0, blur, ...more }`
  - `bloom(blur: number, scale: number): Look` → out of focus and close
  - `gate(axis: "vertical" | "horizontal"): Look` → clip from the middle out
  - `wipe(from: "top" | "bottom" | "left" | "right"): Look` → clip opening from that edge
  - `rule(from: "left" | "right" = "left"): Look` → a line drawn from its origin
  - `masked(): Look` → `{ y: "110%" }` for masked text lines
  - `dark(bright = 0.236, saturate = 0): Look`
  - `flare(bright: number, scale = 1): Look` → too bright first
  - `veil(direction: "down" | "across"): Look`
  - `deal(distance: number, rotate: number): Look` → `{ opacity: 0, x: distance, rotate }`
  - `CURVES`: `{ film, light, exit, linear, glide, snap, drift, settle }` as `Bezier`, where `film`, `light`, `exit`, `linear` are today's `EASE_FILM`, `EASE_LIGHT`, `EASE_EXIT`, `LINEAR` values, and the new ones are `glide = [0.16, 1, 0.3, 1]` (long expo-out), `snap = [0.7, 0, 0.2, 1]` (decisive in-out), `drift = [0.45, 0, 0.55, 1]` (even, for slow camera moves), `settle = [0.22, 1.2, 0.36, 1]` (a whisper of overshoot).

- [ ] **Step 1:** Write `shapes.ts` with the signatures above. Each shape is a few lines; they may be combined by spreading (`{ ...rise(32), ...dark() }`).
- [ ] **Step 2:** In `pace.ts`, replace the four curve constants with `export const EASE_LIGHT = CURVES.light` etc., so existing imports keep working.
- [ ] **Step 3:** Check: `npx tsc --noEmit -p . 2>&1 | grep -E "shapes|pace" || echo clean` → `clean`.
- [ ] **Step 4: Commit** `feat(motion): shapes and curves without time`

### Task 2: The score — relative time, resolved before compile

**Files:**
- Create: `src/motion/choreography/score.ts`
- Modify: `src/motion/choreography/choreo.ts` (`Enter` gains `cue?: Cue` and `scene?: string`)
- Modify: `src/motion/choreography/stage.tsx` (`defineStage` accepts `marks`, calls `resolve` before `compile`, `longestReveal` and `viewRoles`)

**Interfaces:**
- Produces:
  ```ts
  export type Cue =
    | { at: number }                                  // absolute seconds on its clock
    | { with: string; at?: number; gap?: number }     // at: 0..1 of that cue's span, default 0
    | { after: string; gap?: number };                // gap may be negative (overlap)
  export type Marks = Record<string, Cue>;            // zero-length named beats ("downbeat")
  export function resolve<P extends string, S extends string>(
    choreo: Choreography<P, S>, marks?: Marks,
  ): Choreography<P, S>;
  ```
- Cue names (the strings `with` / `after` refer to):
  - a part: `"title"`; a section: `"cast"`; a kind: `"button"`
  - a slot: `"backdrop.screen"`; a part's text: `"title.text"`
  - a mark: its key in `marks`
- Clocks: entrances with `on: "load"` or `on: "ready"` share the **opening** clock (the detail pages' picture holds the curtain, so ready and play start together); entrances with `scene: "<section>"` share that scene's clock, which starts at the section's `--lead`. A cue that crosses clocks is an error.

- [ ] **Step 1:** Write `resolve`. Walk parts, sections, kinds and each `slots` and `text.enter` into a flat table `name → { enter, clock }`. Resolve with memoised DFS: `start(name)` = `at` | `start(ref) + at * span(ref) + gap` | `start(ref) + span(ref) + gap`, where `span = duration + (budget ?? 0)` (and for an entrance with `stagger` but no `budget`, `duration + stagger * 7`, matching `STAGGER_CAP - 1`). Unknown name, cycle (report the chain), or cross-clock reference → `throw new Error(\`[motion] \${scope}: …\`)`. Write `delay = start + (enter.delay ?? 0)`, drop `cue`. Return the input by reference when no `cue` exists anywhere.
- [ ] **Step 2:** For `scene` entrances, also set `on: "view"` and `along: "section"` so `compile()` gates them on the section and counts from `--lead` (already compressed by `--pace`, spec section 3).
- [ ] **Step 3:** In `defineStage`, add `marks?: Marks` to `StageRoles`; compute `const composed = motion && resolve(motion, roles.marks)` once and use `composed` everywhere `motion` is used today (`compile`, `longestReveal`, `viewRoles`, `texts`).
- [ ] **Step 4:** Check by script (scratchpad, not a repo test): compile a three-part stage with `title: { at: 0.4 }`, `tagline: { after: "title.text", gap: -0.2 }`, a mark `downbeat: { after: "tagline", gap: 0.3 }` and `facts: { after: "downbeat" }`; print the resolved delays and confirm them by hand. Also confirm `compile("detail", DETAIL motion)` output is identical before and after this task (`diff` of the two strings).
- [ ] **Step 5: Commit** `feat(motion): a stage's opening and scenes in relative time`

### Task 3: The sweep tick belongs to the page and its sections

**Files:**
- Modify: `src/motion/choreography/stage.tsx` (`StageRoles` gains `ticks?: Partial<Record<S, number>>`; `useCue` takes them)

**Interfaces:**
- Consumes: `StageRoles`, `useCue(root, on, opening, inset, pulse, cued)` as they are today.
- Produces: `useCue(root, on, opening, inset, pulse, cued, ticks?: Record<string, number>)`; `defineStage({ ticks: { cast: 0.06, gallery: 0.18 } })`.

- [ ] **Step 1:** In `useCue`'s row loop, take the tick for a row from `ticks[row[0].node.closest("[data-section]")?.getAttribute("data-section")]`, falling back to `pulse.tick`. Use it for both the in-row fan and the step to the next row; `beat()` snaps to that row's tick.
- [ ] **Step 2:** Pass `ticks` from `defineStage` into both `ChoreoRoot` and `SurfaceRoot` calls of `useCue`.
- [ ] **Step 3:** Check in the browser: on a scratch stage (or temporarily on the person page via `ticks: { credits: 0.3 }`, reverted after), rows in that section visibly step at 0.3s while other sections keep today's pace.
- [ ] **Step 4: Commit** `feat(motion): each section keeps its own tick`

---

After Task 3 the engine core is in place. Next is the pilot's own design (spec "Order of work" step 2), with Ömer, before any page is converted.
