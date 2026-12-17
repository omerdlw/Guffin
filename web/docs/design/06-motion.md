# 6. Motion

There is one way to move. A page's content is there as soon as it is drawn:
nothing enters, nothing is held back for a cue, and no page keeps a rhythm of
its own. Only two things move: the picture behind a page, which comes up once
it has loaded and drifts as the page scrolls, and what a hand touches, which
answers on a named spring.

**Source of truth:** `src/motion/choreography/pace.ts` (the springs, the two
curves, the picture's entrances), `src/motion/motion.ts` (what a hand does to
the things every page shares, `HAND`), `src/motion/choreography/stage.tsx`
(`defineStage`), `src/design/tokens/motion.ts` (the same springs for modules).

No `transition-*`, `duration-*`, `ease-*` or `animate-*` class exists
(`--ease-*: initial`). CSS reads the vocabulary as tokens
(`styles/tokens/motion.css`, generated from `pace.ts` by `npm run tokens`):
`--spring-touch` / `-snappy` / `-smooth` / `-heavy` with their `-time`,
`--curve-light`, `--curve-exit`, `--stagger` and `--pan-time`; the softness
tokens `--soft-time` and `--soft-ease` (section 6.11) point at them.

## 6.1 The contract

- **Components name their roles; the stage owns the motion.** A component
  marks what it is: `<Part name="poster">`, `<Section cue="lists">`. Shared
  components carry a **kind** and **slots** instead (section 6.4).
- **A page names its roles in its own `theme.tsx`** with `defineStage`
  (`src/motion/choreography/stage.tsx`; types in
  `src/motion/choreography/choreo.ts`). A role with no moves renders still.
- **The stage compiles to CSS, not JavaScript.** One stylesheet per scope,
  scoped to `[data-choreo=scope]` and hoisted into the server-rendered head as
  a React 19 `<style href precedence>`. JavaScript sets no frame.
- **Every page shares the same hand** (`HAND`, `motion.ts`): media cards,
  buttons, segmented tabs and carousel arrows press and rest the same way on
  every stage. A stage may add what a hand does to its own parts (`hover`,
  `press`, `rest`, `follow`); any entrance it writes on a part other than the
  picture is ignored.
- **Reduced motion** is the one global rule: under
  `prefers-reduced-motion: reduce` every role keeps opacity only, an entrance
  lasts at most 0.3s and a scroll drift is dropped.

<!-- tokens:stages -->

| Stage scope | File                                 | Carries                                      |
| ----------- | ------------------------------------ | -------------------------------------------- |
| `account`   | `src/social/account/theme.tsx`       | The profile and every tab                    |
| `company`   | `src/screen/company/theme.tsx`       | The company page; only its picture moves     |
| `detail`    | `src/screen/detail/theme.tsx`        | Movie, series, season, reviews               |
| `feature`   | `src/screen/detail/feature.tsx`      | A film's page: the picture, then the rest    |
| `home`      | `src/discover/home/theme.tsx`        | The home page; its reel's picture and iris   |
| `legal`     | `src/app/(legal)/_content/theme.tsx` | Privacy and terms: roles only, still         |
| `person`    | `src/screen/person/theme.tsx`        | The person page; the face handed to the dock |
| `salon`     | `src/discover/top-100/shell.tsx`     | Top 100: the chrome around the scene         |
| `search`    | `src/discover/search/theme.tsx`      | The search surface: what follows the query   |
| `serial`    | `src/screen/detail/feature.tsx`      | A series' page: the film page's choreography |
| `surface`   | `src/design/dock/surface.tsx`        | A dock surface's rows, tiles and blocks      |

<!-- /tokens:stages -->

## 6.2 `defineStage`

A page with a picture has this shape; copy it for a new one:

```tsx
"use client";

import type { ReactNode } from "react";
import { backdrop, premiere } from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

const PAGE = defineStage({
  scope: "page",
  parts: ["backdrop", "title", "prose"],
  sections: ["block"],
  motion: {
    parts: {
      backdrop: backdrop(premiere()),
    },
  },
});

export const PagePart = PAGE.Part;

export function PageStage({ children }: { children: ReactNode }) {
  return <PAGE.StageRoot light={null}>{children}</PAGE.StageRoot>;
}
```

The page renders the stage's components, which only name roles:

```tsx
<PageStage>
  <main className="ui-scene">
    <PagePart name="title" as="h1">
      {title}
    </PagePart>
  </main>
</PageStage>
```

