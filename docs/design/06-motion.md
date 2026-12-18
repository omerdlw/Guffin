# 6. Motion

There is one way to move. No page keeps a rhythm of its own: its content racks
into focus once, as one, and then holds still. After that only two things
move: the picture behind a page, which comes up once it has loaded and drifts
as the page scrolls, and what a hand touches, which answers on a named spring.

**Source of truth:** `src/motion/choreography/pace.ts` (the springs, the two
curves, the picture's entrances), `src/motion/motion.ts` (`HAND`: what a hand
does to the things every page shares), `src/motion/choreography/stage.tsx`
(`defineStage`), `src/design/tokens/motion.ts` (the same springs for modules).
Section 6.13 maps every file in `src/motion`.

No `transition-*`, `duration-*`, `ease-*` or `animate-*` class exists
(ESLint). CSS reads the vocabulary from `styles/tokens/motion.css`, generated
from `pace.ts`: `--spring-touch` / `-snappy` / `-smooth` / `-heavy` with their
`-time`, `--curve-light`, `--curve-exit`, `--stagger`, `--pan-time`.

## 6.1 The contract

- **Components name their roles; the stage owns the motion.** A component
  marks what it is: `<Part name="poster">`, `<Section cue="lists">`. Shared
  components carry a **kind** and **slots** instead (section 6.4).
- **A page names its roles in its own `theme.tsx`** with `defineStage`
  (`src/motion/choreography/stage.tsx`; types in
  `src/motion/choreography/choreo.ts`). A role with no moves renders still.
- **The stage compiles to CSS.** One stylesheet per scope, scoped to
  `[data-choreo=scope]`, hoisted into the server-rendered head as a React 19
  `<style href precedence>`. JavaScript sets no frame.
- **Every page shares the same hand** (`HAND`, `motion.ts`): media cards,
  buttons, segmented tabs and carousel arrows press and rest alike on every
  stage; a stage's own `kinds` are ignored. A stage may add `hover`, `press`,
  `rest` and `follow` to its own parts. `enter` and `scroll` are dropped on
  every part but the picture (`PICTURE`: `backdrop`, `iris`).
- **Reduced motion** is the one global rule: every role keeps opacity only,
  an entrance lasts at most 0.3s, a touch beat at most 0.2s, and a drift is
  dropped.

<!-- tokens:stages -->

| Stage scope | File                                 | Carries                                      |
| ----------- | ------------------------------------ | -------------------------------------------- |
| `account`   | `src/social/account/theme.tsx`       | The profile and every tab                    |
| `company`   | `src/screen/company/theme.tsx`       | The company page; only its picture moves     |
| `detail`    | `src/screen/detail/theme.tsx`        | Movie, series, season, reviews               |
| `explore`   | `src/discover/explore/theme.tsx`     | Discover: filters and a grid, still          |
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

A new page with a picture copies this shape (or
`src/screen/company/theme.tsx`):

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

It returns typed components:

| Export          | What                                                                                                                                                              |
| --------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `StageRoot`     | Wraps the page; `light` is the picture that lights it (section 3.1): a URL, `null` for neutral, left out to keep the current light; `lightLinger`, `lightPalette` |
| `SurfaceRoot`   | The same stylesheet inside the dock, with no light and no entrance                                                                                                |
| `Style`         | The stylesheet alone, to load it ahead of what uses it                                                                                                            |
| `Part`          | `name`, `index` (the entrance order, `--i`), `as`                                                                                                                 |
| `Section`       | `cue`, `as`                                                                                                                                                       |
| `Text`, `Bloom` | A string rendered as a part                                                                                                                                       |
| `Expose`        | Like `Text`, inline-block, and can `truncate`                                                                                                                     |
| `Header`        | A section heading: `title`, `actions`, `progress`; a rule only when actions or a meter stand across from the title                                                |
| `Count`         | A number among the facts: `value`, `format`                                                                                                                       |
| `Swap`          | Swapped content: `id`, `cue`; the new view replaces the old in place                                                                                              |
| `Deck`          | Several views (`views`, `shown`)                                                                                                                                  |
| `WallStage`     | A full-screen wall (the spotlight scenes) and the page under it                                                                                                   |
| `usePart(name)` | `{ "data-part": name }` for an element you render yourself                                                                                                        |

## 6.3 `Moves`: what a role does

