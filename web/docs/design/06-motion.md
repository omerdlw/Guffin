# 6. Motion

Nothing animates by default. Each page writes its own choreography from one
shared vocabulary, and the choreography compiles to CSS. Most pages are used,
so they move once and quickly; a film's or a series' page is also watched, so
it opens as a title sequence (section 6.12).

**Source of truth:** `src/motion/choreography/pace.ts` (the springs, the two
curves, `STAGGER`, one entrance per material),
`src/motion/choreography/stage.tsx` (`defineStage`),
`src/design/tokens/motion.ts` (the same springs for modules).

No `transition-*`, `duration-*`, `ease-*` or `animate-*` class exists
(`--ease-*: initial`). CSS reads the vocabulary as tokens
(`styles/tokens/motion.css`): `--spring-touch` / `-snappy` / `-smooth` /
`-heavy` with their `-time`, `--curve-light`, `--curve-exit`, `--stagger` and
`--glide`; the softness tokens `--soft-in` / `--soft-out` / `--soft-ease`
(section 6.11) point at them. `npm test` holds every one equal to `pace.ts`.

## 6.1 The contract

- **Components name their roles; pages own the motion.** A component marks what
  it is: `<Part name="poster">`, `<Section cue="lists">`,
  `<Text part="headline" text={…}>`. Shared components carry a **kind** and
  **slots** instead (section 6.4).
- **A page writes its choreography in its own `theme.tsx`** with `defineStage`
  (`src/motion/choreography/stage.tsx`; types in
  `src/motion/choreography/choreo.ts`). A role left out renders still.
- **It compiles to CSS, not JavaScript.** One stylesheet per page, scoped to
  `[data-choreo=scope]` and hoisted into the server-rendered head as a React 19
  `<style href precedence>`. JavaScript only sets the triggers.
- **Reduced motion** is the one global rule: under
  `prefers-reduced-motion: reduce` every role keeps opacity only and an entrance
  lasts at most 0.3s.

| Stage scope | File                                 | Carries                                                   |
| ----------- | ------------------------------------ | --------------------------------------------------------- |
| `home`      | `src/discover/home/theme.tsx`        | The home page; the template for the others                |
| `detail`    | `src/screen/detail/theme.tsx`        | Movie, series, reviews                                    |
| `person`    | `src/screen/person/theme.tsx`        | The person page: a title sequence of its own (6.12)       |
| `account`   | `src/social/account/theme.tsx`       | The profile and every tab                                 |
| `company`   | `src/screen/company/theme.tsx`       | The company page, the film's sibling on detail's timeline |
| `search`    | `src/discover/search/theme.tsx`      | The search surface and results                            |
| `surface`   | `src/design/dock/surface.tsx`        | Every dock surface (`SurfaceStage`)                       |
| `legal`     | `src/app/(legal)/_content/theme.tsx` | Privacy and terms: roles only, the page is still          |
| `salon`     | `src/discover/top-100/shell.tsx`     | Top 100: the chrome around the scene                      |

## 6.2 `defineStage`

A small stage has this shape; copy it for a new one:

```tsx
"use client";

import {
  OPENING,
  STAGGER,
  riseLines,
  settle,
} from "@/motion/choreography/pace";
import { defineStage } from "@/motion/choreography/stage";

export const PAGE = defineStage({
  scope: "page",
  opening: OPENING,
  inset: 0.05,

  parts: ["title", "prose"],
  sections: ["block"],
  motion: {
    parts: {
      title: { enter: riseLines({ on: "load" }) },
      prose: { enter: settle({ on: "load", delay: STAGGER * 3 }) },
    },
  },
});
```

The page renders the stage's components, which only name roles:

```tsx
const PageStage = PAGE.StageRoot;
const PagePart = PAGE.Part;

<PageStage light={null}>
  <main className="ui-scene">
    <PagePart name="title" as="h1">
      {title}
    </PagePart>
  </main>
</PageStage>;
```

