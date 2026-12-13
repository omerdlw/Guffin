# Scroll engine and in-page rhythm (movie, series, person)

Status: draft for Ömer's review, 2026-12-13. Approach A chosen.

## Intent

In Ömer's words (translated): the movie, series and person pages moved to the
new motion system. Review their choreography, editing and animation and make
them better: durations, when things appear, how scroll plays them. Everything
should relate to everything else and be aware of it; harmony. Extreme
slowness is not the goal: an orderly, rhythmic structure is, with durations
that agree with one another. Page transitions and openings are already very
nice; they can still get better.

Scroll has zero fluency and should be slower. Time for a proper smooth-scroll
engine. The biggest concern is performance: JS, React, Next.js, Tailwind and
CSS must do as little as possible while scrolling.

Rhythm is **within a page**. Pages must not be copies of each other: each
keeps its own choreography and durations (the 2026-12-12 decision, every page
composes its own, stands). Each page should look like a work of art on its
own.

Ömer mostly uses a mouse wheel.

## Goals

1. A smooth-scroll engine for notched mouse wheels that we own end to end:
   slower than the browser, continuous across overlapping notches, with a
   visible-but-short glide to rest.
2. While scrolling, the main thread stays free: no style recalculation,
   layout or React render triggered by scroll itself, so the engine never
   stalls.
3. Movie, series and person pages each get an internal pulse: one beat per
   page, every duration and stagger on that page expressed in beats, so the
   page's timing reads as one piece. The animations themselves get another
   pass under that pulse.
4. The opening hands off to the first scroll scene without a gap or a pile-up.

## Non-goals

- Trackpads and touch: left to native compositor scroll. Not touched.
- Other pages (home, account, company, season, reviews): later, unchanged here
  except where they share the engine or a perf fix.
- A shared tempo, shared clock or shared timed presets across pages.
- The dock: it stays put from first paint ([[dock-stays-put]]). No cue for it.

## Anti-goals

- Scroll that feels floaty, laggy or "heavy" to start: input must move the
  page on the very next frame.
- Scroll that stutters when a section enters. One dropped frame mid-glide is
  worse than no smoothing.
- Pages that start to look alike because they share a beat grid.
- Slowing everything down to look "cinematic".
- Breaking keyboard scroll, anchor links, find-in-page, focus scroll,
  `scrollTo` callers, modals, inner scrollers, sticky elements, CSS scroll
  timelines, or reduced motion.

## Approaches considered

- **A. Own inertia engine (chosen).** Capture notched wheel events, keep a
  target, drive `window.scrollTo` once per frame from a single rAF loop with a
  critically damped spring. Full control over speed and rest; native scroll
  position stays the truth, so scroll timelines, IntersectionObserver and
  sticky keep working. Cost: runs on the main thread, so goal 2 is a
  prerequisite. (On 2026-12-12 a rAF loop was abandoned for exactly this
  reason; the difference now is that the main-thread work is removed first.)
- **B. Tune the browser's own `behavior: "smooth"`.** Safe, compositor-run,
  but Chrome owns the curve and duration; "slower and fluid" is only partly
  reachable. Roughly where we are today.
- **C. Transform-based virtual scroll.** Smoothest-looking, but breaks
  sticky, CSS scroll timelines, IO roots, find-in-page and anchors. Rejected.

## Order of work

1. Performance during scroll (prerequisite).
2. Scroll engine.
3. Page compositions: movie/series (`feature`, `serial`), then person.

Each step is measured on `next build && next start` (never dev), movie page
and person page, first pass and warm pass, Long Animation Frames + dropped
frames.

## 1. Performance during scroll

Known from the code (2026-12-13) and the 2026-12-12 measurements:

- A first pass drops ~11% of frames, ~3% with entrances off. The cost is many
  layers entering at once and the style pass each entrance forces.
- Entrances are gated by attribute selectors generated in `choreo.ts`
  (`gate()`): `[data-seen]` on a section restyles its subtree, and the
  `:not([data-section]:not([data-seen]) *)` form makes every descendant's
  match depend on an ancestor's attribute.
- `stage.tsx` `play()` writes `--cue`, `--pace`, `--since`, `--lead` and
  `data-seen` node by node, inside the IO callback, mid-scroll.
- Scroll-time listeners: stage `scrolled`/`settleLater`, engine store
  subscribers (stage speed, `scene.ts`, `projection.tsx`), `cursor.tsx`
  capture scroll listener, tooltip hide, `pointerover` firing as content
  moves under a still cursor (already guarded in `touch`).

Rules to reach:

- **Nothing scroll-driven writes the DOM more than once per frame.** All
  entrance writes for a frame are batched into one rAF write phase, after
  reads.
