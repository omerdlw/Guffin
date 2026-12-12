# Scroll engine and in-page rhythm — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Scroll that stays free of main-thread work, an own inertia engine for notched mouse wheels, and movie / series / person compositions rewritten on a per-page beat.

**Architecture:** First cut the work that scrolling triggers (entrance gates that restyle whole subtrees, layout reads and scattered DOM writes inside observer callbacks), measured with a probe on a production build. Then replace the wheel half of `SteadyScroll` with a pure, tested inertia model driven by one rAF loop. Last, each page's choreography declares one beat and writes every time in beats.

**Tech Stack:** Next.js (repo version, read `node_modules/next/dist/docs/` before framework code), React, generated choreography CSS (`choreo.ts`), vitest (node env, `tests/**/*.test.ts`), Chrome via claude-in-chrome for measurement.

**Spec:** `docs/superpowers/specs/2026-12-13-scroll-and-page-rhythm-design.md`

## Global Constraints

- Measure only on `next build && next start`, never dev.
- No `:has()` / Tailwind `has-*`. New colour tokens registered in `src/design/styles/tokens/registry.css`.
- No version-suffix names (v2, new, next): replace in place.
- Trackpads, touch, reduced motion: native scroll, untouched.
- No shared tempo across pages; a beat value lives in the page file only.
- No dock cue of any kind.
- During scroll only `transform`, `opacity` (and `filter` where already used on pictures) animate.
- Perf target: first pass < 2% dropped frames, warm pass ~0%, no LoAF > 50 ms while scrolling (movie and person pages).
- Engine: ~0.7 of the browser's distance per notch, notch clamp 220 px, critically damped, rest ~0.5–0.7 s after the last notch, snap within 0.5 px.
- Tests, lint, docs (`docs/design/06-motion.md` chapter 6) at the end (Task 9).

## Review Focus