| Option              | What it sets                                                           |
| ------------------- | ---------------------------------------------------------------------- |
| `parts`, `sections` | The role names the page may use (typed)                                |
| `scope`             | The stylesheet's scope; without it the stage writes no stylesheet      |
| `motion`            | `parts`: the picture's moves (`backdrop`, `iris`) and a hand's moves   |
| `handoff`           | How a picture picked up on the page before flies into this page's dock |

It returns the stage's typed components:

| Export          | What                                                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StageRoot`     | Wraps the page; `light` is the picture that lights it (section 3.1): a URL, `null` for neutral, left out to keep the current light; `lightLinger`, `lightPalette` |
| `SurfaceRoot`   | The same stylesheet inside the dock, with no light                                                                                                                |
| `Part`          | `name`, `index`, `as`                                                                                                                                             |
| `Section`       | `cue`, `as`                                                                                                                                                       |
| `Text`, `Bloom` | Text in a part, split into words for the parts that style words                                                                                                   |
| `Expose`        | Like `Text`, inline-block, and can `truncate`                                                                                                                     |
| `Header`        | A section heading: `title`, `actions`, `progress`; a rule only when actions or a meter stand across from the title                                                |
| `Count`         | A number among the facts: `value`, `format`                                                                                                                       |
| `Swap`          | Swapped content: `id`, `cue`; the new view replaces the old in place                                                                                              |
| `Deck`          | Several views (`views`, `shown`)                                                                                                                                  |
| `WallStage`     | A full-screen wall (the spotlight scenes) and the page under it                                                                                                   |
| `usePart(name)` | `{ "data-part": name }` for an element you render yourself                                                                                                        |

## 6.3 `Moves`: what a role does

| Key      | Type                 | Meaning                                                               |
| -------- | -------------------- | --------------------------------------------------------------------- |
| `enter`  | `Enter`              | The picture's entrance, once it is ready (section 6.5); picture only  |
| `scroll` | `Drift`              | The one scrubbed motion: `{ to, from?, range, on: "page" \| "view" }` |
| `hover`  | `Beat`               | A look + `duration` + `ease`, inside `(hover: hover)`                 |
| `press`  | `Beat`               | On `:active`, not disabled                                            |
| `rest`   | `{ duration, ease }` | Return to rest; default: the hover's curve, 1.5× slower               |
| `origin` | string               | `transform-origin`                                                    |
| `follow` | `Follow`             | Glide properties something else sets: `{ of: [...], duration, ease }` |
| `slots`  | per slot             | The same moves for pieces inside, answering the role's own touch      |

A **Look** is `x`, `y` (px or CSS length), `scale` (number, string or
`[x, y]`), `rotate`, `opacity`, and `bright` and `saturate` (filters). A beat's
`duration` and `ease` come from a named spring: `...spring("touch")`.

Touch states transition only `translate`, `scale`, `rotate`, `opacity` and
`filter`, as individual properties. A hover that uncovers something (it sets
`opacity`) uncovers it for keyboard focus within too. Cascade: rest < hover <
press. There is no focus beat: focus draws the one focus look (section 7.2).

`follow.of` may be `color`, `background-color`, `transform`, `translate`,
`scale`, `opacity`, `filter`, `width`, `height`, `flex-grow`, `visibility`,
`grid-template-rows`. Guffin's components carry no follow motion of their own
(the highlight fill jumps), so they move only through `follow`.

## 6.4 Kinds and slots

| Kind        | Selector              | Carried by                       |
| ----------- | --------------------- | -------------------------------- |
| `media`     | `[data-kind="media"]` | `MediaCard`                      |
| `button`    | `.choreo-button`      | Every `Button` (its recipe base) |
| `arrow`     | `.choreo-arrow`       | Carousel arrows                  |
| `segmented` | `.choreo-segmented`   | Segmented controls               |

| Slot                        | Selector                                                 | What                                                  |
| --------------------------- | -------------------------------------------------------- | ----------------------------------------------------- |
| `frame`, `image`, `caption` | `[data-slot="frame"]` (+ `img`), `[data-slot="caption"]` | A media card's pieces                                 |
| `picture`                   | `[data-slot="picture"]`                                  | The backdrop's image layer                            |
| `screen`                    | `[data-slot="screen"]`                                   | The hero's clipping box: scale the picture here       |
| `spill`                     | `[data-slot="spill"]`                                    | The picture's light on the page under a tall backdrop |
| `tab`                       | `[role="tab"]`                                           | A tab bar's tabs                                      |
| `thumb`, `icon`             | `[data-slot=…]`                                          | A result row's thumbnail; an icon                     |
| `folder`, `leaf`            | `[data-slot=…]`                                          | The cast stack (detail): seat and posters             |
| `spine`, `shade`            | `[data-slot=…]`                                          | A line and a shade a part moves on a hover            |

A new slot or kind is added to `KINDS` / `SLOTS` in `choreography/choreo.ts`.

## 6.5 The picture

A page's content comes in once, racking into focus: a fade over most of the
move and a blur over the whole (`page-focus`, `page-fade` in
`interaction.css`, on each child of the stage root's `data-entrance`; dials
`--enter-*`). It waits for the backdrop's picture, and behind a hand-off for
the poster's light to start going down (`html[data-hand-light]`). The picture behind it has its own entrance. `backdrop(entrance)`
(`pace.ts`) gives a stage's `backdrop` part its whole motion: the entrance,
played once the picture has loaded (`on: "ready"`, the nearest `data-ready`, a
2.5s fallback), and the drift, which carries the picture down 13% and closes
in (`screen` scale 1.055) over the first screen of scroll.

| Entrance     | What it is                                                                              | Pages                               |
| ------------ | --------------------------------------------------------------------------------------- | ----------------------------------- |
| `premiere()` | The picture's layer fades in; the projector brings up its light; the spill follows      | Home, film, series, person, profile |
| `expose()`   | Dark and slightly close, the picture lights up while it pulls back (no projector light) | Company                             |

The projector's own premiere (`PROJECTION_PREMIERE` in `webgl/projector.ts`)
lights a picture's brightest areas first, far out of focus, then racks to
sharp; a browser without WebGL sees only the CSS fade. A picture that was
already on screen does not play it again. Home adds the reel's iris, a scroll
drift on its own `iris` part, and lets the picture fade as it drifts.

## 6.6 Springs

Every spring is the pair SwiftUI uses, `{ duration, bounce }`, so a value
carries to the iOS app. Nothing writes a stiffness, damping or mass, and
nothing else writes a duration or a curve for a move.

<!-- tokens:springs -->

| Spring   | Duration | Bounce | Rests in | For                                         |
| -------- | -------- | ------ | -------- | ------------------------------------------- |
| `touch`  | 0.25s    | 0      | 0.368s   | Press, hover and small state changes        |
| `snappy` | 0.35s    | 0.15   | 0.49s    | Dock and module moves, labels, icons        |
| `smooth` | 0.55s    | 0      | 0.808s   | Page parts, pictures, lists                 |
| `heavy`  | 0.9s     | 0.1    | 1.206s   | Large pictures and the page's first arrival |

<!-- /tokens:springs -->

`spring(name)` gives a stage the sampled `linear()` curve and the time the
spring takes to rest; `tokens/motion.ts` gives modules the same pair as a
framer spring. `exit(name)` is the way out: 60% of the arrival on
`--curve-exit`, never bouncing. `EASE_LIGHT` is light and colour coming up on
a picture. `STAGGER` is 40ms. Press is `scale: 0.96` on `touch` (0.97 for a
media card).

**Following a hand** is not a transition. The glass touch and thumbs, the
cursor and the projector each keep springs of their own,
written as the same `{ duration, bounce }` pair and turned into stiffness and
damping by `feel()` (`src/motion/core/math.ts`), then solved exactly over each
frame by `oscillate()`, whatever the frame rate. `npm test` rejects a
stiffness, damping or mass written by hand, and a beat in `HAND` that is not a
named spring.

## 6.7 Do and don't

- **Pick a named spring, not numbers.** A new need goes into `pace.ts` first.
- A size (width, height, `grid-template-rows`, a layout move) never
  overshoots: `size(name)`. A size that swings past its mark lays its content
  out twice and the glass around it is refitted twice; it shakes.
- Inside the dock, content snaps to its new size and the dock's own height
  spring does the reveal. Content that grows on its own spring gives the dock
  a new size every frame, measured a frame late, and it stutters after it.
- A Web Animation (`hand-off.ts`) moves one transform per element and never
  composites (`composite: "add"`) onto another: nest a box per move. Animate
  `clip-path` on its own animation, never in the same keyframes as a
  transform, or the transform leaves the compositor with it. Land on whole
  device pixels where it hands over to a picture the page draws.
- Never animate a filter that covers the screen: blur it once, small (a
  canvas), and move or fade the result.
- Never animate blur.
- Never scale the canvas inside the masked hero picture (a pixel seam at the
  foot): move the `screen` slot.
- `scroll` drift composes with `enter`; keep them on different properties.
- No `requestAnimationFrame` loop or smooth-scroll library of your own: use
  `mountScene` (`src/motion/core/scene.ts`), the engine
  (`src/motion/core/engine.ts`) or `drive` (`liquid-glass.theme.ts`). ESLint
  rejects one outside the files listed in `ANIMATION_LOOPS`
  (`scripts/design-rules.mjs`).
- CSS writes no duration or curve of its own: stylelint rejects one that is
  not a token (`var(--spring-snappy-time)`, `var(--spring-snappy)`; `0s` is
  free). Only the engine's own effects under `src/motion` keep their timing.
- The animation library is imported only through `@/motion/index` (ESLint).
- Leave a page with `useDockActions().navigate` (or `DockLink`), not
  `router.push`.
- After editing a stage file, dev SSR may serve the old module for a minute
  and throw a hydration mismatch: re-check before chasing it.

## 6.8 Modules

| Module        | Motion                                                                                                                                                                                                                                                                                                                                                                                      |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dock          | `src/design/dock/motion.ts` (on a slower tempo, `PACE` 1.3x every spring; cards on `smooth`, sizes on `size("snappy")`, controls on `snappy`, words and opacity quick; the deck never scales, and its content keeps its end width and rides the top edge by a translate, not by layout; the deck's size runs on one spring (`DECK`) through a surface's open and close) + `styles/dock.css` |
| Dock surfaces | the `surface` stage: the glass grows out of what opened it; rows press like buttons                                                                                                                                                                                                                                                                                                         |
| Dock actions  | `dock/action.tsx` (section 7.1)                                                                                                                                                                                                                                                                                                                                                             |
| Modal         | `framework.theme.ts` (modal): the frame travels on `smooth` and never fades, so its glass keeps the page; header, body, footer follow 40ms apart; leaves quicker                                                                                                                                                                                                                            |
| Context menu  | `framework.theme.ts` (context menu): blooms from its corner on `snappy`, rows 40ms apart; a pressed row gives to 0.98                                                                                                                                                                                                                                                                       |
| Toast         | `framework.theme.ts` (notification): rises from under the dock on `snappy`, leaves lifting 5px                                                                                                                                                                                                                                                                                              |
| Select menu   | `select.tsx` (`ui-pop`): Base UI marks its first and last frame and it scales from 0.95 where it opened, on `touch`                                                                                                                                                                                                                                                                         |

`moduleMotion` follows the visitor's reduced-motion setting
(`reducedMotion: "user"`): reduced, every module transition is instant.
Modules import from `tokens/motion.ts`: `spring(name)`, `size(name)` (a
width, height or layout move: the spring's time, never overshooting),
`leave(name)`, `cover()` (the opacity beside a move), `light()` (a backdrop), `TRAVEL`,
`STAGGER`, `at`, `away`, `here`. Pages compile their stage to CSS, while
modules animate through the framework's motion API, which wants tween and
spring objects: `pace.ts` holds the values and `tokens/motion.ts` only puts
them in that shape. A module's glass is the element that moves: never fade or
scale an ancestor of it. A glass reads the page through its nearest ancestor
that is not fully opaque, so a fading wrapper shows it as bare tint until the
fade ends, then it snaps to glass. Where the framework fades a wrapper, the
wrapper fades a number and the glass fades itself: the dock's controls fade
`--dock-controls` and `--dock-control`, which `.dock-controls` in
`styles/dock.css` turns into each control's own opacity.

## 6.9 Pieces with their own time

Isolated from the page contract; they keep their own clocks:

- The cursor and reticle (`src/motion/cursor/`). Four parts, each with one
  job: `resolve.ts` says what is under the hand, asked only when that can
  change (the pointer crossed into another element, the page scrolled, a
  cursor attribute changed), never on a timer; its answer's `measure` reads
  the target's box every running frame, so the glass follows a target that
  moves; `physics.ts` holds the mechanics, pure and tested
  (`tests/cursor.test.ts`); `cursor.tsx` draws. The glass is four edges on
  exact springs: free, they follow the hand (`FOLLOW`), aiming a little ahead
  of it by its measured speed; wrapping a target, an edge going out leads
  (`LEAD`) and one coming in trails (`TRAIL`), so the glass reaches for the
  next target and draws in after. The hand's speed is read from every
  coalesced pointer event over a fixed time constant and fades by itself when
  the events stop. A free drop stretches along its travel and squashes
  across it by the same factor (one 2×2 matrix, the area kept), settling
  with one wobble (`JELLY`); a wrapped glass never stretches, and on a small
  control leans at most 3px toward the hand. Stepping off a target into the
  gap round it (a carousel's gutter) keeps it until the hand is 14px past
  it: the hold is spatial, not timed. The free drop is a refracting lens laid
  out once at 32px and only scaled; the wrapping glass is laid out in coarse
  steps while it moves (`quantise`) and exactly once it rests, so its
  refraction is rebuilt a few times per move rather than every frame. The
  loop stops at rest. The glass is fitted to what is painted (`findShape`):
  a round avatar in a bare link is a circle, a pill a pill; over a target too
  large to wrap it stays a drop, a little fuller. Pages speak to it only
  through `cursorProps()` (`src/motion/cursor/props.ts`): never spell a
  `data-cursor-*` or `data-reticle-*` attribute by hand.
- Glass touch and glass thumbs (`src/design/liquid-glass.theme.ts`).
- WebGL: the backdrop projection (`webgl/projection.tsx`, `webgl/projector.ts`,
  `webgl/gl.ts`; textures capped at 2560px, decoded off-thread) and the
  Top 100 wall's scene (`core/scene.ts`). Resting, the projector's camera
  breathes (a slow hand-held sway and a hair of roll), the dolly parallaxes by
  depth, and the grade splits the picture by its own mood (`GRADE`).
- The cursor's words roll in `cursor.css` (`ticker-in` / `-out`), and a card's
  glass lens waits until the cursor's frame is nearly on it.
- The home reel's clock (`useReelClock` in `src/discover/home/reel.tsx`): a Web
  Animation with no target that holds each picture for `REEL_HOLD` and stops
  while the reel is out of view, the tab is hidden, the programme is pointed at
  or focused, or the reader pressed pause.
- The idle `Intermission` (`src/screen/detail/intermission.tsx`).
- Nothing leans toward the pointer: cards and posters stay flat, and no
  sheen follows the hand across a picture. The cursor alone answers the
  pointer, so its glass always wraps a still box.
- Film grain (`effects/grain.tsx`, `grain.css`): one fixed layer of monochrome
  noise, only its transform moving. A page doses it: `projection` on the home
  page, `titles` on a film or series, `fine` on a person. Still under reduced
  motion; off on a coarse pointer or a narrow screen. It sits at
  `Z_INDEX.GRAIN`.
- Reading light (`effects/read.tsx`, `read.css`): `Read text={…}` lights a
  paragraph word by word as it crosses the screen (a view timeline, opacity
  only). Without scroll timelines or under reduced motion the words are simply
  there.

Curves for these come from `bezier()` in `src/motion/core/math.ts`.

## 6.10 Verifying motion

Check motion with timed screenshots or a CDP screencast in a real browser, not
by counting animations; check every page that shares a stage or the dock
before calling it done.

## 6.11 Softness: nothing changes in one frame

`styles/soft.css`, written by `npm run tokens` from
`src/design/tokens/interaction.ts`, gives every control (`CONTROL_SELECTOR`),
and every element carrying a `hover:` class, a transition on the soft
properties (`SOFT_PROPERTIES`: colour, background, border, decoration,
`fill`/`stroke` and box-shadow), plus opacity where a class swaps it
(`hover:opacity-*`). It takes `--soft-time` on `--soft-ease`, the `touch`
spring, both ways. It sits in `@layer base` under `:where()`, so any rule of a
component's own wins.

- A stage role with touch moves keeps the softness: `choreography/choreo.ts`
  appends the same `SOFT_PROPERTIES` to its `transition-property`, and the
  cursor answers the same `CONTROL_TAGS` and `CONTROL_ROLES`.
- The focus outline is not soft: it springs in on its own (chapter 7).
- Transforms are never in it: they belong to the stages.
- Opacity is only softened where a class swaps it, so springs that write
  opacity per frame are never held back.
- Never add a `transition-*` utility to undo it on a control; a snap is a bug.

## 6.12 Scroll and the wheel

**While the page scrolls, the main thread stays free.** Scrolling writes no
React state and reads no layout from script; anything a scroll listener does
beyond recording a number waits for an observer callback, one rAF or rest.
The only scrubbed motion is a `scroll` drift, a scroll timeline on the
compositor (`transform`, `opacity`).

**The wheel** is the browser's own: the page scrolls natively and no script
takes over scrolling.

**Measuring** is done on `next build && next start`, never dev. Paste
`scripts/scroll-probe.js` into the page and run
`await __scrollProbe({ speed: 1400 })` on a fresh load: it reports frames,
dropped frames (> 1.5 × the median) and long animation frames with their
scripts.
