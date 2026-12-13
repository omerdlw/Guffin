# Home composition Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** the home page becomes six distinct chapters under a full-screen
opening that plays as a title sequence, with crafted micro-interactions.

**Architecture:** layout lives in `src/discover/home/*` and `HOME` tokens;
motion is roles in the `home` stage (`discover/home/theme.tsx`) built from
`pace.ts` materials, compiled to CSS by `choreo.ts`. Which chapters exist and
their numbers is one pure function in `model.ts`, so the view, the skeleton
and the test agree. No new library, no data changes.

**Tech Stack:** Next.js (this repo's version: read `node_modules/next/dist/docs/`
before touching routing/data), React 19, Tailwind v4, the in-house
choreography (`src/motion/choreography`), vitest.

**Spec:** `docs/superpowers/specs/2026-12-11-home-composition-design.md`

## Global Constraints

- A role plays once; nothing blocks clicks or scrolling.
- Reduced motion is opacity only.
- Durations and curves come from `pace.ts`; new materials are added there.
- Buttons/filters: frame at full size, fade/scale from ~0.94, done well under
  1s; slow reveals only for pictures, titles and prose (Ömer).
- No version-suffixed names; replace components in place.
- Keyboard: focus never lands on something unseen; small controls keep a 44px
  touch target.
- Tests may be skipped for motion (Ömer); `npm run typecheck` and `npm run
  lint` must pass; `tests/__snapshots__/motion.test.ts.snap` is updated if it
  moves.
- Feed (`HomeFeed`, `queries.ts`) unchanged.

## Review Focus

- A member with an empty circle (no friends, no matches, no picks): For you
  falls back to *Happening now*, or disappears; numbers stay consecutive.
- A feature without a logo, a very wide logo, a single feature (no strip).
- Leaving the opening mid-reel: the page colour stops following the reel.
- A tab change while its posters are still being dealt: no flash, no stuck
  hidden cards.
- Phone width (390px): strip scrolls, trailers stack, chapter heading wraps.

Pinned by tests in Task 1 (`chapterOrder`); the rest by the screencast in
Task 8.

---

### Task 1: Chapter order and the heading system

**Files:**
- Modify: `src/discover/home/model.ts` (add `ChapterId`, `chapterOrder`,
  `forYouTabs`, `tvTabs`)
- Modify: `src/discover/home/parts.tsx` (`ChapterHead`, `Chapter`)
- Modify: `src/discover/home/view.tsx` (order, numbers)
- Modify: `src/design/tokens/pages.ts` (`HOME.chapters`, `HOME.chapterTitle`)
- Test: `tests/home.test.ts` (new)

**Interfaces:**
- Produces:
  - `type ChapterId = "for-you" | "tv" | "trailers" | "watch" | "canon" | "reviews" | "community"`
  - `type ForYouTab = "friends" | "now" | "waiting" | "shared" | "matches" | "picks"`
  - `forYouTabs(feed: HomeFeed): ForYouTab[]` — order friends|now, waiting,
    shared, matches, picks; each only with ≥ 4 titles; `friends` when
    `circle.activity.length >= 4`, otherwise `now` when `feed.live.length >= 4`.
    Guests (`circle === null`): `["now"]` if `live.length >= 4`, else `[]`.
  - `type TvTab = "fresh" | "returning"`; `tvTabs(feed): TvTab[]` — series mode
    only, each with ≥ 3.
  - `chapterOrder(feed: HomeFeed): ChapterId[]` — `for-you` if tabs,
    `tv` if tvTabs, `trailers` if ≥ 2, `watch` if any shelf, `canon` if rated,
    `reviews` if any, `community` if lists or members.
  - `ChapterHead({ number, label, title, text?, actions? })` and
    `Chapter({ chapter, number, title?, actions? })`; `number` is 1-based and
    printed as two digits.

