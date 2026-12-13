# Movie / Series choreography: implementation plan

**Goal:** the film and series page opens like a title sequence and every section
below plays one small scene of its own, with the hero as the showpiece.

**Architecture:** the picture's arrival is done in the WebGL projector (light,
focus, camera), because only the shader knows where the picture's light is.
Everything else is new materials in `pace.ts`, compiled to CSS by `choreo.ts`
and cast to roles in `screen/detail/theme.tsx`. No new library.

**Spec:** `docs/superpowers/specs/2026-12-11-detail-choreography-design.md`

## Constraints

- A role plays once; nothing blocks clicks or scrolling.
- Reduced motion is opacity only, at most 0.3s; the projector has no intro.
- Durations and curves live in `pace.ts` (and the projector's own constants).
- Other pages that share `Backdrop` (person, company, account, home) keep their
  present opening.
- Tests may be skipped (Ömer); snapshots and docs are still brought up to date.

## Review focus

- A slow picture: the title must not wait for it (hold capped at 0.9s).
- No WebGL: the plain image still comes up from dark.
- A role that streams in late (ratings, friends) must not wait its full delay
  again.
- A bright backdrop: meta and ratings stay readable.
- A title without a logo, a very wide logo, a very tall one; a phone.

## Task 1: Vocabulary (`choreo.ts`, `stage.tsx`, `pace.ts`)

- `Look.blur` (px); `Look.veil: "down" | "across"`, a soft-edged wipe by mask.
- `Enter.cover`: seconds the opacity takes beside a move (default 0.12).
- Slots `spill`, `reel`, `avatar`.
- Load delays subtract `--late`, the time since the opening began, which the
  stage writes on nodes that arrive after `data-play`.
- `Count` draws its digits as reels (`data-slot="reel"`), the value itself is
  read once by a screen reader.
- Materials: `emerge` (title card: out of the dark and out of focus), `focus`
  (small text racks in), `letters` / `words` (the same, split), `unveil`
  (prose, line by line), `tally` (digit reels), `unfold` (panels open upward),
  `aperture` (stills open like a gate), `flick` (a light comes on in place).

## Task 2: The picture (`projector.ts`, `projection.tsx`, `backdrop.tsx`)

- `Backdrop premiere`: passes `premiere` to the projector and holds the page
  for the picture, at most 0.9s.
- Projector: 4s opening. The frame starts as the page's own ground; the
  picture's brightest areas light first, far out of focus, and the rest follow
  by brightness; an anamorphic streak flares with them; the lens racks to sharp
  and the camera pulls back the whole time.
- The spill under the picture fades in with it instead of popping.

## Task 3: The hero's layout (`tokens/pages.ts`, `detail/layout.tsx`, views, skeletons)

- Reading order: kicker, logo, tagline, facts, ratings, actions, friends. The
  first screen ends above the dock; the synopsis starts below the fold and
  plays when scrolled to.
- Logos get equal optical area rather than equal width.
- Ratings become one quiet line: mark, then figure.
- The skeleton matches.

## Task 4: The hero's timing (`screen/detail/theme.tsx`)

One `AT` timeline: kicker 0.2, logo 0.45, tagline 1.15, facts 1.5, ratings 1.85,
actions 2.05, friends 2.3.

## Task 5: The chapters (`screen/detail/theme.tsx` and the section markup)

Heading rises word by word, its rule draws, then: facts focus in and figures
roll; cast unfolds from the lead outward; companies flick on; gallery and
videos open like a gate; poster rows are dealt; reviews rise and their stars
draw; list stacks fan out; the collection panel exposes.

## Task 6: Check and write up

Screencasts at 1440×900 and 390×844 (logo, no logo, bright picture, series,
reduced motion), types, lint, snapshots, `docs/design/06-motion.md`.
