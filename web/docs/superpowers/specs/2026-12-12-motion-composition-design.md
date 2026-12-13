# Motion: every page composes its own

Status: draft for Ömer's review, 2026-12-12. Approach A chosen.

## Intent

In Ömer's words (translated): think of every page as its own design project,
its own painting. Two paintings may share a similar drawing, but that does not
mean the drawing gets one fixed character that shows up the same everywhere.
The small piece is only part of the puzzle; what matters is how the whole
painting is composed. If every painting is composed the same way, changing the
small pieces changes nothing. What makes painting A good and painting C bad is
composition, editing, choreography, order, harmony, rhythm.

The bar is Awwwards-level fluency: every animation flawless, everything in
harmony. Ömer would rather have no animation than broken, irregular,
unedited animation.

He wants the motion part of the Guffin design system reworked: no
centralisation. Each page, from the macro to the micro, from A to B, is
directed from its own `theme.tsx`. Shared and global components follow the
page they are on.

## Why the current system cannot do it

Measured in the code on 2026-12-12:

- **Material decides the move, not the place.** `pace.ts` gives every
  material one entrance with its time baked in. `settle()` is called 88 times
  (21 on the account stage alone). Every `on: "view"` entrance goes through
  `enter()` and is multiplied by the same `SCENE = 1.9`, so nearly everything
  below the fold is the same ~1s, 12px rise.
- **Every page opens on the same clock.** `detail`, `person` and `account` all
  write `const AT = TITLES`: kicker at 0.2s, title at 0.45s, tagline at 1.15s.
- **Pacing is shared.** `OPENING`, `tempo: 0.12`, `patience: 0.85` are the same
  on detail and person.
- **One sequencer for every section.** `stage.tsx` (`useCue`) sorts whatever
  enters the viewport into rows by position and fans them out on one `tick`.
  Every section on every page reveals top-down, left-to-right, at the same
  interval. A page cannot say "this section starts from its middle" or "the
  picture lands, then the caption, then the row".
- **Nothing knows its surroundings.** A move cannot depend on a neighbour, on
  where the user clicked, on how far something travels, or on how big it is.
  There is no continuity from one page to the next.

## Goals

1. Each page writes a complete composition: its own clock, its own curves, its
   own moves, its own rhythm. Nothing it plays has a time it did not choose.