| Option              | What it sets                                                         |
| ------------------- | -------------------------------------------------------------------- |
| `parts`, `sections` | The role names the page may use (typed)                              |
| `scope`             | The stylesheet's scope; without `scope` and `motion` all stays still |
| `motion`            | `parts`, `sections`, `kinds`: what each role does (6.3)              |
| `glide`             | How a carousel's arrows pan: `pan("smooth")`                         |
| `opening`           | How long in-view roles wait for the opening; a root may override it  |
| `inset`             | How far up the screen a role plays (a fraction of the height)        |
| `tempo`             | Seconds between neighbours that come into view together (`STAGGER`)  |
| `patience`          | The least of its length a fast scroll cuts an entrance to (0.236)    |

`OPENING` (0.35s) is the hold for the pages still on the shared timing; a
page on its own beat writes its own (account: a third of a beat, 0.107s).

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
| `scroll` | `Drift`              | The one scrubbed motion: `{ to, from?, range, on: "page" \| "view" }`                                       |
| `follow` | `Follow`             | Glide properties something else sets: `{ of: [...], duration, ease }`                                       |
| `text`   | `TextMoves`          | Split the text: `by` word/char, `mask`, `order` forward/center/random, `stagger`, `line`, `budget`, `enter` |
| `slots`  | per slot             | The same moves for pieces inside, answering the role's own touch                                            |

A **Look** is `x`, `y` (px or CSS length), `scale` (number, string or `[x, y]`),
`rotate`, `tilt` (about the horizontal axis; wins over `rotate`), `opacity`,
`bright` and `saturate` (filters), `clip` (a
`clip-path`; entrances open it to `inset(0)`). Two are for entrances only:
`blur` (out of focus, in pixels) and `veil` (`"down"` or `"across"`: a soft
edge passes over and leaves the whole thing). `scale`, `rotate`, `tilt` and
`bright` accept CSS expressions (`"calc(var(--fan-r) * 1.3)"`) so one rule can
move each item by its own variables.

Touch states transition only `translate`, `scale`, `rotate`, `opacity` and
`filter`, as individual properties, so an entrance and a hover never fight.
A hover that uncovers something (it sets `opacity`) uncovers it for
`:has(:focus-visible)` too, and focus reaching a role that has not been seen
plays it.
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
| `spill`                          | `[data-slot="spill"]`                                    | The picture's light on the page under a tall backdrop        |
| `reel`                           | `[data-slot="reel"]`                                     | One digit of a `Figure`                                      |
| `avatar`, `poster`               | `[data-slot=…]`                                          | A face in an avatar stack, a card in a list's poster stack   |
| `control`, `face`                | `.choreo-button`, `.choreo-button > *`                   | A part's buttons, and what is inside them                    |

A new slot or kind is added to `KINDS` / `SLOTS` in `choreography/choreo.ts`.

## 6.5 Triggers

Entrances are timed CSS animations, paused on their first frame until a trigger:

| `enter.on` | Waits for                                                        | Set when                                                                                             |
| ---------- | ---------------------------------------------------------------- | ---------------------------------------------------------------------------------------------------- |
| `"load"`   | `data-play` on the stage root                                    | After hydration and two painted frames, once no curtain is down                                      |
| `"view"`   | `data-seen` on the role (or its section with `along: "section"`) | One IntersectionObserver, the first time it is `inset` (default 16%) into the viewport from the foot |
| `"ready"`  | the nearest `data-ready`                                         | The backdrop's picture has loaded (2.5s fallback)                                                    |

