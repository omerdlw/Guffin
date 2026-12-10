# 6. Motion

Nothing animates by default. Each page writes its own choreography from one
shared vocabulary, and the choreography compiles to CSS.

**Source of truth:** `src/motion/choreography/pace.ts` (the `beat` ladder, the
curves, `STAGGER`, `TEMPO`, `load` / `rise` / `reveal`, the spring lattice),
`src/motion/choreography/stage.tsx` (`defineStage`),
`src/design/tokens/motion.ts` (the same values for modules).

No `transition-*`, `duration-*`, `ease-*` or `animate-*` class exists
(`--ease-*: initial`). CSS reads the vocabulary as tokens (`styles/tokens/`):
`--beat-N` is `beat(N)` (`--beat--2` is 0.382s), `--curve-settle` / `-develop` /
`-leave` / `-touch` are the curves, `--stagger-item` is `STAGGER.item`,
`--glide` is `GLIDE`, and the softness tokens `--soft-in` / `--soft-out` /
`--soft-ease` (section 6.11) point at them. `npm test` holds every one equal to
`pace.ts`.

## 6.1 The contract

- **Components name their roles; pages own the motion.** A component marks what
  it is: `<Part name="poster">`, `<Section cue="lists">`,
  `<Text part="headline" text={…}>`. Shared components carry a **kind** and
  **slots** instead (section 6.4).
- **A page writes its choreography in its own `theme.tsx`** with `defineStage`
  (`src/motion/choreography/stage.tsx`; types in
  `src/motion/choreography/choreo.ts`). A role left out renders still.
  The same file is the page's whole theme: its `ink` binds the text roles
  (chapter 3, "Text roles") for the stage, a section or a part, compiled into
  the same stylesheet.
- **It compiles to CSS, not JavaScript.** One stylesheet per page, scoped to
  `[data-choreo=scope]` and hoisted into the server-rendered head as a React 19
  `<style href precedence>`. JavaScript only sets the triggers.
- **Reduced motion** is the one global rule: under
  `prefers-reduced-motion: reduce` every role keeps opacity only and an entrance
  lasts at most 0.3s.

| Stage scope | File                                 | Carries                                                                             |
| ----------- | ------------------------------------ | ----------------------------------------------------------------------------------- |
| `home`      | `src/discover/home/theme.tsx`        | The home page; the template for the others                                          |
| `detail`    | `src/screen/detail/theme.tsx`        | Movie, series, reviews                                                              |
| `person`    | `src/screen/person/theme.tsx`        | The person page, on detail's timeline: the portrait draws in, the name a beat after |
| `account`   | `src/social/account/theme.tsx`       | The profile and every tab                                                           |
| `company`   | `src/screen/company/theme.tsx`       | The company page, the film's sibling on detail's timeline                           |
| `search`    | `src/discover/search/theme.tsx`      | The search surface and results                                                      |
| `surface`   | `src/design/dock/surface.tsx`        | Every dock surface (`SurfaceStage`)                                                 |
| `legal`     | `src/app/(legal)/_content/theme.tsx` | Privacy and terms                                                                   |
| `salon`     | `src/discover/top-100/shell.tsx`     | Top 100: the chrome around the scene                                                |

## 6.2 `defineStage`

The legal page has the smallest complete stage. Here it is cut to three of its
parts (`src/app/(legal)/_content/theme.tsx`); copy it as the shape of a new one:

```tsx
"use client";

import { OPENING, TEMPO, beat, load, rise } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

export const LEGAL = defineStage({
  scope: "legal",
  tempo: TEMPO,
  opening: OPENING,
  inset: 0.05,

  parts: ["eyebrow", "title", "prose"],
  sections: ["block"],
  motion: {
    parts: {
      eyebrow: { enter: load({ opacity: 0, blur: 8 }) },
      title: { enter: load({ opacity: 0, blur: 12 }, { delay: beat(-5) }) },
      prose: { enter: rise(2) },
    },
  },
});
```

The page renders the stage's components, which only name roles
(`src/app/(legal)/_content/view.tsx`):

```tsx
const LegalStage = LEGAL.StageRoot;
const LegalPart = LEGAL.Part;
const LegalHeadline = LEGAL.Text;

<LegalStage light={null}>
  <main className="ui-scene">
    <LegalPart name="eyebrow" as="p">
      Legal
    </LegalPart>
    <LegalHeadline part="title" text={document.title} as="h1" />
  </main>
</LegalStage>;
```