2. Time can be written relatively ("after the title lands", "when the picture
   is 60% up"), so a composition reads like an edit and survives retiming.
3. Each section can be its own scene with its own internal order, instead of
   the generic row sweep.
4. Moves can be spatial: direction and delay from a named anchor or from where
   the user came from; distance and size can drive duration.
5. Pages connect: an element that exists on both pages (a poster) carries over
   instead of disappearing and reappearing.
6. Shared components (cards, buttons, carousel, headers, dock surfaces) take
   their motion from the page they are on.
7. Chapter 6 of the design docs teaches composition, not a preset catalogue.

## Non-goals

- Rewriting the WebGL projector (`webgl/projector.ts`); its premiere stays,
  pages only cue it.
- Scroll-scrubbed storytelling and pinned scenes (rejected for the detail page
  on 2026-12-11; they stay out unless a page's own design asks for them).
- Re-choreographing every page in this project. This project builds the
  ground and one pilot page; other pages follow one at a time, each its own
  design.

## Anti-goals (failure even if it works)

- Jank. Anything that drops frames on a mid-range laptop is worse than no
  motion.
- Motion that blocks reading, clicking or scrolling.
- Slow controls. Buttons and filters keep their frame at full size, fade or
  scale from about 0.94, and finish well under a second (Ömer's feedback on the
  hero buttons). Slow reveals are for pictures, titles and prose.
- Every page re-implementing the safety rules (reduced motion, fast-scroll
  compression, "nothing changes in one frame", play once).
- Two pages that still look alike because they copied each other's numbers.
- Names with version suffixes (`v2`, `new`); things are replaced in place
  under their real names.

## Approaches

- **A. Shared engine, composition owned by the page (chosen).** The engine
  only executes; every decision about time, order and shape lives in the
  page's `theme.tsx`. Safety rules stay central because they are not
  aesthetic.
- B. Fully decentralised: each page animates however it likes, no shared
  layer. Maximum freedom, but every page rewrites the safety rules and shared
  components cannot follow the page. Rejected.
- C. Stay central, add variants and per-page overrides. Cheapest, and exactly
  how the current uniformity came about. Rejected.

## Design

### 1. What stays central, what moves to the page

| Central (engine, `src/motion`)                                     | The page (`theme.tsx`)                         |
| ------------------------------------------------------------------ | ---------------------------------------------- |
| Compiling moves to CSS, triggers, play-once                        | Every duration, delay, curve and distance      |
| Reduced motion, fast-scroll compression, softness (6.11)           | The opening's clock and order                  |
| Geometry measurement (anchors, distances, directions)              | Each section's scene                           |
| Shared-element plumbing (`<ViewTransition>`)                       | Which elements carry over, and how             |
| A library of **shapes** without time (looks, curve shapes)         | Which shapes it uses, or its own               |
| Spring physics (`physics`, `spring`) for touch and iOS parity      | Which spring each touch uses                   |

**Shapes, not materials.** A shape is a `Look` builder with no time:
`rise(24)`, `blurIn(16, 1.14)`, `gateOpen("vertical")`, `fanFrom(anchor)`. It
returns where something starts; the page always supplies `duration`, `ease`
and when. Curves are a library too (`EASE_FILM`, `EASE_LIGHT`, `EASE_EXIT`
stay as named shapes), and a page may define its own.

**Removed from shared code** once no page uses them: the timed materials
(`settle`, `deal`, `land`, `riseLines`, `lines`, `draw`, `expose`, `premiere`,
`emerge`, `letters`, `focus`, `rack`, `words`, `unveil`, `tally`, `unfold`,
`aperture`, `flick`, `gather`, `fan`, `recede`, `grow`), `TITLES`, `BEAT`,
`SCENE`, `OPENING`, `BOARD_OPENING` and the shared defaults for `tempo` and
`patience`. During migration they stay where they are, untouched, so pages not
yet reworked keep working; they are deleted when the last page leaves them.

`spring()` stays for touch states (hover, press, rest) because its pair
carries to the iOS app; a page chooses which spring each touch uses and may
write its own.

### 2. The opening as a score with relative time

`defineStage` gains a `score` for the page's opening (everything `on: "load"`
or `"ready"`). Each cue names a role (part, slot or text) and says when it
starts relative to something else:

```ts
score: {
  backdrop: { at: 0, duration: 2.6 },
  kicker:   { with: "backdrop", at: 0.15 },          // 15% into backdrop
  title:    { after: "kicker", gap: -0.4 },          // overlaps kicker's end
  tagline:  { after: "title", gap: 0.1 },
  facts:    { after: "tagline", gap: 0, each: 0.07 },
}
```

The score is resolved **at compile time** into absolute delays, so the output
is still one static stylesheet and nothing waits at runtime (the current
contract, 6.5). Cycles and unknown names are type or build errors. The
existing `--late` handling for content that streams in after the opening
began keeps working on the resolved delays.

*Claude's call (builder check):* a cue may be timed after a `load` or `ready`
cue, and its delay still counts from the opening's start, reduced by `--late`
when its content streams in later (today's behaviour). A `load` cue may not be
timed after a `ready` cue, whose time the compiler cannot know; that is a
build error.

Exact syntax is the builder's call; the requirement is that a page can
express "with", "after" (with negative gaps for overlap) and absolute time,
and can stretch or compress the whole opening by changing one cue.

### 3. Sections as scenes

A section may declare a **scene**: the order and relative timing of its own
parts once it comes into view, written the same way as the opening's score.
The runtime sequencer then decides only *when the scene starts* (one cue per
section, still compressed by fast scrolling via `--pace`); inside the scene
the page's order rules. A fast scroll compresses the whole scene, not only its
start: every delay and duration inside a scene is multiplied by `--pace`, as
in-view entrances are today (*Claude's call*, so a fling never leaves a long
scene playing under the reader).

A section without a scene keeps the current row sweep, but its `tick` is the
page's (or the section's) own; there is no shared default.

A scene may also order its parts by geometry instead of by name (from the
centre out, from an anchor, right to left, by distance), for rows and grids
whose count is not known in advance. This uses the measurements in section 4.

### 4. Spatial moves

The stage measures geometry once, when a role is about to play, and exposes
it as custom properties the compiled CSS can read:

- `--dx`, `--dy`: offset from the role to a page-named **anchor** (another
  part, the section's centre, or the element the user activated to get here).
- `--dist`: distance to the anchor, normalised 0..1 across the scene.
- `--size`: the role's size relative to the viewport.

A page uses them in `from` looks (already supported: looks accept CSS
expressions) and in delays and durations (`delay: "calc(var(--dist) *
0.4s)"`, a ripple from the anchor). So a row of cards can open outward from the
card under the cursor, a cast list can gather toward its lead, a big picture
can take longer than a small one, all from the page's own numbers.

Measurement happens in the existing IntersectionObserver path (`useCue`),
batched, with no layout reads during animation.

### 5. Continuity between pages

Shared elements carry over with React's `<ViewTransition>` (React 19.3, works
in the App Router without configuration; see
`node_modules/next/dist/docs/01-app/02-guides/view-transitions.md`). The
first candidate is a poster card becoming the detail page's poster or
backdrop.

Each page's theme declares what it accepts and what it hands off:

- **Hand-off:** which roles carry a `view-transition-name`, and how they leave
  (the page's own exit timing).
- **Arrival:** if a role arrived by morph, its own entrance is skipped and the
  score starts from the cue `"arrived"` instead of `0`. A page that was
  reached without a morph plays its full opening.
  *Claude's call:* one set of compiled delays, not two. The stage sets an
  attribute and a custom property when a morph landed; cues timed before
  `arrived` are skipped (the morph already showed that moment), later cues
  shift earlier by that property.
- **The backdrop's premiere is never replaced by a morph.** The projector's
  premiere stays the hero's arrival. What carries over, and to which slot,
  is decided in the pilot's own design (*Claude's call*; the poster slot, not
  the backdrop, is the likely target).
- The "element the user activated to get here" anchor (section 4) needs the
  click position saved across navigation, with a fallback for direct loads
  and back/forward; it belongs to this continuity work, not the first engine
  pass.

Directional route transitions (forward/back) are available to a page but not
required.

### 6. Shared and global components follow the page

Kinds and slots (`media`, `button`, `arrow`, `segmented`; `frame`, `caption`,
`reel`…) stay the way shared components expose themselves. They carry no
entrance of their own. Their motion comes from the stage of the page they are
rendered in. With no stage directing them they render still (today's rule,
"a role left out renders still"), except for touch feedback, which keeps a
quiet default so a button never feels dead.

The dock's surfaces keep their own stage (`surface`), but how the dock appears
on a page (if at all) can be cued from that page's score.

### 7. Chapter 6 rewritten

`docs/design/06-motion.md` is rewritten (and `docs/design/manifest.json`
updated) as:

1. The contract: what the engine guarantees, what the page owns.
2. Composing a page: principles, written for this team:
   - one lead per moment, and everything else answers it;
   - rhythm comes from contrast: fast against slow, dense against sparse,
     pauses as deliberate as moves;
   - time follows travel and weight: far and big takes longer, small and near
     is quick;
   - direction means something: things come from where they belong (their
     anchor, their neighbour, the page the user came from);
   - controls are quick even inside a slow opening;
   - no two pages share a clock.
3. A worked example: the pilot page's full composition, annotated.
4. Reference: score, scenes, spatial properties, shapes, curves, springs,
   kinds and slots, triggers, safety rules.

The current per-page sections (6.12 title sequence, 6.13 home, 6.13 account)
move into "each page's composition" entries that describe that page's own
design.

### 8. Pilot: the movie page

The movie page is the pilot. It gets its own composition, designed from
scratch on the new engine, not ported from today's `AT` timeline. It is split
from the shared `detail` stage into its own theme (series, season and reviews
stay on `detail` with the old materials until their own turn). The hero, and
the backdrop's arrival above all, stays the priority (Ömer, 2026-12-11).

The pilot's composition is designed with Ömer before it is built, the way the
detail choreography was: a short design of its own, then build, then tune by
eye in the browser.

## Order of work

*Claude's call (builder check):* the engine's core is built first because
every page needs it; the rest is built when the pilot asks for it, so no API
is shaped in the abstract.

1. Engine core: shapes library, score resolution, scenes (with page-owned
   sweep tick).
2. Pilot design: the movie page's own composition, with Ömer.
3. Pilot build, together with the spatial properties and continuity pieces
   its design uses.
4. Chapter 6 rewritten around the pilot.
5. Remaining pages, one at a time, each with its own short design: series,
   season, reviews, person, company, home, account, search, top 100, dock
   surfaces. The old materials are deleted when the last page leaves them.

## Constraints

- Next.js in this repo differs from the usual; read the relevant guide in
  `node_modules/next/dist/docs/` before writing code (AGENTS.md).
- Output stays compiled CSS: one stylesheet per stage, scoped by
  `[data-choreo]`, hoisted into the head.
- Animate compositor-friendly properties; `blur` and large `clip-path` areas
  are expensive and are used sparingly and briefly.
- Reduced motion stays the one global rule (opacity only, at most 0.3s).
- Ömer said tests and checks may be skipped for this motion work; `npm test`
  token checks that still exist must keep passing.

## Left to the builder

- Exact API names and syntax for score, scenes, anchors and shapes.
- How score resolution reports errors (types vs build-time throw).
- Which geometry is measured eagerly vs on demand.
- How migration keeps unconverted stages compiling.