1. A scroll the engine did not cause (keyboard, scrollbar drag, anchor link, `scrollIntoView`, find-in-page, focus) while a glide runs: the glide must stop at once and never pull the page back. → Task 5 test `resync cancels a glide`, Task 6 manual check list.
2. The page's height changes mid-glide (lazy section, image load): the target clamps to the new end, no jump past it, no stuck loop. → Task 5 test `clamps to a shrinking reach`.
3. Wheel reversal mid-glide: starts from where the page is, not from the old target. → Task 5 test `reversal starts from the page`.
4. An `html { scroll-behavior: smooth }` (or a scroller's) would turn every frame's `scrollTo` into its own smooth scroll: writes use `behavior: "instant"`. → Task 6 step.
5. A fast spin past several sections: entrances still play in order, shortened, none skipped or stuck hidden. → Task 3 manual check, and the existing `land()` path kept.

---

### Task 1: Scroll probe and baseline

**Files:**
- Create: `scripts/scroll-probe.js` (a browser snippet, pasted via `javascript_tool`)
- Modify: this plan, `## Measurements` at the end

**Interfaces:**
- Produces: `window.__scrollProbe({ speed = 1400, from = 0, to = null }) => Promise<Report>`; `Report = { frames, dropped, droppedPct, loafs: {start, duration, blocking, scripts: string[]}[], worstFrameMs }`.

- [ ] **Step 1:** Write the snippet: a rAF loop sets `scrollTo({ top, behavior: "instant" })` at `speed` px/s from `from` to `to ?? scrollHeight - innerHeight`; records frame deltas (dropped = delta > 1.5 × median delta); a `PerformanceObserver({ type: "long-animation-frame", buffered: false })` collects entries > 50 ms with `scripts[].sourceURL + sourceFunctionName`. Resolves when it reaches `to`.
- [ ] **Step 2:** `npm run build && npm start`; open a movie page and a person page in a fresh tab each; run the probe on a first pass (fresh load) and a warm pass (scroll back to top, run again).
- [ ] **Step 3:** Record the four reports (movie/person × first/warm) under `## Measurements`, plus a Performance-panel trace note of the top 3 style-recalc sources during the first pass.
- [ ] **Step 4:** Commit: `git add scripts/scroll-probe.js docs/superpowers/plans/2026-12-13-scroll-and-page-rhythm.md && git commit -m "chore(motion): scroll probe and baseline"`

### Task 2: Entrance gates restyle one node, not a subtree

**Files:**
- Modify: `src/motion/choreography/choreo.ts` (`gate()`, hold rule in `trackRules()`)
- Test: `tests/motion.test.ts`

**Interfaces:**
- Produces: unchanged `compile(scope, choreo): string`; generated CSS no longer contains the `:not([data-section]:not([data-seen]) *)` form.

- [ ] **Step 1: Failing test** `describe("gates")`:
  ```ts
  test("a piece that plays along its section waits on the section, positively", () => {
    const css = compile("t", { sections: { s: {} }, parts: { p: { enter: { on: "view", along: "section", from: { opacity: 0 }, duration: 1 } } } });
    expect(css).not.toContain(":not([data-section]:not([data-seen]) *)");
    expect(css).toContain('[data-choreo="t"][data-play] [data-section][data-seen] [data-part="p"]');
  });
  test("a held piece's resting rule names no subtree under :not", () => {
    const css = compile("t", { parts: { p: { enter: { on: "view", from: { opacity: 0 }, duration: 1 } } } });
    expect(css).toMatch(/\[data-part="p"\]:not\(\[data-seen\]\)/);
  });
  ```
- [ ] **Step 2:** `npx vitest run tests/motion.test.ts -t gates` → FAIL.
- [ ] **Step 3:** In `gate()`, `along: "section"` → `${played} [data-section][data-seen] ${below(root, target)}`. In the hold rule, when the gate is the self form, write `${selector}:not([data-seen]):not([data-leaving], [data-leaving] *)`; keep the other forms as `:not(gate)` only if Task 1's trace does not list them.
- [ ] **Step 4:** `npx vitest run tests/motion.test.ts` → PASS (update snapshots only where the gate text changed; inspect each diff).
- [ ] **Step 5:** Probe the movie page first pass; record the delta under Measurements.
- [ ] **Step 6:** Commit `fix(motion): entrance gates restyle one node, not a subtree`.

### Task 3: The stage writes once per frame and never measures mid-scroll

**Files:**
- Create: `src/motion/choreography/writes.ts`
- Modify: `src/motion/choreography/stage.tsx` (`useCue`: `play`, `measure`, `note`, observers; `useTouch` scroll listener)
- Test: `tests/motion.test.ts`

**Interfaces:**
- Produces: `createWrites(schedule: (flush: () => void) => void): { set(node: Element, prop: string, value: string): void; mark(node: Element, attr: string): void; pending(): number }`. Later writes to the same node/prop win; `schedule` is called once per batch (stage passes `requestAnimationFrame`).

- [ ] **Step 1: Failing tests** `describe("writes")`: two `set` on one fake node (`{ style: { setProperty }, setAttribute }`) before flush → one `setProperty` with the last value; `mark` + `set` → one `schedule` call; after flush `pending() === 0`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `writes.ts`. In `useCue`, `play()` computes as today but sends `--cue`, `--pace`, `--since`, `--lead` and `data-seen` through one `createWrites(requestAnimationFrame)`.
- [ ] **Step 4:** Add an `ahead` IntersectionObserver (`rootMargin: "0px 0px 60% 0px"`) on the same nodes that only calls `note()`, so `measure()` finds a spot and does not fall back to `getBoundingClientRect()` while scrolling. Keep the fallback for nodes that arrive already in view.
- [ ] **Step 5:** Audit every scroll-time listener (stage `settleLater`, `useTouch` `scrolled`, `cursor.tsx` `mark`, tooltip `hide`, engine store subscribers in `scene.ts`, `projection.tsx`): each may record a number or schedule one rAF; anything reading layout or writing the DOM moves behind the existing rAF or to scroll rest. Fix what breaks the rule.
- [ ] **Step 6:** `npx vitest run tests/motion.test.ts` → PASS. Probe movie and person, first and warm; record. Manual: spin fast past the cast and gallery: every section shows, in order.
- [ ] **Step 7:** Commit `perf(motion): the stage writes once a frame and measures ahead`.

### Task 4: Close the performance gap to target

**Files:** decided by Task 3's measurements (likely the page compositions' grids and `screen/detail/gallery.tsx`, `people.tsx`).

- [ ] **Step 1:** If the first pass is ≥ 2% dropped, take the top LoAF/style sources from the probe and trace; for each, apply the spec §1 rule it breaks (too many layers in one frame → stagger rows; non-compositor property → swap; per-frame listener → defer).
- [ ] **Step 2:** Probe again after each fix; record. Stop when on target or when a fix no longer moves the number (then record what remains and why).
- [ ] **Step 3:** Commit each fix separately, `perf(<area>): <what>`.

### Task 5: Inertia model

**Files:**
- Create: `src/motion/effects/inertia.ts`
- Test: `tests/motion.test.ts`