| Option              | What it sets                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `parts`, `sections` | The role names the page may use (typed)                              |
| `scope`             | The stylesheet's scope; without `scope` and `motion` all stays still |
| `motion`            | `parts`, `sections`, `kinds`: what each role does (6.3)              |

| `glide` | How a carousel's arrows pan (`{ duration, ease }`) |
| `opening` | How long in-view roles wait for the opening to play |
| `inset` | How far up the screen a role plays (a fraction of the height) |
| `tempo`, `reach` | Entrances' time and travel, × this (below) |

**Tempo and reach** (`choreography/choreo.ts` `paced`) are the stage's pace,
applied to the choreography before it compiles, so the sequenced opening,
staggers and text budgets all stretch together. They touch entrances and leaves
only; touch, drift and follow keep their own time. A page writes its moves on
the φ ladder and sets its pace here:

| Stages                                        | `tempo`       | `reach` | Feel                                            |
| --------------------------------------------- | ------------- | ------- | ----------------------------------------------- |
| home, detail, person, company, account, legal | `TEMPO` (1.5) | 1       | One cinematic pace; every opening ends together |
| salon                                         | `TEMPO` (1.5) | 1.618 φ | The same pace, one Fibonacci step farther       |
| surface, search                               | 1.236         | 1.272   | The hand's pace                                 |

`OPENING` (`HERO + 0.236`) is the hold for every page except account (0.1).

Modules (modal, context menu, toast) are timed in `design/framework.theme.ts` (section
6.8): the modal blooms over `beat(0)`, the menu springs over `beat(-1)` without
bounce, the toast over `beat(0)`; leaving is always quicker than arriving.

It returns the stage's typed components:

