# Movie / Series page choreography: title sequence and chapters

Status: approved by Ömer on 2026-12-11 (option 1), with one emphasis: the hero,
the first thing the page shows, has to be exceptional, the backdrop's arrival
above all. Plan: `docs/superpowers/plans/2026-12-11-detail-choreography.md`.

## Intent

Page animations should be far more cinematic, varied and premium. Every element,
from the whole composition down to the smallest detail, can have its own move,
in a detailed choreography.

In Ömer's words (translated): a slowly unfolding title sequence; users should be
satisfied and enjoy it; the animations should be watchable, not clunky;
everything tuned just right.

## Decisions Ömer made

- Page by page. **Movie / Series first** (almost the same skeleton).
- Approach 1 below.
- Tests and checks may be skipped for this work.

## Approaches

1. **Title sequence + chapters (chosen).** The first screen plays as a timed
   sequence. Each section below plays its own small scene once, on entering the
   viewport. Never blocks clicks or scrolling.
2. Scroll-scrubbed. The user sets the tempo; text can sit half visible and
   browser support is uneven.
3. Pinned scenes. Most cinematic; hijacks scroll and tires on a long page.

## First screen (starting timings, tune by eye)

| At   | What                                           |
| ---- | ---------------------------------------------- |
| 0.0s | Backdrop comes up from dark, camera pulls back |
| 0.5s | Logo (or title); readable by about 1s          |
| 1.1s | Certificate, year, runtime, genres, one by one |
| 1.4s | Ratings, counting up                           |
| 1.9s | Friends' avatars stack in one by one           |
| 2.2s | Tagline word by word, synopsis line by line    |

## Below the fold

Each section: heading, then rule, then cards, then the small details inside them
(names, captions, figures). Sections: facts grid, cast accordion, companies,
gallery, videos, review digest, popular lists, collection, "more from / with /
like" rows, awards view. A little scroll depth on the backdrop and the section
headings (proposal).

## Out of scope (my proposal, not confirmed)

- Shared-element transition (a clicked poster growing into the film page's
  backdrop). It spans pages, so it is separate work. The film page has no large
  poster of its own.
- Other pages, and the Top 100 / WebGL scenes.

## Where it lives

- `web/src/screen/detail/theme.tsx`: one stage (`detail`) for movie, series and
  reviews.
- `web/src/motion/choreography/pace.ts`: springs and entrance functions
  (`settle`, `deal`, `land`, `draw`, `riseLines`, `lines`, `expose`). New
  materials go here first.
- `web/src/motion/choreography/choreo.ts`, `stage.tsx`: compiler and components
  (`Part`, `Section`, `Text`, `Header`, `Count`, `Swap`; `on: load | view |
ready`; word/char splitting via a role's `text` moves; stagger capped at 8).
- Markup: `screen/movie/view.tsx`, `screen/series/view.tsx`,
  `screen/detail/layout.tsx`.
- Docs: `web/docs/design/06-motion.md`.

## Why it feels flat today

29 of the detail stage's 47 entrance calls are the same `settle` (12px fade-up).

## Rules this changes

The current system (spec 2026-12-10, section 8; docs chapter 6) says: no blur in
an entrance, text arrives as one block, "nothing animates by default". The new
choreography splits text and varies materials, so chapter 6 must be updated.
Still in force unless Ömer says otherwise: each role plays once, reduced motion
is opacity only, durations come from `pace.ts`, no new animation library.

## Left to the builder / to verify

- Whether anything today can count a number up (`Count` only enters with the
  text around it; see also `MoneyCount` in `screen/movie/hero.tsx`).
- Which hero elements (social proof, ratings, log actions) already carry stage
  roles.
- Verify by screenshots or screencast in a real browser (dev server on :3000,
  e.g. `/movie/157336`).