**Interfaces:**
- Produces:
  ```ts
  interface InertiaOptions { weight: number; notch: number; settle: number; }
  interface Inertia {
    push(delta: number, at: number, reach: number): number; // returns new target
    step(dt: number, reach: number): { y: number; moving: boolean };
    resync(y: number): void; // page moved by someone else: drop the glide
    readonly y: number; readonly target: number; readonly velocity: number;
  }
  export const INERTIA: InertiaOptions = { weight: 0.7, notch: 220, settle: 0.6 };
  export function createInertia(options: InertiaOptions, y: number): Inertia;
  ```
  `push(delta, at, reach)`: `at` is the page's current scrollY. Ask = clamp(delta × weight, ±notch). Same direction as the glide → target += ask; opposite or at rest → target = at + ask. Target clamped to [0, reach].
  `step`: exact critically damped solution over `dt` (dt-independent), ω chosen so a 220 px gap is within 0.5 px after `settle` seconds; snaps to target and `moving: false` within 0.5 px and |v| < 1 px/s.

- [ ] **Step 1: Failing tests** `describe("inertia")`:
  - `a notch asks for 0.7 of it`: push(100, 0, 1e4) → 70.
  - `a notch is clamped`: push(1000, 0, 1e4) → 220.
  - `notches add while gliding`: push(100) ×3 within a glide → target 210.
  - `reversal starts from the page`: glide down to 210, step to y≈60, push(-100, 60, …) → target 60 - 70 = -10 → clamped 0.
  - `settles in time without overshoot`: from 0 to 220, stepping 1/120 s: max y ≤ 220 at all times, |y − 220| < 0.5 by t = 0.6 s, `moving` false right after.
  - `same path at 60 and 144 Hz`: y at t = 0.25 s differs by < 0.5 px.
  - `clamps to a shrinking reach`: target 900, then step with reach 500 → y never exceeds 500, target becomes 500.
  - `resync cancels a glide`: mid-glide resync(1234) → y 1234, target 1234, next step `moving: false`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `inertia.ts`.
- [ ] **Step 4:** Run → PASS.
- [ ] **Step 5:** Commit `feat(motion): an inertia model for the wheel`.

### Task 6: SteadyScroll drives the page with the model

**Files:**
- Modify: `src/motion/effects/scroll.tsx`

**Interfaces:**
- Consumes: `createInertia`, `INERTIA` (Task 5).
- Produces: unchanged `SteadyScroll(): null`, same mount in `src/app/providers.tsx`.

- [ ] **Step 1:** Keep `notched`, `free`, `insideScroller`, the run logic and the ctrl/meta/horizontal guards. Replace the `scrollTo({behavior:"smooth"})` path: `preventDefault`, `inertia.push(deltaY × unit, window.scrollY, reach)`, start the loop if idle.
- [ ] **Step 2:** The loop: one rAF, alive only while `moving`. Each frame: if `|window.scrollY − lastWritten| > 1` → `resync(window.scrollY)`, stop. Else `step(dt, reach)`, `window.scrollTo({ top: y, behavior: "instant" })`, `lastWritten = y`. `reach` cached, refreshed from `engine.extent` subscription; `dt` capped at 1/30 s.
- [ ] **Step 3:** Stop and resync on `keydown`, `pointerdown`, `touchstart`, and when `free()` turns false (dialog opens). Reduced-motion / coarse pointer: listener not attached.
- [ ] **Step 4:** Manual in Chrome (prod build), each must hold: single notch glides and rests; spun wheel is one motion; reversal is immediate; keyboard / scrollbar / anchor / find-in-page mid-glide take over at once; modal and inner scrollers scroll natively; poster→dock hand-off still flies; backdrop drift (scroll timeline) follows smoothly.
- [ ] **Step 5:** Probe with real wheel input is not scriptable: record a Performance trace of 3 s wheel spinning on movie page; dropped frames on target. Tune `INERTIA` by feel (only those three numbers) and update the test values if changed.
- [ ] **Step 6:** Commit `feat(motion): our own wheel scroll, driven by the inertia model`.

### Task 7: Beat helper and the movie / series compositions

**Files:**
- Create: `src/motion/choreography/beat.ts`
- Modify: `src/screen/detail/feature.tsx` (both `feature` and `serial` stages)
- Test: `tests/motion.test.ts`, `tests/movie.test.ts`, `tests/series.test.ts`

**Interfaces:**
- Produces: `beats(beat: number): (n: number) => number` (seconds, rounded to ms); `onGrid(choreo: Choreography<string,string>, beat: number, divisions?: number[]): string[]` returns the paths of every `duration | delay | stagger | gap | budget | cover | floor` not equal (±1 ms) to `k × beat / d` for an integer k and some d in `divisions` (default `[1, 2, 3, 4]`). Holds no beat value itself.
- `feature.tsx` exports `FEATURE_BEAT`, `SERIAL_BEAT` and the two choreographies for tests.