- [ ] **Step 1: Write the failing tests** in `tests/home.test.ts`, building a
  feed fixture with a `feed()` helper (all lists empty, `mode: "movies"`,
  `circle: null`) and overriding per test:
  - guest with 4 live entries → `forYouTabs` is `["now"]`
  - member with 3 activity and 5 live → first tab `"now"`
  - member with 1 shared title → no `"shared"` tab
  - movies mode → `tvTabs` is `[]`; series with 3 fresh, 2 returning → `["fresh"]`
  - empty feed → `chapterOrder` is `[]`; feed with 1 trailer → no `"trailers"`
  - full member series feed → `["for-you","tv","trailers","watch","canon","reviews","community"]`

- [ ] **Step 2: Run** `npx vitest run tests/home.test.ts` — FAIL (not exported).
- [ ] **Step 3: Implement** the three functions in `model.ts`.
- [ ] **Step 4: Run** `npx vitest run tests/home.test.ts` — PASS.
- [ ] **Step 5: Heading.** `ChapterHead` renders: a `TONE.label` line
  `01 — {label}` (part `mark`), the title as sans semibold sized between
  `text-heading` and `text-figure` (`HOME.chapterTitle`, part `title`), actions
  right (part `header`), a 1px rule across (`data-slot="rule"` inside part
  `header` — place the rule in its own part `rule`), the guest blurb under it.
  `HOME.chapters`: `gap-24 sm:gap-32`.
- [ ] **Step 6: View.** `view.tsx` computes `chapterOrder(feed)` once and
  passes `number={order.indexOf(id) + 1}` to each chapter; order per spec,
  manifesto (guest) right after the opening, join last, both unnumbered.
- [ ] **Step 7: Run** `npm run typecheck` — no errors.
- [ ] **Step 8: Commit** `feat(home): six chapters, numbered, one heading system`

### Task 2: The opening

**Files:**
- Modify: `src/discover/home/reel.tsx`, `src/discover/home/theme.tsx`,
  `src/design/tokens/pages.ts` (`HOME.reel*`), `src/discover/home/model.ts`
  (`REEL_CLASS`)

**Interfaces:**
- Consumes: `TITLES`, `BEAT`, `emerge`, `letters`, `focus`, `rack`, `unveil`,
  `draw`, `expose` from `pace.ts`.
- Produces: `Strip({ at, features, onChoose, onDone, playing, round })`
  replacing `Picks` (same props).

- [ ] **Step 1: Full bleed.** `HOME.reel` becomes `min-h-svh` (the copy sits
  above the strip, the strip above the dock). Bleed and scrims unchanged.
- [ ] **Step 2: Strip.** Below the copy, full container width, one column per
  feature: a `HomePart name="pick"` holding a plain button (`01` in tabular
  caption, then the title) and `PICK_LINE` with the running `tick`. Desktop: no
  thumbnails; under `sm` the strip scrolls sideways (`scrollbar-none`, snap).
  Hover: title to `text-content`, its line to `bg-border-strong` → brighter.
  Keeps `aria-current`, `aria-label`, `onAnimationEnd` → `onDone`.
- [ ] **Step 3: Light.** `setLead` only while `inView`; when the reel leaves
  view, the last lead stays (no call).
- [ ] **Step 4: Roles** in `theme.tsx` on the `TITLES` timeline: `backdrop`
  as today (`expose`); `eyebrow` `focus` at `kicker`; `logo` `emerge` at
  `title`; `headline` `letters` at `title`; `copy` `unveil({on:"load"})` at
  `tagline`; `meta` items `focus` at `facts` with `stagger: BEAT` (make each
  fact a `HomePart` item, `index`); `actions` → slots `control`
  (`settle` from `{opacity:0, scale:0.94}`, `cover: 0.3`) and `face` (`rack`)
  at `actions`, as in `screen/detail/theme.tsx`; `pick` `focus` at `friends`
  with `stagger: BEAT`, its line part `stripLine` `draw` at the same time.
- [ ] **Step 5: Reel cut.** `feature` section `leave`: `{opacity: 0, blur}`
  is not allowed in leave (`blur` is entrance only) → leave is
  `{opacity: 0, y: -8}` at `exit("snappy")`; incoming copy uses `HomeSwap`
  entrance: logo `emerge({ on: "view", duration: 1.1, cover: 0.5 })`, the rest
  `rack`. If `Swap` children replay load roles by design, verify; otherwise
  give the swapped copy its own `view` roles (`logoCut`, `copyCut`).