| Export            | What                                                                                                                                                              |
| ----------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StageRoot`       | Wraps the page; `light` is the picture that lights it (section 3.1): a URL, `null` for neutral, left out to keep the current light; `lightLinger`, `lightPalette` |
| `SurfaceRoot`     | The same choreography inside the dock: no grade or hold                                                                                                           |
| `Part`            | `name`, `index` (for stagger), `as`                                                                                                                               |
| `Section`         | `cue`, `as`, `now` (play at once)                                                                                                                                 |
| `Text`            | Splits by word or letter when its part has `text` moves                                                                                                           |
| `Header`          | A section heading: `title`, `actions`, `progress` (no icon); a rule only when actions or a meter stand across from the title; splits its title                    |
| `Bloom`, `Expose` | Text that splits like `Text` (`Expose` stays inline-block and can `truncate`)                                                                                     |
| `Count`           | A number among the facts: `value`, `format`; enters with the text around it                                                                                       |
| `Swap`            | Swapped content: `id`, `cue`, `intro`; the old view leaves first                                                                                                  |
| `Deck`            | Several views (`views`, `shown`); showing a view restarts its entrance                                                                                            |
| `WallStage`       | A full-screen wall (the spotlight scenes) and the page under it                                                                                                   |
| `usePart(name)`   | `{ "data-part": name }` for an element you render yourself                                                                                                        |

## 6.3 `Moves`: what a role does

| Key      | Type                 | Meaning                                                                                                     |
| -------- | -------------------- | ----------------------------------------------------------------------------------------------------------- |
| `enter`  | `Enter`              | Its entrance (section 6.5)                                                                                  |
| `leave`  | `Leave`              | How it goes when a `Swap` replaces it: `{ to, duration, ease }`                                             |
| `hover`  | `Beat`               | A look + `duration` + `ease`, inside `(hover: hover)`                                                       |
| `press`  | `Beat`               | On `:active`, not disabled                                                                                  |
| `rest`   | `{ duration, ease }` | Return to rest; default: the hover's curve, 1.5× slower                                                     |
| `origin` | string               | `transform-origin`                                                                                          |
| `scroll` | `Drift`              | The one scrubbed motion: `{ to, range, on: "page" \| "view" }`                                              |
| `follow` | `Follow`             | Glide properties something else sets: `{ of: [...], duration, ease }`                                       |
| `text`   | `TextMoves`          | Split the text: `by` word/char, `mask`, `order` forward/center/random, `stagger`, `line`, `budget`, `enter` |
| `slots`  | per slot             | The same moves for pieces inside, answering the role's own touch                                            |

A **Look** is `x`, `y` (px or CSS length), `scale` (number, string or `[x, y]`),
`rotate`, `tilt` (about the horizontal axis; wins over `rotate`), `opacity`,
`blur` (px or CSS length), `bright` and `saturate` (filters), `clip` (a
`clip-path`; entrances open it to `inset(0)`). `scale`, `rotate`, `tilt` and
`bright` accept CSS expressions (`"calc(var(--fan-r) * 1.3)"`) so one rule can
move each item by its own variables.

Touch states transition only `translate`, `scale`, `rotate`, `opacity` and
`filter`, as individual properties, so an entrance and a hover never fight.
Cascade: rest < hover < press. There is no focus beat (section 7.2). Touching a
role that is still entering finishes its entrance first, so the hover eases
instead of snapping.

`follow.of` may be `color`, `background-color`, `transform`, `translate`,
`scale`, `opacity`, `filter`, `width`, `height`, `flex-grow`, `visibility`,
`grid-template-rows`. Guffin's
components carry no follow motion of their own (the highlight fill jumps), so
they move only through `follow`.

## 6.4 Kinds and slots

| Kind        | Selector              | Carried by                       |
| ----------- | --------------------- | -------------------------------- |
| `media`     | `[data-kind="media"]` | `MediaCard`                      |
| `button`    | `.choreo-button`      | Every `Button` (its recipe base) |
| `arrow`     | `.choreo-arrow`       | Carousel arrows                  |
| `segmented` | `.choreo-segmented`   | Segmented controls               |

| Slot                             | Selector                                                 | What                                                         |
| -------------------------------- | -------------------------------------------------------- | ------------------------------------------------------------ |
| `frame`, `image`, `caption`      | `[data-slot="frame"]` (+ `img`), `[data-slot="caption"]` | A media card's pieces                                        |
| `picture`                        | `[data-slot="picture"]`                                  | The backdrop's image layer                                   |
| `screen`                         | `[data-slot="screen"]`                                   | The hero's clipping box: scale and blur the picture here     |
| `pill`, `tab`                    | `[data-pill]`, `[role="tab"]`                            | A tab bar's sliding pill and tabs                            |
| `rule`, `icon`, `actions`        | `[data-slot=…]`                                          | A heading's rule and actions; an icon; a tile's glass drawer |
| `thumb`                          | `[data-slot="thumb"]`                                    | A result row's thumbnail                                     |
| `folder`, `deck`, `leaf`, `flap` | `[data-slot=…]`                                          | The cast stack (detail): seat, glass frame, posters          |
| `spine`, `shade`                 | `[data-slot=…]`                                          | A line and a shade a stage moves on its own                  |

A new slot or kind is added to `KINDS` / `SLOTS` in `choreography/choreo.ts`.

## 6.5 Triggers

Entrances are timed CSS animations, paused on their first frame until a trigger:

| `enter.on` | Waits for                                                        | Set when                                                                                             |
| ---------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `"load"`   | `data-play` on the stage root                                    | After hydration and two painted frames, once no curtain is down                                      |
| `"view"`   | `data-seen` on the role (or its section with `along: "section"`) | One IntersectionObserver, the first time it is `inset` (default 16%) into the viewport from the foot |
| `"ready"`  | the nearest `data-ready`                                         | The backdrop's picture has loaded (2.5s fallback)                                                    |

- `delay`, `stagger` (seconds per `index`), `wrap` (restart the count every n,
  so a grid cascades across a row), `budget` (cap a text's total spread).
- Every `view` and `ready` gate also waits for `data-play`: nothing in view
  plays behind the opening or a curtain.
- **Curtain**: an element with `data-curtain` holds `data-play` until the
  attribute goes (12s cap). A `held` `Backdrop` is one: it holds the page
  until its picture has loaded (2.5s fallback).
- **`opening`**: roles already in view on arrival wait this many seconds, so the
  page reads top-down.
- **A sequenced opening** is written as delays on the `load` entrances (detail's
  `AT` timeline), not a runtime queue: one stylesheet, nothing to wait on.
- A role plays once, the first time it is in view; nothing replays.
- An entrance gated only by `data-play` below the fold is spent off screen: use
  `on: "view"` for anything not in the first viewport.
- A carousel is entered as its section (scrollers and `overflow: hidden`
  ancestors break per-item observation); items use `along: "section"`.

## 6.6 Timing: the golden ratio

Every value here is exported by `src/motion/choreography/pace.ts`, computed from
the seeds in `src/design/tokens/harmony.ts` (`PHI`, `fib()`); a page
imports what it uses and never writes its own number. Modules take the same
values through `design/tokens/motion.ts` (section 6.8).

| Rank            | Values                                                                            |
| --------------- | --------------------------------------------------------------------------------- |
| Durations, cues | `beat(n) = φⁿ s`: 0.056, 0.09, 0.146, 0.236, 0.382, 0.618, 1, 1.618, 2.618, 4.236 |
| Staggers        | `STAGGER`, Fibonacci ms: char 21, word 34, item 55, row 89                        |
| Travel          | Fibonacci px: 3, 5, 8, 13, 21                                                     |
| Reveals         | `rise(weight)`: block / line / mark over `beat(-w)`, from blur 13 / 8 / 5px       |
| Press           | `scale: 0.96` over `beat(-3)` (0.236s)                                            |

| Curve     | Bezier                         | For                                          |
| --------- | ------------------------------ | -------------------------------------------- |
| `SETTLE`  | `0.236, 0.382, 0.146, 1`       | Gathers softly, long tail to rest            |
| `DEVELOP` | `0.382, 0, 0.146, 1`           | Pictures and shade: slow start, long resolve |
| `SWEEP`   | `0.618, 0, 0.382, 1`           | Travel the eye follows                       |
| `LEAVE`   | `0.618, 0, 0.854, 0.382`       | Gathers, then goes                           |
| `TOUCH`   | `0.382, 0.236, 0.146, 1`       | Soft at both ends; `--soft-ease`             |
| `PRESS`   | `0.382, 0, 0.236, 1`           | Direct                                       |
| `SPRING`  | `springEase(8, 1 - PHI ** -4)` | A hair of overshoot, soft start: hovers      |
| `FOCUS`   | `0.236, 0, 0.146, 1`           | A backdrop's lens racking into focus         |
| `DOLLY`   | `0.146, 0.618, 0.146, 1`       | A backdrop's camera pull: most travel early  |

`SPRING` is not a bezier: `springEase(n, peak)` samples a spring's exact motion
(overshoot φ⁻ⁿ, first crest at `peak` of the run) into a CSS `linear()` curve of
32 even steps. `SPRING` overshoots φ⁻⁸ (2.1%) and crests at 1 − φ⁻⁴ of the run.
Framer modules and the carousel glide take beziers only (`Bezier`); `linear()`
curves are for stages.

`GLIDE` (0.32s, the carousel arrows' pan) is the one duration set by hand, not
on the ladder.

**Softness is the first rule.** No curve starts with a jolt: a curve's opening
slope (`y1 / x1`) stays under ~2× the average speed; a steeper start makes a
move look as if it happened at once. `DOLLY` (4.2×) is the one exception: the
backdrop's pull back from a close-up is meant to travel at once and settle long.
`UNHURRIED` is `SETTLE`'s values; `npm test` holds the table and the rule to
`pace.ts`.

**Springs: one lattice.** A spring is two whole numbers, `tone(q, n)`
(`pace.ts`; modules take it from `design/tokens/motion.ts`):

- `q`, its natural period: `period(q) = φ^(−q/4)` s, the beat split into
  quarters as the type scale splits the octave into semitones. `q = 4` is
  `beat(−1)`, `q = 12` is `beat(−3)`; a higher `q` is a quicker spring.
- `n`, its overshoot: the first swing past the target is `φ^(−n)` of the travel.
  3 is lively (24%), 4 a jelly (15%), 9 a soft settle (1.3%), 13 a hair (0.2%);
  `CRITICAL` (the default) none.

`tone()` gives stiffness and damping at unit mass (damping ratio
`ζ = n·ln φ / √(π² + (n·ln φ)²)`). A visual-duration spring takes the same `n`:
`spring(beat(-2), 9)` (bounce `1 − ζ`). Nothing writes a stiffness, damping,
mass or bounce by hand; `npm test` (`tests/motion.test.ts`) rejects one.
The glass touch keeps Apple's measured profile (response and damping fraction,
`liquid-glass.theme.ts`), the one reference not on the lattice.

| Family         | Springs                                                                                                                                                |
| -------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Glass controls | press `tone(8, 9)`, hover `tone(8)`, slide `tone(7, 7)`, drag `tone(15)`, glass on/off `tone(11, 8)` / `tone(7, 13)`, jelly `tone(7, 4)` (section 9.9) |
| Cursor         | follow `tone(10, 9)`, glyph `tone(11, 6)`, press `tone(9, 3)`, jelly `tone(8, 4)`                                                                      |
| Backdrop       | camera `tone(1, 5)`, lens `tone(4)`; tilt `tone(2, 11)`                                                                                                |

**Exact motion.** Every hand-driven spring (glass, cursor, projector) moves by
its closed-form solution, `oscillate()` (`src/motion/core/math.ts`): the
damped harmonic oscillator solved over each frame, under-, critically or
over-damped. It is exact at any frame rate, needs no sub-steps, and keeps the
overshoot the lattice names (a fixed-step integrator loses some of it to
numerical damping).

A page keeps its own rhythm by **choosing**: which rung of `STAGGER`, which
curve, which `beat`, and its stage's `tempo` / `reach`. Search, a dense list,
staggers its rows at `STAGGER.item`; the account charts step their bars at
`STAGGER.word`. A value the ladder does not have goes into `pace.ts` first.

**Scroll**: the page scrolls natively; there is no smooth-scroll driver. The
backdrop drifts down 13% and closes in (`screen` scale 1.055) over the first
screen of scroll.

## 6.7 Do and don't

- **Blur only through `rise`.** Entrances develop out of focus (`rise`, 13 / 8 /
  5px) and settle once; nothing else animates blur. Never on glass or a glass
  ancestor (it smears the frost), never in a hover, follow or scroll drift,
  which would repaint every frame.
- Never blur or scale the canvas inside the masked hero picture (a pixel seam at
  the foot): move the `screen` slot.
- Never blur a masked text (`text.mask`): the clip cuts the blur into a sliver
  under each word.
- `scroll` drift composes with `enter`; keep them on different properties.
- No `requestAnimationFrame` loop or smooth-scroll library of your own: use
  `mountScene` (`src/motion/core/scene.ts`) and the engine
  (`src/motion/core/engine.ts`). ESLint rejects one outside the files listed in
  `ANIMATION_LOOPS` (`scripts/design-rules.mjs`).
- CSS writes no duration or curve of its own: stylelint rejects one that is not
  a token (`var(--beat--2)`, `var(--curve-settle)`; `0s` is free). Only the
  engine's own effects under `src/motion` keep their timing (the ticker), the
  way they keep their own loops.
- The animation library is imported only through `@/motion/index` (ESLint).
- Leave a page with `useDockActions().navigate` (or `DockLink`), which waits for
  the stage, not `router.push`.
- After editing a stage file, dev SSR may serve the old module for a minute and
  throw a hydration mismatch: re-check before chasing it.

## 6.8 Modules

| Module        | Motion                                                                                                                                                                                                                                                                                                                                               |
| ------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dock          | `src/design/dock/motion.ts` (springs for glass, credits-roll for words) + `styles/dock.css` (arrival rise, deck fold, control warmth 0.236s)                                                                                                                                                                                                         |
| Dock surfaces | the `surface` stage — blocks rise 8px after the glass blooms (0.236s, then 0.618s), 55ms apart by their place; rows by `index`, restarting every 8; tiles rise 8px from 0.96, restarting every 9; a swapped view lifts 5px and fades (0.146s)                                                                                                        |
| Dock actions  | `dock/action.tsx` (section 7.1)                                                                                                                                                                                                                                                                                                                      |
| Modal         | `framework.theme.ts` (modal) — the frame travels (center: 13px up from 0.96; edges 21px, sides 34px) on a 1s spring (`beat(0)`) and never fades; its visibility goes down as `--modal-glass` to the panel (`.modal-panel` in `styles/liquid.css`, 0.382s); header, body, footer rise 13px over 1s from 0.146s, 55ms and 89ms apart; leaves in 0.382s |
| Context menu  | `framework.theme.ts` (context menu) — blooms from its corner (0.94 → 1, 0.618s spring, no bounce; fades in 0.236s), rows rise 5px over 0.618s, 55ms apart after 0.09s; leaves to 0.97 in 0.236s; a pressed row gives to 0.98                                                                                                                         |
| Toast         | `framework.theme.ts` (notification) — rises 13px from under the dock on a 1s spring (`beat(0)`), fades in 0.382s, leaves lifting 5px in 0.382s                                                                                                                                                                                                       |
| Select menu   | `select.tsx` — grows out of its trigger (up or down) on `FEEL.open` and goes back on `FEEL.close`; the trigger's words blur out and the options blur in, row by row (section 9.9)                                                                                                                                                                    |

`moduleMotion` follows the visitor's reduced-motion setting
(`reducedMotion: "user"`): reduced, every module transition is instant. Modules
import from `tokens/motion.ts`: it re-exports `beat` and the curves from
`pace.ts` and adds the module helpers (`TRAVEL`, `tween`, `spring`, `at`,
`away`, `here`). Its `STAGGER` is the page ladder one rung down (`item` =
`word`, `line` = `item`, `step` = `row`), bound to `pace.ts`, not a second set
of numbers. Why two files: pages compile their stage to CSS, while modules
(dock, modal, toast, menus) animate through the framework's motion API, which
wants tween and spring objects. `pace.ts` holds the values; `tokens/motion.ts`
only puts them in that shape, and its one set of numbers of its own is `TRAVEL`.
A missing time or curve goes into `pace.ts`, never into `tokens/motion.ts`. A
module's glass is the element that moves: never fade or scale an ancestor of it
(the modal's frame is one, hence `--modal-glass`).

## 6.9 Pieces with their own time

Isolated from the page contract; they keep their own clocks:

- The cursor and reticle (`src/motion/effects/cursor.tsx`, `cursor.css`). The cursor's glass is fitted to what is painted
  (`shapeOf`): a round avatar in a bare link is a circle, a pill a pill; over a
  target too large to wrap it stays a drop, a little fuller.
- Glass touch (`src/design/liquid-glass.theme.ts` (`TOUCH`)) and glass thumbs
  (`liquid-glass.theme.ts`).
- WebGL: the backdrop projection (`webgl/projection.tsx`, `webgl/projector.ts`,
  `webgl/gl.ts`; textures capped at 2560px, decoded off-thread) and the
  Top 100 wall's scene (`core/scene.ts`).
  The projector's opening: the first picture arrives out of focus, a little
  pushed in and under-exposed, and racks into place over `beat(1)` (the
  `uIntro` uniform, off under reduced motion). Resting, the camera breathes
  (a slow hand-held sway and a hair of roll), the dolly parallaxes by depth
  (distance from the vanishing area, the picture's own light and the
  vertical), and the grade splits the picture by its own mood (cool
  shadows, warm lights, `GRADE`).
- The cursor's words roll in `cursor.css` (`ticker-in` / `-out`), and a card's
  glass lens waits (`data-reticle-wait`) until the cursor's frame is nearly on
  it.
- The idle `Intermission` (`src/screen/detail/intermission.tsx`).
- Leaning toward the pointer, in two mechanisms on purpose:
  - media cards (`src/motion/effects/tilt.tsx`): one listener for the
    whole app, mounted in `src/app/providers.tsx`, writes `--tilt-x` /
    `--tilt-y` on the hovered `.cine-card` frame and `cinema.css` eases it.
    Cards are many, so it costs one listener and no React; a new card leans by
    being a `.cine-card`, with no code of its own;
  - single objects (`effects/tilt.tsx`): `Tilt` (a spring lean plus glare, the
    artwork). Use it for one object that should feel physical, never on a grid.
- The page's light is the framework's ambient palette (`src/motion/choreography/stage.tsx`).

Curves for these come from `bezier()` in `src/motion/core/math.ts`.

## 6.10 Verifying motion

Check motion with timed screenshots or a CDP screencast in a real browser, not
by counting animations; check every page that shares a stage or the dock, in
every role, before calling it done.

## 6.11 Softness: nothing changes in one frame

`styles/interaction.css` gives every control, and every element carrying a
`hover:` class, a transition on colour, fill, border, decoration,
`fill`/`stroke` and box-shadow (`--soft-props`), plus opacity where a class
swaps it (`hover:opacity-*`). Coming in takes `--soft-in` (0.382s), going back
`--soft-out` (0.618s), both on `--soft-ease` (`TOUCH`). `ui-iris` fills and the
dock's controls use the same tokens. It sits in `@layer base` under `:where()`,
so any rule of a component's own wins.

- A stage role with touch moves keeps the softness: `choreography/choreo.ts`
  appends the soft properties to its `transition-property` at the soft pace.
- Transforms are never in it: they belong to the stages.
- Opacity is only softened where a class swaps it, so the motion library and
  springs, which write opacity per frame, are never held back. A spring-driven
  element that would match takes `data-spring` to opt out.
- Never add a `transition-*` utility to undo it on a control; a snap is a bug.