- [ ] **Step 1: Failing tests:** `beats(0.4)(2.5) === 1`; `onGrid` flags `{duration: 0.33}` at beat 0.4 and passes `{duration: 1.2}`; in movie/series tests `onGrid(FEATURE_MOTION, FEATURE_BEAT)` and `onGrid(SERIAL_MOTION, SERIAL_BEAT)` are `[]`; `FEATURE_BEAT !== SERIAL_BEAT`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Implement `beat.ts`.
- [ ] **Step 4:** Recompose `feature` (movie): choose its beat from its character (starting point ~0.36 s; the film reads broad), rewrite Act I–IV on it: durations from a small set (e.g. 1, 2, 3, 4, 6 beats), staggers on ½–¼ beats, stage `tempo` = a beat subdivision, `opening` on the grid, the opening's last beat landing on Act II's downbeat. Revisit the "so-so" materials; buttons stay < 1 s, full-size frame, ~0.94 scale in.
- [ ] **Step 5:** Recompose `serial` (series) on its own, different beat (starting point ~0.3 s, even and episodic), same rules; it must not read as the film's.
- [ ] **Step 6:** Tests PASS. Watch both pages open and scroll on the prod build (opening, a slow read, a fast spin); probe first pass stays on target.
- [ ] **Step 7:** Commit `feat(movie,series): each composed on its own beat`.

### Task 8: The person composition

**Files:**
- Modify: `src/screen/person/theme.tsx`
- Test: `tests/motion.test.ts` (or a person test beside it)

**Interfaces:**
- Consumes: `beats`, `onGrid` (Task 7). Exports `PERSON_BEAT` and its choreography.

- [ ] **Step 1: Failing test:** `onGrid(PERSON_MOTION, PERSON_BEAT)` is `[]`; `PERSON_BEAT` differs from `FEATURE_BEAT` and `SERIAL_BEAT`.
- [ ] **Step 2:** Run → FAIL.
- [ ] **Step 3:** Recompose its five acts ("a life, read in the order it was lived") on its own beat (starting point ~0.42 s, calmer, biographical), same rules as Task 7 step 4; the portrait hand-off into the dock untouched.
- [ ] **Step 4:** Tests PASS; watch and probe as Task 7 step 6.
- [ ] **Step 5:** Commit `feat(person): composed on its own beat`.

### Task 9: Checks and docs

**Files:**
- Modify: `docs/design/06-motion.md`, `docs/design/manifest.json` if the design tests ask

- [ ] **Step 1:** `npm test`, `npm run lint`, `npm run audit:design`, `npm run build` → all pass; fix what fails.
- [ ] **Step 2:** Doc: the wheel engine (what it takes over, what it leaves, the three constants), the per-page beat rule, the gate rule (no subtree-dependent gate), the probe and how to run it.
- [ ] **Step 3:** Commit `docs(motion): the wheel engine and per-page beat`.

## Measurements

(filled in by Tasks 1–8)

Probe: `scripts/scroll-probe.js`, 1400 px/s, instant writes, Chrome, `next start` on :3100. Movie = `/movie/27205` (5384 px), person = `/person/6193` (6848 px). Pass starts ~5 s after load (opening done). Dropped = frame delta > 1.5 × median (16.7 ms).

### Baseline (Task 1)

| page | pass | frames | dropped | worst frame | LoAF > 50 ms |
|---|---|---|---|---|---|
| movie | first | 157–161 | 14.3–16.6% | 67 ms | 1 × 72 ms: engine `scroll` listener, 58 ms forced style+layout |
| movie | warm | 189 | 0% | 18 ms | none |
| person | first | 219 | 13.2% | 51 ms | 1 × 51 ms: engine `scroll` listener, 41 ms forced style+layout |
| person | warm | 251 | 0.4% | 33 ms | none |

Style/layout sources (no Performance panel through the extension; instead layout reads were instrumented during the first pass): the only read inside scroll dispatch is `projector.ts` `draw()` reading `canvas.clientWidth` for `uRim` (42 × per pass), which forces the style pass the stage's entrance writes just dirtied — that is the 41–58 ms forced style in the one LoAF. Other drops are 25–50 ms frames below the LoAF threshold: entrance style + paint, first pass only (warm ≈ 0%).

### Task 2: positive section gate, self-form hold on its own attribute

| page | pass | frames | dropped | worst frame | LoAF > 50 ms |
|---|---|---|---|---|---|
| movie | first | 166 | 10.8% (from 14–16%) | 67 ms | 2: engine `scroll` listener, 59 ms and 35 ms forced style (the projector `clientWidth` read, Task 3) |
| movie | warm | 189 | 0% | 18 ms | none |