| Key      | Type                 | Meaning                                                                             |
| -------- | -------------------- | ----------------------------------------------------------------------------------- |
| `enter`  | `Enter`              | The picture's entrance, once it is ready (section 6.5); picture only                |
| `scroll` | `Drift`              | The one scrubbed motion: `{ to, from?, range, on: "page" \| "view" }`; picture only |
| `hover`  | `Beat`               | A look + `duration` + `ease`, inside `(hover: hover)`                               |
| `press`  | `Beat`               | On `:active`, not disabled                                                          |
| `rest`   | `{ duration, ease }` | Return to rest; default: the hover's curve, 1.5× slower                             |
| `origin` | string               | `transform-origin`                                                                  |
| `follow` | `Follow`             | Glide properties something else sets: `{ of: [...], duration, ease }`               |
| `slots`  | per slot             | The same moves for pieces inside, answering the role's own touch                    |

A **Look** is `x`, `y` (px or CSS length), `scale` (number, string or
`[x, y]`), `rotate`, `opacity`, and `bright` and `saturate` (filters). A beat
takes its `duration` and `ease` from a named spring: `...spring("touch")`.

- Touch states transition only `translate`, `scale`, `rotate`, `opacity` and
  `filter`, as individual properties. Cascade: rest < hover < press.
- A hover that sets `opacity` also uncovers its part for keyboard focus within.
- No focus beat: focus draws the one focus look (section 7.2).
- `follow.of` takes the `Followed` properties in `choreo.ts`. Components carry
  no follow motion of their own (the highlight fill jumps); they move only
  through `follow`.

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

A new kind or slot is added to `KINDS` / `SLOTS` in `choreography/choreo.ts`.

## 6.5 The picture

**The content's entrance.** Inside a `StageRoot` (`data-entrance`) every
top-level part but the backdrop racks into focus once: a fade and a blur
(`page-focus`, `page-fade` in `interaction.css`; dials `--enter-*`; order by
`index`). A page with no parts fades its `main`. It waits for the backdrop's
picture, and behind a hand-off for the poster's light to start going down
(`html[data-hand-light]`). Reduced motion skips it.

**The picture's entrance.** `backdrop(entrance)` (`pace.ts`) gives a stage's
`backdrop` part its whole motion: the entrance, played once the picture has
loaded (`on: "ready"`: the nearest `data-ready`, with a 2.5s fallback), and the
drift, which carries the picture down 13% and closes in (`screen` scale 1.055)
over the first screen of scroll.

| Entrance     | What it is                                                                              | Pages                               |
| ------------ | --------------------------------------------------------------------------------------- | ----------------------------------- |
| `premiere()` | The picture's layer fades in; the projector brings up its light; the spill follows      | Home, film, series, person, profile |
| `expose()`   | Dark and slightly close, the picture lights up while it pulls back (no projector light) | Company                             |

The projector's premiere (`PROJECTION_PREMIERE`, `webgl/projector.ts`) lights
the brightest areas first, far out of focus, then racks to sharp; without
WebGL only the CSS fade plays, and a picture already on screen does not play
it again. Home adds the reel's `iris` drift and fades the picture as it
drifts.

## 6.6 Springs

Every spring is SwiftUI's pair, `{ duration, bounce }`, so a value carries to
the iOS app. Nothing else writes a duration, curve, stiffness, damping or
mass for a move.

<!-- tokens:springs -->

| Spring   | Duration | Bounce | Rests in | For                                         |
| -------- | -------- | ------ | -------- | ------------------------------------------- |
| `touch`  | 0.25s    | 0      | 0.368s   | Press, hover and small state changes        |
| `snappy` | 0.35s    | 0.15   | 0.49s    | Dock and module moves, labels, icons        |
| `smooth` | 0.55s    | 0      | 0.808s   | Page parts, pictures, lists                 |
| `heavy`  | 0.9s     | 0.1    | 1.206s   | Large pictures and the page's first arrival |

<!-- /tokens:springs -->

- `spring(name)` gives a stage the sampled `linear()` curve and the time the
  spring takes to rest; `tokens/motion.ts` gives modules the same pair as a
  framer spring.
- `exit(name)` is the way out: 60% of the arrival on `--curve-exit`, never
  bouncing.
- `EASE_LIGHT` is light and colour coming up on a picture. `STAGGER` is 40ms.
- Press is `scale: 0.96` on `touch` (0.97 for a media card).