- [ ] **Step 6: Run** `npm run typecheck` and open `localhost:3000` — the
  sequence plays in order; a click on strip entry 3 cuts to it.
- [ ] **Step 7: Commit** `feat(home): a full-screen opening on the title-sequence timeline`

### Task 3: Greeting, For you, This week on TV

**Files:**
- Modify: `src/discover/home/library.tsx` (`HomeLibrary` → `HomeGreeting`)
- Create: `src/discover/home/for-you.tsx` (`HomeForYou`, `HomeTv`)
- Delete content from: `circle.tsx`, `live.tsx` (captions move to `for-you.tsx`
  or stay exported; remove the shelves), `series.tsx` (`HomeFresh`,
  `HomeReturning` shelves → captions kept)

**Interfaces:**
- Consumes: `forYouTabs`, `tvTabs`, `ChapterHead` (Task 1).
- Produces: `HomeGreeting({ name, library, username })`,
  `HomeForYou({ feed, number })`, `HomeTv({ feed, number })`.

- [ ] **Step 1: Greeting.** One line: `Good evening, {first name}` (part of
  day from the client clock after mount; `Welcome back` before), then the four
  library figures as links `120 films · 15 series · 73 to watch · 83 reviews`
  (figures in `Count` so they tally, part `figure`), arrow link to the profile.
  Empty library: `Your library is empty` + today's "Find something to watch".
  Series mode: `HomeContinue` follows, unchanged.
- [ ] **Step 2: For you.** `Segmented` tabs labelled Friends / Happening now /
  On your watchlist / Your circle / Your taste / Because you liked {X};
  one `Carousel` inside `HomeSwap cue="slides" id={tab}`; captions as the old
  shelves had them. Not rendered when `forYouTabs` is empty; no tabs with one.
- [ ] **Step 3: This week on TV.** Same pattern, tabs New episodes / Coming
  back, `FreshCaption` and `ReturningCaption` reused.
- [ ] **Step 4: Run** `npm run typecheck` and look at member + guest, movies +
  series.
- [ ] **Step 5: Commit** `feat(home): greeting line and two tabbed chapters`

### Task 4: Trailers

**Files:** Modify `src/discover/home/trailers.tsx`

**Interfaces:** Produces `HomeTrailers({ trailers, number })`.

- [ ] **Step 1:** Grid `lg:grid-cols-[minmax(0,1.618fr)_minmax(0,1fr)]`: the
  chosen trailer as a 16:9 `MediaCard` (play opens `VideoModal`), part `cover`;
  beside it the next four as rows (w-28 still, title, trailer name, date),
  part `entry`, each a button that makes it the feature (`aria-pressed`).
  Under `lg` the list follows below.
- [ ] **Step 2:** Feature change crossfades through `HomeSwap cue="slides"`.
- [ ] **Step 3: Run** `npm run typecheck`; play a trailer, choose another.
- [ ] **Step 4: Commit** `feat(home): one trailer on the big screen, the next four beside it`

### Task 5: Watch, canon, reviews, community

**Files:** Modify `films.tsx`, `reviews.tsx`, `community.tsx`, `series.tsx`,
`view.tsx`

**Interfaces:** Produces `HomeCommunity({ lists, members, membersTitle, number })`;
`HomeWatch` gains `trending?: HomeTitle[]`, `top?: HomeTitle[]` (series mode
tabs *Trending*, *Worth the binge*, each with ≥ 4).

- [ ] **Step 1:** `HomeWatch`, `HomeCanon`, `HomeReviews` take `number` and
  use the new heading. Canon crown title drops to the new scale's largest step
  (keep Zuume only for figures).
- [ ] **Step 2:** `HomeCommunity`: lists (first 3) then a sub-heading
  (`membersTitle`, `text-title`) and the member row; one `HomeSection
  cue="community"` (rename `lists`/`members` cues in the stage).