- `delay`, `stagger` (seconds per `index`; it stops growing at the eighth),
  `wrap` (restart the count every n, so a grid cascades across a row),
  `budget` (cap a text's total spread).
- `cover`: the seconds opacity takes beside a move (default 0.12).
- A `load` delay counts from the opening, not from mounting: what streams in
  later (ratings, friends) gets `--late` from the stage and waits only the rest.
- Every `view` and `ready` gate also waits for `data-play`: nothing in view
  plays behind the opening or a curtain.
- **Curtain**: an element with `data-curtain` holds `data-play` until the
  attribute goes (12s cap). A `held` `Backdrop` is one: it holds the page
  until its picture has loaded (2.5s fallback); a `premiere` one holds it at
  most 0.9s.
- **`opening`**: roles already in view on arrival wait this many seconds, so the
  page reads top-down.
- **A sequenced opening** is written as delays on the `load` entrances (detail's
  `AT` timeline, section 6.12), not a runtime queue: one stylesheet, nothing to wait on.
- A role plays once, the first time it is in view; nothing replays.
- An entrance gated only by `data-play` below the fold is spent off screen: use
  `on: "view"` for anything not in the first viewport.
- A carousel is entered as its section (scrollers and `overflow: hidden`
  ancestors break per-item observation); items use `along: "section"`.

## 6.6 Springs and materials

A spring is the pair SwiftUI uses, so a value carries to the iOS app. Nothing
else writes a duration or a curve for a move.

| Spring   | Duration | Bounce | For                              |
| -------- | -------- | ------ | -------------------------------- |
| `touch`  | 0.25s    | 0      | Hover, press, colour             |
| `snappy` | 0.35s    | 0.15   | Thumbs, toggles, menus, small    |
| `smooth` | 0.55s    | 0      | Text, layout, sheets             |
| `heavy`  | 0.9s     | 0.1    | Posters, hero pictures, the dock |

`spring(name)` gives a stage the sampled `linear()` curve and the time the
spring takes to rest; `tokens/motion.ts` gives modules the same pair as a
framer spring. `exit(name)` is the way out: 60% of the arrival on `--curve-exit`,
never bouncing. `EASE_LIGHT` is light and colour coming up on a picture.
`STAGGER` is 40ms and stops at the eighth. Press is `scale: 0.96` on `touch`.

| Material           | Function                     | How it arrives                                              |
| ------------------ | ---------------------------- | ----------------------------------------------------------- |
| Picture            | `expose()` (screen, picture) | Dark and slightly close, lights up while pulling back       |
| Card               | `deal()`                     | 28px from the side its row scrolls from, turned 2°, `heavy` |
| Portrait           | `land()`                     | Comes up and settles, `heavy`                               |
| Headline           | `riseLines()` (`lines()`)    | Rises from behind its own baseline, masked                  |
| Text               | `settle()`                   | 12px as one block, `smooth`; reading starts at once         |
| Line, figure, mark | `draw()`                     | Drawn from its origin                                       |
| Glass              | its own touch (section 9.9)  | Grows out of what opened it and goes back; it never fades   |

Opacity covers the first 120ms of a move and never the whole of it, and none of
these blurs; the title sequence's own materials do both (section 6.12).
Reduced, a move is opacity only, at most 0.3s, and waits at most 0.3s.

What opens each page: Home's reel exposes, then rows deal from the right; a
film or series plays its title sequence (section 6.12); a
person's portrait lands first and the films deal after; a company's mark draws
and the films fill as a wall, nearest the mark first; a profile's avatar lands;
search and dock surfaces answer on `snappy` with no delay; legal pages are
still. Further down a page a section moves once, on entering, and never again.

**Following a hand** is not a transition. The glass lens, cursor, tilt and
projector keep their own springs, `tone(q, n)` in
`src/motion/core/lattice.ts`, solved exactly over each frame by `oscillate()`
(`core/math.ts`). Nothing writes a stiffness, damping, mass or bounce by hand;
`npm test` rejects one.

**Scroll**: the page scrolls natively; there is no smooth-scroll driver. The
backdrop drifts down 13% and closes in (`screen` scale 1.055) over the first
screen of scroll.

## 6.7 Do and don't

- **Pick a material, not numbers.** A role takes one of the functions above; a
  move takes a named spring. A new need goes into `pace.ts` first.
- Blur belongs to the title sequence's materials, on type and logos only; never
  animate blur in a hover, follow or scroll drift.
- Never scale the canvas inside the masked hero picture (a pixel seam at the
  foot): move the `screen` slot.
- `scroll` drift composes with `enter`; keep them on different properties.
- No `requestAnimationFrame` loop or smooth-scroll library of your own: use
  `mountScene` (`src/motion/core/scene.ts`) and the engine
  (`src/motion/core/engine.ts`). ESLint rejects one outside the files listed in
  `ANIMATION_LOOPS` (`scripts/design-rules.mjs`).
- CSS writes no duration or curve of its own: stylelint rejects one that is not
  a token (`var(--spring-snappy-time)`, `var(--spring-snappy)`; `0s` is free).
  Only the engine's own effects under `src/motion` keep their timing.
- The animation library is imported only through `@/motion/index` (ESLint).
- Leave a page with `useDockActions().navigate` (or `DockLink`), which waits for
  the stage, not `router.push`.
- After editing a stage file, dev SSR may serve the old module for a minute and
  throw a hydration mismatch: re-check before chasing it.

## 6.8 Modules

| Module        | Motion                                                                                                                                                             |
| ------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Dock          | `src/design/dock/motion.ts` (frame and deck on `heavy`, controls on `snappy`, words and opacity quick) + `styles/dock.css`                                         |
| Dock surfaces | the `surface` stage — rows and tiles rise on `snappy` with no delay, 40ms apart; a swapped view lifts 5px and fades                                                |
| Dock actions  | `dock/action.tsx` (section 7.1)                                                                                                                                    |
| Modal         | `framework.theme.ts` (modal) — the frame travels on `smooth` and never fades; its glass is `--modal-glass`; header, body, footer follow 40ms apart; leaves quicker |
| Context menu  | `framework.theme.ts` (context menu) — blooms from its corner on `snappy`, rows 40ms apart; a pressed row gives to 0.98                                             |
| Toast         | `framework.theme.ts` (notification) — rises from under the dock on `snappy`, leaves lifting 5px                                                                    |
| Select menu   | `select.tsx` — grows out of its trigger on `FEEL.open` and goes back on `FEEL.close`; the options fade in row by row (section 9.9)                                 |

`moduleMotion` follows the visitor's reduced-motion setting
(`reducedMotion: "user"`): reduced, every module transition is instant. Modules
import from `tokens/motion.ts`: `spring(name)`, `leave(name)`, `cover()` (the
opacity beside a move), `light()` (a backdrop), `TRAVEL`, `STAGGER`, `at`,
`away`, `here`. Pages compile their stage to CSS, while modules animate through
the framework's motion API, which wants tween and spring objects: `pace.ts`
holds the values and `tokens/motion.ts` only puts them in that shape. A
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
  pushed in and under-exposed, and racks into place over 1.6s (the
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
- Film grain (`effects/grain.tsx`, `grain.css`): one fixed layer of
  monochrome noise, jumped to ten places in steps (0.84s a turn), only its
  transform moving. A page doses it: `projection` on the home page, `titles`
  on a film or series, `fine` on a person. Still under reduced motion; off on
  a coarse pointer or a narrow screen. It sits at `Z_INDEX.GRAIN`.
- The house light (`effects/glow.tsx`, `glow.css`): a page wraps itself in
  `Glow`, a chapter with a picture drops a `Lamp src={…}` in it. While the
  chapter covers the middle of the screen (one observer for the page), the
  room crosses over (2.4s, the film curve) to that picture's tone, taken from
  its palette's regions (top, left, right; the vibrant role where a region is
  weak). `src={null}` puts it out (the reel lights the room on its own). Two
  fixed layers under the page, opacity only; no React while scrolling.
- Reading light (`effects/read.tsx`, `read.css`): `Read text={…}` lights a
  paragraph word by word as it crosses the screen (a view timeline per
  paragraph, opacity only, from 0.2). Used for a film's, a series' and a
  season's synopsis. Without scroll timelines or under reduced motion the
  words are simply there.
- The letterbox (`screen/detail/stage.tsx`, `.cine-bar` in `cinema.css`): two
  bars that cut a wide desktop screen to 2.39:1 while a film's or series'
  titles play, and pull out with the snap curve once the title is set
  (`letterbox` part, cued off `titled`). Only on screens at least 1024px wide
  and wider than 4:3.

Curves for these come from `bezier()` in `src/motion/core/math.ts`.

## 6.10 Verifying motion

Check motion with timed screenshots or a CDP screencast in a real browser, not
by counting animations; check every page that shares a stage or the dock, in
every role, before calling it done.

## 6.11 Softness: nothing changes in one frame

`styles/interaction.css` gives every control, and every element carrying a
`hover:` class, a transition on colour, fill, border, decoration,
`fill`/`stroke` and box-shadow (`--soft-props`), plus opacity where a class
swaps it (`hover:opacity-*`). Coming in takes `--soft-in` and going back
`--soft-out`, both on the `touch` spring. `ui-iris` fills and the
dock's controls use the same tokens. It sits in `@layer base` under `:where()`,
so any rule of a component's own wins.

- A stage role with touch moves keeps the softness: `choreography/choreo.ts`
  appends the soft properties to its `transition-property` at the soft pace.
- Transforms are never in it: they belong to the stages.
- Opacity is only softened where a class swaps it, so the motion library and
  springs, which write opacity per frame, are never held back. A spring-driven
  element that would match takes `data-spring` to opt out.
- Never add a `transition-*` utility to undo it on a control; a snap is a bug.

## 6.12 The title sequence

The film, series and season pages (the `detail` stage) open like a film does.
The first screen plays on one timeline, `TITLES` in
`src/motion/choreography/pace.ts`, shared by every page that opens this way:

| At    | What                                                                            |
| ----- | ------------------------------------------------------------------------------- |
| 0     | The page's ground goes down and the picture comes up out of it                  |
| 0.2s  | The kicker (a premiere date, a season's series)                                 |
| 0.45s | The logo, or the title letter by letter from the middle out                     |
| 1.15s | The tagline, word by word                                                       |
| 1.5s  | Certificate, year, runtime, genres, 90ms apart                                  |
| 1.85s | The ratings, their digits running up                                            |
| 2.05s | The actions: the frames come up, their labels rack in; quicker than the billing |
| 2.3s  | Friends, face by face                                                           |

**The picture** is the projector's (`premiere` on `Backdrop`,
`PROJECTION_PREMIERE` in `webgl/projector.ts`), because only the shader knows
where the picture's light is. Over 4s its brightest areas light first, far out
of focus, with a streak across them; the rest follows by brightness, the lens
racks to sharp and the camera pulls back throughout. Its CSS layer only fades
in, which is also what a browser without WebGL shows. A picture that was
already on screen does not play it again.

**The first screen** holds, in reading order: kicker, logo, tagline, facts,
ratings, actions, friends. It ends just over the dock; the synopsis starts
under the fold and plays when it is scrolled to. Logos cover equal areas
(`DETAIL.logoArea`), whatever their shape. Ratings and friends arrive late, so
they keep their place (`scoresGhost`, `proofGhost`). The skeleton leaves the
titles dark: they come out of the dark anyway.

On a phone the picture is the best rated poster without lettering
(`pickPortrait`), never the key art, which would print the title a second time;
without one the backdrop is cropped. The shade there is wider, higher and
deeper. The buttons stack the other way up, so `actionTurn` brings the log's in
first.

| Material                   | What it is for                                         |
| -------------------------- | ------------------------------------------------------ |
| `premiere()`               | The hero picture's layer and its spill                 |
| `emerge()`                 | A title card, out of the dark and out of focus         |
| `letters()`, `words()`     | A title and a tagline set in type                      |
| `focus()`                  | Small type racks into focus                            |
| `rack()`                   | A button's label, inside a frame that is already there |
| `tally()`                  | A figure's digits run up (the `reel` slot)             |
| `unveil()`                 | Prose, uncovered from its first line down              |
| `unfold()` with `recede()` | A tall panel opens from its foot, its picture settling |
| `aperture()`               | A still or a panel opens from its middle               |
| `flick()`                  | A company's sign comes on                              |
| `gather()`, `fan()`        | Faces stack in; a squared-up stack of posters spreads  |
| `grow()`                   | A chart's bars rise from their foot along the row      |

**Below the fold** each section plays one scene: its heading rises word by word
and its rule is drawn, then the facts rack in and their figures run, the cast
unfolds, companies flick on, stills and videos open, poster rows are dealt,
reviews are uncovered and their stars drawn, list stacks fan out and the
collection panel opens. A section whose pieces enter does not also fade itself
(`held`). `tempo` and `patience` keep a scene readable at scrolling speed.

**A season's episodes** are scenes of their own, each played as it is scrolled
to: the rule is drawn, the name comes up as a small title card (`episode`), its
date racks in (`airing`), the still opens, the watched button lands on it
(`stamp`) and the synopsis is uncovered (`prose`).

**A reviews page** has its list right under the title, so its first rows wait
for the logo (`BOARD_OPENING`, through `board` on `DetailStage`; any stage root
takes an `opening` of its own). The filters come first, then each review is
uncovered: the face gathers, the text follows, the stars are drawn. A profile's
reviews (the `account` stage, section 6.14) rise at a reading pace instead, and
the rating chart grows from its foot, half a star to five.

**A person's page** (the `person` stage) plays the same opening with the same
materials, each piece in the place of its counterpart on a film's page:

| At    | What                                                  | As on a film's page |
| ----- | ----------------------------------------------------- | ------------------- |
| 0     | The picture comes up                                  | The same            |
| 0.2s  | The portrait lands (`land()`, a poster's move)        | The kicker          |
| 0.45s | The name, letter by letter from the middle out        | The title           |
| 1.5s  | Role, dates, birthplace, age, 90ms apart              | The facts           |
| 1.85s | Films, career, wins and seen: their digits running up | The ratings         |
| 2.05s | The profiles: the frames come up, their icons rack in | The actions         |

Below it the career strip plays as one scene: its baseline is drawn, then every
film rises from it in the order it was made, the whole row in 1.3s however long
the career (`grow()`: its `budget` lifts the stagger cap, so each bar carries
`--i` and the row `--n`), then the decades rack in. The four films the person is
known for open from their foot, the biography comes up, the rows are dealt.
Its timings are in its own beat (section 6.15).
The skeleton leaves the face and titles dark.

Use these where a page is watched. A tool (search, the dock, settings) keeps to
the materials in section 6.6.

## 6.13 The home page

The home page (the `home` stage, `src/discover/home/`) is a cinema, then a
programme, and keeps a measure of its own. A film's page climbs the golden
ladder; the home page keeps a beat (`HOME_BEAT`, a crotchet at 120, 0.5s) and
climbs by a fifth and then a fourth, so two rungs make an octave:
0.125, 0.188, 0.25, 0.375, 0.5, 0.75, 1, 1.5, 2, 3, 4 seconds. Every timing in
`theme.tsx` is a rung, `h(n)`, and `tests/motion.test.ts` holds it to the beat.

**The opening** fills the first screen (`HOME.reel`, `min-h-svh`) with the
reel's picture. Every height in it is set by the screen's height (`svh`
clamps), and the reel clears the dock's height below it (`DockClear`), so the
two buttons are on the first screen of a laptop or a phone. The copy sits
bottom-left, a member's greeting is a quiet line at the top, and the
programme of seven pictures is on the right: its billing (`Now showing`, the
count, a pause button), then a line for each, a thumbnail, its title and
year. On a phone the programme folds into a line of segments under the
buttons. The picture is the projector's (`premiere`) and the page holds a
moment for it (`data-curtain`). The score, on named marks:

| At     | What                                                               |
| ------ | ------------------------------------------------------------------ |
| 0      | The picture comes up (1.5s)                                        |
| 0.75s  | `light`: halfway up, the eyebrow racks in                          |
| 1s     | `titled`: the logo blooms in, or the title is set letter by letter |
| 1.375s | The programme's billing                                            |
| 1.5s   | Its lines, dealt from the top, a dotted eighth apart, rules drawn  |
| 1.75s  | `billed`: the facts, an eighth apart                               |
| 2.125s | The logline is read down under a soft edge                         |
| 2.5s   | The buttons: the frames come up, their labels rack in              |
| 3s     | The reel's clock starts                                            |
| 3.375s | The greeting, last                                                 |

**The reel's clock** is its own (`useReelClock` in `reel.tsx`): a Web
Animation with no target, which the stage never finishes or cancels, so a
picture can no longer end early when the reel is scrolled past. It holds each
picture for twenty beats (`REEL_HOLD`, 10s), counted from the moment its copy
is on screen, and stops while the reel is out of view, the tab is hidden, the
programme is pointed at or focused, or the reader pressed pause; a reader who
asked for less motion is not moved on at all. The running lines are attached
to it and follow it exactly. Choosing a line cuts to it: the picture
dissolves for two seconds (`REEL_CUT`), the old copy leaves (`feature`) and
the new copy is said again in order, short (`cutEyebrow`, `cutTitle` or
`cutLogo`, `cutMeta`, `cutCopy`, `cutActions`). While it holds, the picture
breathes: a slow push in and back over thirty-two seconds (`REEL_DRIFT`). The
page's light (`useHomeLead`) follows the reel only while the reel is in view.

**The programme, in acts.** Below the opening the chapters are grouped
(`HOME.act`): what is yours (the guest's manifesto or Keep watching, For you,
This week on TV), what is showing (Trailers, What to watch), the canon on its
own, and the house (Reviews, Community). Acts sit a fifth further apart than
the chapters inside them (`HOME.chapters`), so the page breathes in phrases,
not at an even step. An act with nothing in it is not drawn (`empty:hidden`).

**Chapter heads** are numbered in order by a CSS counter (`HOME.chapterNumber`,
so a chapter that is not drawn takes no number) and come in two forms
(`ChapterHead form`): a **rail**, the number and the name on the left, the tabs
on the right and a rule drawn under them from the left; and a **marquee**, for
the canon alone, centred, its name spelled from the middle out and its seam
drawn from the middle to both sides. The number is a ghost numeral in
display type, fading from `content/35` to nothing, standing behind the head
(`HOME.numberRail`, `HOME.numberMarquee`): it racks in on view and drifts
against the scroll (`{ from: { y: 56 }, to: { y: -56 } }` across its cover).
The name rises behind its line, and the name speaks first: nothing else in view starts for half a
second (`leads`; a row leads when any piece in it is a lead).

**Each chapter then plays its own scene:**

- **Rows** (For you, Keep watching, TV): posters run in from the side their row
  scrolls from, a tick apart; a card past the row is already in place.
- **Trailers** (`screen`): the picture comes up out of the dark and settles in
  its frame (`projection`); the next ones are dealt beside it. Choosing one
  lets the old picture go and brings the new one up the same way.
- **What to watch** (`watch`): a board. Each line turns over from its middle
  outwards (`fans: card`), a line at a time.
- **The canon** (`canon`): a ceremony. The crown lands, the ranks settle under
  it a dotted step apart, the scores roll to rest.
- **Reviews** (`reviews`): the cover comes up and its picture settles, the lead
  is read down, its byline follows, and the briefs answer it in the other
  column.
- **Community**: each list's stack fans open out of itself; the faces gather
  from the middle of the row (`fans: member`).
- **The guest's pages**: the headline is said a line at a time (`finale`, a
  lead), then the pitch is read down, then the button.

**Tabs** change the set in the direction of the tab: `useSlideCue` picks
`slidesNext` or `slidesBack`, which leave and enter from the matching side.

**Micro-interactions.** A poster lifts 4px on hover, its picture scales to 1.04,
it presses to 0.97, and (fine pointer, motion welcome) it leans up to 3° toward
the pointer with a sheen under it: `Lean` (`src/motion/effects/lean.tsx`) writes
`--tx` and `--ty`, `home.css` reads them. Text links draw their underline from
the left (`.link-draw`), an arrow nudges 3px (`data-arrow`), a row's carousel
arrows show while the row is hovered or focused, a new Following draws its
check, and a heart's count pops in once. All of them are opacity changes or
nothing under reduced motion.

## 6.14 Account

The profile is a card, not a poster. `AccountHero` sets the avatar beside one
column (name, `@handle · joined`, bio, six figures: movies, series, watchlist,
lists, following, followers); on a phone it stacks and centres. The first
screen leaves the backdrop room above it (`ACCOUNT_HERO.head`), and the page
content starts one rung higher than on the film pages.

The page keeps its own beat (`ACCOUNT_BEAT`, 0.32 s, section 6.15) and reads
as a card on the table, then the member's shelves, thumbed through:

| At    | What                                                              |
| ----- | ----------------------------------------------------------------- |
| 0     | The picture comes up quickly, a lit room (2 beats)                |
| 0.32s | The tabs (a control: full size from 0.94) and the face, in focus  |
| 0.64s | The name, letter by letter from its middle out, each coming sharp |
| 1.28s | `@handle · joined` racks in                                       |
| 1.6s  | The bio is uncovered from the top                                 |
| 1.92s | The six figures, a quarter beat apart, their digits running       |

The marks are `light` (half the screen's fade), `seen` (the face plus a beat),
`named` (the name plus two beats) and `counted` (the handle plus two beats).
The tab content below waits a third of a beat (`opening`): it is a page to
use, not to watch.

Below the card only transform and opacity move. Headings rise word by word and
their rule grows from the left; the four favourites are pinned from the middle
of their row out (`fans`), turning a few degrees into place; posters rise in
rows; lists are set down like stacks; reviews come up at a reading pace and
their stars follow; the rating chart grows from its foot, a quarter beat a bar;
the diary's month comes up and its entries come in from the left; a week of
activity rises and its rows follow. A section only fades, quietly, under the
pieces that make its entrance.

The section tabs (`PageNav`) carry no blur: a flat dark plate with a hairline,
the current tab in full content colour and the others at half of it.
Series in the figures counts shows a member has started (a cursor or a rewatch).

## 6.15 Scroll, the wheel and a page's beat

**While the page scrolls, the main thread stays free.** Scrolling writes no
React state and reads no layout from script; anything a scroll listener does
beyond recording a number waits for an observer callback, one rAF or rest.

- Entrances are gated positively: a piece waits on its own `data-seen`, or one
  that plays along its section on `[data-section][data-seen] <piece>`. Never a
  gate whose match depends on an ancestor's state for every descendant (the old
  `:not([data-section]:not([data-seen]) *)`), and no `:has()`.
- The stage batches every entrance write of a frame (`choreography/writes.ts`:
  styles first, then the attribute that starts the animation) and takes each
  piece's place from an observer 60% of a screen ahead, so a crossing measures
  nothing.
- On view only `transform`, `opacity` and a picture's `filter` move. A line is
  grown from its edge (`grow()`, scale on the compositor, with `origin-*` on the
  element), not wiped; prose and reviews rise and fade, not veiled. Clips and
  veils stay for what plays on load.
- A carousel card past its row (`--i` ≥ `--deal-n`) is in place at once
  (`Enter.beyond`): it is clipped anyway, and would only open a layer.

**The wheel** (`effects/scroll.tsx`, `SteadyScroll`, mounted once in
`providers.tsx`) takes over only a notched mouse wheel over the page: not a
trackpad or touch, not reduced motion, not a modal, an inner scroller, ctrl/⌘
or a sideways turn. Notches move a target; one rAF loop, alive only while the
page is on its way, writes the position of a critically damped spring
(`effects/inertia.ts`) with `behavior: "instant"`. The page's own scroll
position stays the truth, so scroll timelines, sticky and observers see an
ordinary scroll. Three constants, `INERTIA`:

| Constant | Value | Meaning                                                    |
| -------- | ----- | ---------------------------------------------------------- |
| `weight` | 0.7   | Of the browser's distance a notch asks for                 |
| `notch`  | 220   | The most one notch may ask for, px                         |
| `settle` | 0.6   | Seconds a full notch takes to rest (within 0.5 px, 1 px/s) |

Notches in the same direction add to the target; a turn the other way starts
from where the page is and leaves the old momentum behind. Any scroll the loop
did not write (keys, the scrollbar, an anchor, find-in-page, focus, code)
ends the glide where the page stands; so do a key, a pointer or a touch.

**A page's beat.** Each page that is watched keeps its own pulse and writes
every entrance in it: `const b = beats(0.36)`, then `duration: b(3)`,
`stagger: b(1 / 4)` (`choreography/beat.ts`). Durations come from a few lengths
(1, 2, 3, 4, 6, 8 beats), staggers and gaps from halves, thirds and quarters,
cues as a `gap` in beats rather than a fraction of another piece. The helper
holds no beat itself; the number lives in the page and no two pages share it:

| Page    | Beat   | Character                             |
| ------- | ------ | ------------------------------------- |
| Film    | 0.36 s | Broad: a lens coming to rest          |
| Series  | 0.30 s | Even: a run of episodes               |
| Person  | 0.42 s | Calm: a life told at a sitting's pace |
| Account | 0.32 s | Light: a hand going along a shelf     |
| Home    | 0.50 s | A crotchet at 120: a programme        |

`onGrid(choreography, beat)` names every timing off the grid; each page's
test holds it empty. Springs (hover, rest, press, follow, leave) keep the
lattice's time, not the page's.

**Measuring** is done on `next build && next start`, never dev. Paste
`scripts/scroll-probe.js` into the page and run
`await __scrollProbe({ speed: 1400 })` on a fresh load (first pass) and again
(warm pass): it reports frames, dropped frames (> 1.5 × the median) and long
animation frames with their scripts. A reload restores the scroll position and
lands every entrance, so a first pass needs a fresh navigation.