**Following a hand** is not a transition. The glass touch and thumbs, the
cursor and the projector write their own springs as the same pair; `feel()`
(`src/motion/core/math.ts`) turns it into stiffness and damping and
`oscillate()` solves it exactly per frame at any frame rate. `npm test`
rejects a hand-written stiffness, damping or mass, and a `HAND` beat that is
not a named spring.

## 6.7 Do and don't

- **Pick a named spring, not numbers.** A new need goes into `pace.ts` first.
- A size (width, height, `grid-template-rows`, a layout move) never
  overshoots: `size(name)`. Swinging past its mark lays out and refits the
  glass twice; it shakes.
- Inside the dock, content snaps to its new size and the dock's height spring
  does the reveal; content on its own spring makes the dock chase it a frame
  late.
- A Web Animation (`hand-off.ts`) moves one transform per element and never
  composites (`composite: "add"`): nest a box per move. Give `clip-path` its
  own animation, or the transform leaves the compositor. Land on whole device
  pixels where it hands over to a picture the page draws.
- Never animate a full-screen filter: blur once, small (a canvas), and move
  or fade the result.
- No blur in a stage's move, a hover or a drift (`npm test`). The content's
  entrance (section 6.5) is the one animated blur.
- Never scale the canvas inside the masked hero picture (a pixel seam at the
  foot): move the `screen` slot.
- A `scroll` drift composes with `enter`; keep them on different properties.
- No `requestAnimationFrame` loop or smooth-scroll library of your own: use
  `mountScene` (`src/motion/core/scene.ts`), the engine's clock
  (`src/motion/core/engine.ts`) or `drive` (`liquid-glass.theme.ts`). ESLint
  rejects a loop outside the files in `ANIMATION_LOOPS`
  (`scripts/design-rules.mjs`).
- CSS times nothing by hand: stylelint rejects a duration or curve that is
  not a token (`var(--spring-snappy-time)`; `0s` is free). Only CSS under
  `src/motion` and the content's entrance keep their own timing.
- The animation library is imported only through `@/motion` (ESLint).
- Leave a page with `useDockActions().navigate` (or `DockLink`), not
  `router.push`.
- After editing a stage file, dev SSR may serve the old module for a minute
  and throw a hydration mismatch: re-check before chasing it.

## 6.8 Modules

| Module        | Motion                                                                                                                                                                                                              |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Dock          | `src/design/dock/motion.ts` + `styles/dock.css`: every spring 1.3× slower (`PACE`); cards on `smooth`, sizes on `size("snappy")`, controls on `snappy`. The deck never scales; its size runs on one spring (`DECK`) |
| Dock surfaces | The `surface` stage: rows fan their leaves, tiles glow; the dock's height spring reveals them                                                                                                                       |
| Dock actions  | `dock/action.tsx` (section 7.1)                                                                                                                                                                                     |
| Modal         | `framework.theme.ts`: the frame travels on `smooth` and never fades, so its glass keeps the page; header, body, footer follow 40ms apart                                                                            |
| Context menu  | `framework.theme.ts`: blooms from its corner on `snappy`, rows 40ms apart; a pressed row gives to 0.98                                                                                                              |
| Toast         | `framework.theme.ts`: rises from under the dock on `snappy`, leaves lifting 5px                                                                                                                                     |
| Select menu   | `select.tsx` (`ui-pop`): scales from 0.95 where it opened, on `touch`                                                                                                                                               |

Modules animate through the framework's motion API, which wants tween and
spring objects; `tokens/motion.ts` puts `pace.ts`'s values in that shape:
`spring(name)`, `size(name)` (never overshooting), `leave(name)`, `cover()`
(the opacity beside a move), `light()` (a backdrop), `TRAVEL`, `STAGGER`,
`at`, `away`, `here`. `moduleMotion` (`reducedMotion: "user"`) makes every
module transition instant under reduced motion.

**A module's glass is the element that moves:** never fade or scale its
ancestor. A glass reads the page through its nearest ancestor that is not
fully opaque, so under a fading wrapper it shows bare tint, then snaps to
glass. Where the framework fades a wrapper, the wrapper fades a number and the
glass fades itself: `.dock-controls` (`styles/dock.css`) turns
`--dock-controls` and `--dock-control` into each control's own opacity.

## 6.9 Pieces with their own time

Isolated from the page contract, on their own clocks; their curves come from
`bezier()` (`src/motion/core/math.ts`).