- [ ] **Step 3:** Remove `HomeSeriesShelf` and its two uses.
- [ ] **Step 4: Run** `npm run typecheck && npm run lint`.
- [ ] **Step 5: Commit** `feat(home): watch, canon, reviews and community under one heading system`

### Task 6: Chapter choreography

**Files:** Modify `src/discover/home/theme.tsx` (roles, sections list),
`src/motion/choreography/pace.ts` only if a material is missing.

- [ ] **Step 1:** Heading: `mark` `focus`, `title` `lines()`, `rule` `draw`
  with delay `BEAT * 2`, `header` `settle` at `BEAT * 4`.
- [ ] **Step 2:** Scenes: `slide`/`card` `deal` (capped stagger);
  greeting `greet` `words`, `figure` slot `reel` `tally`; trailers `cover`
  `aperture` + slot `image` `recede`, `entry` `settle` staggered; canon
  `crown` `land`, `rank` `settle` staggered, scores `tally`; reviews `cover`
  `aperture`, `lead` `unveil`, `review` `settle`; community `list` slot
  `leaf` `fan`, `member` slot `avatar` `gather`.
- [ ] **Step 3:** Tab swap direction: `HomeSwap` gets a `data-dir` (`1`/`-1`
  from the tab index change) and `slides` enter is `deal` with
  `x: calc(var(--dir,1) * 28px)` — if `Look.x` can't read a var through the
  compiler, use two cues `slides-next`/`slides-back`.
- [ ] **Step 4: Run** `npx vitest run tests/motion.test.ts -u` if the snapshot
  covers the home stage; `npm run typecheck`.
- [ ] **Step 5: Commit** `feat(home): each chapter plays its own scene`

### Task 7: Micro-interactions

**Files:** `theme.tsx` (hover/press/rest), `parts.tsx`, `community.tsx`,
`src/app/globals.css` or the home stage CSS for tilt/sheen.

- [ ] **Step 1: Posters.** Home `media` kind: hover `y: -4`, image
  `scale 1.04`; press `scale 0.97`; tilt toward the pointer ≤ 3° via a
  `pointermove` handler writing `--tx/--ty` on the frame (rAF, reset on leave,
  off under reduced motion and coarse pointers); a sheen as a gradient
  pseudo-element whose position follows `--tx`. Home only.
- [ ] **Step 2: Links and arrows.** `TEXT_LINK_CLASS` draws its underline from
  the left (background-size transition); arrow icons (`data-slot="icon"`)
  nudge `x: 3` on the link's hover.
- [ ] **Step 3: Carousel arrows** on home appear on row hover/focus-within
  (opacity, `touch` spring); always visible on coarse pointers.
- [ ] **Step 4: Follow / like.** Following shows a check whose stroke draws
  (`stroke-dashoffset`, `snappy`); a liked heart pops once (`scale 1 → 1.2 → 1`,
  `snappy`).
- [ ] **Step 5: Run** `npm run typecheck && npm run lint`; check hover with a
  mouse and with reduced motion on.
- [ ] **Step 6: Commit** `feat(home): posters, links, follow and likes answer the hand`

### Task 8: Skeleton, docs, check

**Files:** `src/discover/home/skeleton.tsx`, `docs/design/06-motion.md`,
`docs/design/manifest.json` if the docs check asks.

- [ ] **Step 1:** Skeleton mirrors the new layout (full-screen opening with
  strip, greeting line, chapter headings with number line, one carousel, the
  trailer split).
- [ ] **Step 2:** `06-motion.md`: a home section next to 6.12 (timeline table,
  chapter scenes, micro-interactions).
- [ ] **Step 3: Verify** at 1440×900 and 390×844: member movies, member
  series, guest; a reel cut; tab changes; reduced motion. Checks: `npm run
  typecheck`, `npm run lint`, `npx vitest run tests/home.test.ts
  tests/motion.test.ts`, `npm run docs:check`.
- [ ] **Step 4: Commit** `docs(design): the home page's title sequence and chapters`