- **An entrance flips one attribute on one element**, and its selector does
  not depend on an ancestor's state for every descendant. The builder may
  restructure the gate (e.g. the section copies its state to the pieces it
  queues, or entrances run as WAAPI on known nodes) as long as the generated
  CSS keeps working for all pages on the engine.
- **Entrances are prepared before they are needed:** layers that will
  animate are known when the section nears the viewport (an outer IO margin),
  so the moment it crosses only starts animations.
- **No scroll listener does work beyond recording a number;** anything else
  waits for the scroll to rest or for an IO callback.
- Only `transform`, `opacity` (and `filter` where already used on pictures)
  animate during scroll. Anything else found on a scroll path is changed.
- Target: first pass < 2% dropped frames, warm pass ~0%, no LoAF > 50ms while
  scrolling, on the movie and person pages.

## 2. Scroll engine

Replaces the wheel part of `SteadyScroll` (`motion/effects/scroll.tsx`); same
mount point in `providers.tsx`; same name.

Behaviour as Ömer meets it:

- A notch moves the page on the next frame and glides to rest; repeated
  notches add to the target, so a spun wheel feels like one continuous
  motion, never a series of restarts.
- Slower than the browser: about 0.7 of the browser's distance per notch
  (tunable, one constant), notch clamp kept.
- Rest feels clean: a critically damped spring (no overshoot), settle in
  roughly 0.5–0.7 s after the last notch; stops snapping to an integer pixel
  when within 0.5 px.

Rules:

- One rAF loop, alive only while moving; it reads nothing from layout per
  frame except `scrollHeight` when the target clamps (cached, refreshed via
  the engine's `extent` store).
- Takes over every plain vertical wheel over the page, notched or pixel
  stream (keep `free`, `insideScroller`, ctrl/meta, horizontal checks).
  Revised 2026-12-13: Ömer's Mac sends a pixel stream (1–250 px an event,
  never a 120 notch), so a notched-only engine never ran for him.
- Hands control back instantly on: keyboard scroll, scrollbar drag, anchor
  jumps, `scrollTo`/`scrollIntoView` from code, focus scroll, find-in-page,
  touch: any scroll it did not cause (detected by `scrollY`
  drifting from what it last wrote) cancels the glide and resyncs the target.
- `prefers-reduced-motion`: off; native wheel.
- The hand-off FLIP (`hand-off.ts`) and stage velocity reading keep working;
  stage `velocity()` now sees the engine's smooth speed, which is what scene
  pacing should follow.
- No React state, no store writes beyond the existing engine `scroll` store.

## 3. Page compositions

Each page's `theme.tsx` / stage file declares its own **beat** (seconds) and
expresses every duration, delay, gap and stagger as beats or beat
subdivisions (½, ⅓, ¼). Durations come from a small set per page (e.g. 1, 2,
3, 4, 6 beats), not free numbers. Today `feature.tsx` alone uses ~20 distinct
durations and ~10 staggers with no common measure; person is similar.

Per page, the builder (design calls handed to Claude, as before):

- Picks the beat from the page's character, not from another page. Movie,
  series and person must end up with audibly different tempos and phrasing.
- Rewrites the score on the grid: opening, held entrances, scenes. The
  opening's last beat lands on the downbeat of the first scroll scene.
- Re-tunes scroll scenes against the new engine: scene length and stagger
  follow scroll speed (existing `Pulse` reach/floor), so a fast pass
  shortens a scene but keeps its order; the stage `tick` fallback becomes the
  page's beat subdivision.
- Revisits the animations themselves where they read "so-so" (Ömer on
  2026-12-11); buttons and filters stay quick (full-size frame, ~0.94 scale
  in, well under a second; [[cinematic-choreography]]).
- Checks how many layers enter in one frame; staggers rows rather than
  opening a whole grid at once (perf, goal 2).
- Keeps the opening and page transitions Ömer likes recognisable; improve,
  don't replace.

A beat helper may live in the shared engine (e.g. `beats(b)` returning a
`times(n)` function) as long as it holds no value itself: the number lives in
the page.

## Constraints

- Next.js in this repo is not the one in training data: read
  `node_modules/next/dist/docs/` before touching framework code.
- No `:has()` / `has-*`; new colour tokens registered (style-recalc budget).
- No v2/v3 names; replace in place.
- Tests, lint and docs (chapter 6 of `docs/design/06-motion.md`) come last.

## Left to the builder

- Exact spring constants, notch weight and settle time (start at the numbers
  above, tune by feel and measurement).
- How the entrance gate is restructured, as long as the rules in §1 hold.
- Each page's beat and phrasing.