- **The cursor and reticle** (`src/motion/cursor/`). Pages speak to it only
  through `cursorProps()` (`src/motion/cursor/props.ts`): never spell a
  `data-cursor-*` or `data-reticle-*` attribute by hand.
  - `resolve.ts` finds what is under the hand only when that can change
    (pointer crossed an element, page scrolled, a cursor attribute changed),
    never on a timer; its `measure` reads the target's box every running
    frame. `findShape` fits the glass to what is painted: a circle round an
    avatar, a pill round a pill, a fuller drop over a target too large to
    wrap.
  - `physics.ts` holds the mechanics, pure and tested
    (`tests/cursor.test.ts`); `cursor.tsx` draws.
  - The glass is four edges on exact springs. Free, they follow the hand
    (`FOLLOW`), aiming a little ahead by its speed; wrapping, an edge going
    out leads (`LEAD`) and one coming in trails (`TRAIL`).
  - A free drop stretches along its travel, area kept, and settles with one
    wobble (`JELLY`); a wrapped glass never stretches and leans at most 3px
    toward the hand. Stepping off a target keeps it until the hand is 14px
    past: the hold is spatial, not timed.
  - The free drop is a 32px lens, only scaled; the wrapping glass is laid out
    in coarse steps while moving (`quantise`) and exactly at rest. The loop
    stops at rest.
  - Its words roll in `cursor.css` (`ticker-in` / `-out`); a card's glass lens
    waits until the cursor's frame is nearly on it.
- **Nothing else follows the pointer:** cards and posters stay flat and no
  sheen tracks the hand, so the cursor always wraps a still box.
- **Glass touch and glass thumbs** (`src/design/liquid-glass.theme.ts`).
- **WebGL:** the backdrop projection (`webgl/projection.tsx`,
  `webgl/projector.ts`, `webgl/gl.ts`; textures capped at 3840px, decoded off
  the main thread) and the Top 100 wall's scene (`mountScene`). At rest the
  camera breathes (a slow sway, a hair of roll), the dolly parallaxes by
  depth, and the grade splits the picture by its mood (`GRADE`).
- **The home reel's clock** (`useReelClock`, `src/discover/home/reel.tsx`): a
  targetless Web Animation that holds each picture for `REEL_HOLD`, paused
  while the reel is out of view, the tab hidden, the programme pointed at or
  focused, or the reader pressed pause.
- **The idle `Intermission`** (`src/screen/detail/intermission.tsx`).
- **Reading light** (`effects/read.tsx`): `Read text={…}` lights a paragraph
  word by word as it crosses the screen (a view timeline, opacity only).
  Without scroll timelines or under reduced motion the words are just there.
- **Film grain** (`effects/grain.tsx`) does not move: one fixed layer of
  noise at `Z_INDEX.GRAIN`, dosed `projection` (home), `titles` (film,
  series) or `fine` (person), off on a coarse pointer or a narrow screen.

## 6.10 Verifying motion

Check motion with timed screenshots or a CDP screencast in a real browser,
not by counting animations, on every page that shares the stage or the dock.

## 6.11 Softness: nothing changes in one frame

`styles/soft.css` (generated from `src/design/tokens/interaction.ts`) gives
every control (`CONTROL_SELECTOR`) and every element with a `hover:` class a
transition on `SOFT_PROPERTIES` (colour, background, border, decoration,
`fill`/`stroke`, box-shadow), plus opacity where `hover:opacity-*` swaps it.
It runs on `--soft-time` / `--soft-ease` (the `touch` spring) both ways, in
`@layer base` under `:where()`, so a component's own rule wins.

- A stage role with touch moves keeps it: `choreography/choreo.ts` appends
  `SOFT_PROPERTIES` to its `transition-property`. The cursor answers the same
  `CONTROL_TAGS` and `CONTROL_ROLES`.