After a full pass no `[data-part]` is left at opacity 0 (stuck check).

### Task 3: batched writes, spots taken ahead, no layout read in scroll dispatch

Layout reads inside scroll dispatch during a first pass: 0 (was 42 × `clientWidth` in the projector). The cursor asks `elementFromPoint` only once the page has rested 120 ms. What LoAFs remain carry their cost in the render step's style pass (68 ms at the first section, ~3100 elements), no longer forced from script.

The machine came under load during this task (Chrome helper ~90% CPU, cloudd), so absolute numbers moved for both builds. A/B on the same load, person first pass: before Task 2–3 changes 23.1%, after 24–26%: no measurable change from this task. The steady 33 ms frames from y ≈ 1800 to the end are the render pipeline with ~20 entrances running, not script: Task 4.

| page | pass | dropped | worst | note |
|---|---|---|---|---|
| movie | first | 15.4% | 67 ms | one 79 ms LoAF, 68 ms of it style in the render step |
| movie | warm | 0.5% | 33 ms | |
| person | first | 21.6–26% | 100 ms | same range as the A/B baseline under load |
| person | warm | 0% | 18 ms | |

After a full pass the only `[data-part]` at opacity 0 are prints clipped inside the filmography carousel (seen when it scrolls), as before.

### Task 4: what entered the frame, and how

Sampling running animations during a first pass named the cost: up to 136 entrances at once, most of them carousel cards past their row (clipped, never seen) and clip-path wipes. Bisect by injected `animation: none`: all entrances off 2.5% (the load floor), person `slide` off alone 27% → 3.3%.

1. `grow(edge)` (scale from an edge, compositor) replaces `wipe` for the career strip's ~100 bars and its rule.
2. `Enter.beyond`: a card whose `--i` is past `--deal-n` arrives at once (duration and delay × 0), so it opens no layer. On person `slide`, feature `still` (+ image slot) and feature `slide`.

| page | pass | before | after |
|---|---|---|---|
| person | first | 26.6% (peak 136 running) | 8.8% (peak 77) |
| movie | first | 22.6% (peak 126) | 9.6–10% (peak 107) |
| movie | warm | 0% | 0% |

Stopped here: what remains is scroll-time clip-path and mask on the movie's late sections (`star` clip, `review` veil, `person` clip, `header-rule` clip) and many text pieces (`header-t`). Those are compositions, rewritten under Tasks 7–8 with the rule "on view: transform, opacity, filter on pictures only". The target (< 2%) is below the current machine's floor with entrances off (2.5%); judged against that floor.

### Task 6: the wheel engine, checked in Chrome (prod build)

Synthetic notches (`WheelEvent`, deltaY 120) and one real CDP wheel event (deltaY 300, wheelDeltaY −120: taken as notched, default prevented), movie page:

- One notch: moves on the next frame, 84 px (120 × 0.7), rests at ~510 ms. A 300 px event: 210 px, rests at ~570 ms.
- Six notches 40 ms apart: one continuous motion, ~25 px a frame at speed, no backwards frame; one 84 ms frame hole where a section entered (entrance cost, not the engine).
- Reversal mid-glide: the first frame after the turn already moves the other way (after the momentum fix, test `reversal leaves the old momentum behind`).
- `scrollTo` from code mid-glide: the page stays where code put it; the glide does not pull it back.

### Task 7: movie and series on their own beat

Movie beat 0.36 s, series 0.30 s; every entrance timing on k × beat / {1, 2, 3, 4} (tests `onGrid`). On-view wipes, gates and veils became rises, fades and `grow` lines (compositor only); load-time ones (title bloom, the series logo wipe) stay.

| page | pass | dropped | note |
|---|---|---|---|
| movie | first | 9.5–13% | load still variable; LoAFs are the first section's style pass (59 ms) |
| movie | warm | 0% | |
| series | first | 8.2% | worst frame 33 ms |

No `[data-part]` left hidden after a full pass on either page; the opening plays title → tagline → billing → scores in order.

### Task 8: the person on its own beat

Person beat 0.42 s (calmer than the film's 0.36 and the series' 0.30); all timings on the grid. The biography's veil became a slow rise; the heading rule and the awards meter grow from the left.

| page | pass | dropped | note |
|---|---|---|---|
| person | first | 8.2% | from 13–27% at baseline under the same load range |
| person | warm | 0.4% | |

The opening plays portrait → name (letter by letter) → the life's facts; the career bars rise from the baseline. Only carousel-clipped prints stay unseen after a pass, as before.