- Not in it: the focus outline (it springs on its own, section 7.2),
  transforms (the stages'), and opacity a spring writes per frame.
- Never undo it on a control with a `transition-*` utility; a snap is a bug.

## 6.12 Scroll and the wheel

**While the page scrolls, the main thread stays free.** Scrolling writes no
React state and reads no layout from script; a scroll listener records a
number and leaves the rest to an observer callback, one frame or rest. The
wheel is the browser's own, and the only scrubbed motion is a `scroll` drift,
a scroll timeline on the compositor (`transform`, `opacity`).

**Measure** on `next build && next start`, never dev: record a performance
trace while scrolling a fresh load and look for dropped frames and long
animation frames.

## 6.13 Map of `src/motion`

Four layers, read from the bottom up. A page's `theme.tsx` only names its
roles and its picture's moves; everything under it is here.

```text
        page (theme.tsx)  ── names its roles and its picture's moves
              │
 ┌────────────▼─────────────┐
 │ 2  choreography/         │  vocabulary + compiler: roles → CSS
 └────────────┬─────────────┘
 ┌────────────▼─────────────┐   ┌──────────────────────────────────┐
 │ 1  core/                 │   │ 3  cursor/, effects/ (own clock) │
 │ clock, physics, scene    │◄──┤ 4  webgl/            (own clock) │
 └──────────────────────────┘   └──────────────────────────────────┘
```

`src/motion/index.ts` (`@/motion`) is the only door to the animation library
for the rest of the app; it also gives `useReducedMotion` and `FINE_POINTER`.

**1. `core/`: the engine**

| File        | What                                                                                                                                          |
| ----------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| `engine.ts` | `sharedEngine()`: one `Engine` with `clock`, `scroll`, `viewport`, `pointer`, `reduced`; `afterPaint`, `REDUCED_MOTION_QUERY`, `FINE_POINTER` |
| `react.tsx` | `useEngine`, `useReducedMotion`                                                                                                               |
| `scene.ts`  | `mountScene`: the loop for a canvas, stopped while it is out of view                                                                          |
| `math.ts`   | `feel({ duration, bounce })` → stiffness and damping, `oscillate()` (the exact spring), `bezier()`, `clamp`                                   |

**2. `choreography/`: the vocabulary and its compiler**

| File          | What                                                                                                                                                                  |
| ------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `pace.ts`     | `SPRINGS`, `spring()`, `exit()`, `EASE_LIGHT`, `EASE_EXIT`, `STAGGER`, `PAN_TIME`; the picture's entrances `premiere()`, `expose()` and its whole motion `backdrop()` |
| `stage.tsx`   | `defineStage` (section 6.2), `useStageLight` (the page's light), `useWall`                                                                                            |
| `choreo.ts`   | The types (`Moves`, `Enter`, `Look`), `KINDS` / `SLOTS`, and `compile`, which writes the stylesheet                                                                   |
| `hand-off.ts` | A poster's flight from the page into the dock (Web Animations): `listenForHand`, `landHand`                                                                           |
| `motion.ts`   | (one level up, `src/motion/motion.ts`) `HAND`, the touch every page shares, and `PICTURE`, the parts that may enter and drift                                         |

The stage files are listed in section 6.1.

**3. `cursor/` and `effects/`: small pieces on their own clock**

| File                | What                                                                 |
| ------------------- | -------------------------------------------------------------------- |
| `cursor/cursor.tsx` | The cursor and reticle (`Cursor`); its glass fits the target's shape |
| `cursor/resolve.ts` | What is under the hand, and its shape (`resolve`, `findShape`)       |
| `cursor/physics.ts` | Springs, speed, stretch: pure and tested                             |
| `cursor/props.ts`   | `cursorProps()` and `CursorMode`: the only way a page speaks to it   |
| `effects/grain.tsx` | Film grain (`Grain`, dose `projection` / `titles` / `fine`)          |
| `effects/read.tsx`  | `Read`: lights a paragraph word by word as it scrolls                |

**4. `webgl/`: the backdrop projector**

| File             | What                                                                                         |
| ---------------- | -------------------------------------------------------------------------------------------- |
| `projection.tsx` | The React wrapper (`Projection`, `useScrollY`)                                               |
| `projector.ts`   | The shader (`project`): the opening focus pull, the camera's breath, depth parallax, `GRADE` |
| `gl.ts`          | Program and texture helpers, exposure                                                        |

**Which layer takes a request:**

| Request                             | Layer                                                         |
| ----------------------------------- | ------------------------------------------------------------- |
| A part's hover or press             | 2: the stage's `theme.tsx`, on a named spring                 |
| The picture's entrance              | 2: `pace.ts` (`premiere`, `expose`)                           |
| Something that follows the hand     | 3: `cursor/` or `effects/`, on `{ duration, bounce }` springs |
| The picture's light, camera, shader | 4: `webgl/projector.ts`                                       |
| A new loop or canvas scene          | 1: `mountScene`, `engine.clock`                               |
