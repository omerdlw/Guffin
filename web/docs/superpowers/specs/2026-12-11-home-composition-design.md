# Home page: new composition, title sequence and micro-interactions

Status: approved by Ömer on 2026-12-11 (option 3, a whole new composition).
Ömer handed the design calls to Claude ("sen en iyisini yaparsın") and declined
mockups. Follows the detail choreography
(`2026-12-11-detail-choreography-design.md`).

## Intent

After movie, series and person pages, the home page gets its title sequence.
Ömer also wants the page itself redesigned: cleaner, more premium, more fluid.
Macro animations are in place; micro-animations (hover, press, tab change,
figures, follow, like) need the same care.

Why it needs a redesign, from a walk through the page on 2026-12-11 (member,
movies mode):

- 12 chapters, 6 of them the same poster carousel under the same giant Zuume
  uppercase heading, with ~160px between them. Long and repetitive.
- "Your friends are into" can render a single poster: a mostly empty row.
- The library is four large plain tiles.
- The whole page takes the colour of whichever picture the reel shows; reading
  further down, the page turns green when the reel cuts to Avengers.
- The hero still uses the old vocabulary (`riseLines`, `settle`, `deal`), not
  the title-sequence materials (`TITLES`, `emerge`, `focus`, `unveil`, `rack`).

## The idea

A cinema: the lights go down on a full-screen picture, then a small number of
chapters, each with its own form.

## Composition

```
┌──────────────── full-bleed backdrop, 100svh ─────────────────┐
│  MEMBERS' PICK · 308 have seen it ★4.1                        │
│  [ LOGO ]                                                     │
│  2014 · Adventure · 2h 49m                                    │
│  Logline…                                                     │
│  (Open film) (Your library)                                   │
│  ───────────────────────────────────────────────────────────  │
│  01 Interstellar ━━━━━  02 Avengers ───  03 Dark Knight ───   │
└───────────────────────────────────────────────────────────────┘
  Good evening, Ömer — 120 films · 15 series · 73 to watch · 83 reviews →
  [Keep watching cards — series mode]

  01 ─ FOR YOU         [tabs] one poster carousel
  02 ─ TRAILERS        one large 16:9 feature + list of the next 4
  03 ─ WHAT TO WATCH   [Popular · Rising · In theatres · Coming soon] grid
  04 ─ THE CANON       crown + ranking (kept, refined)
  05 ─ REVIEWS         large serif quote + 3 briefs (kept, refined)
  06 ─ COMMUNITY       3 lists + members to follow, one chapter
```

### Opening (hero)

- Full-bleed, at least `100svh` minus nothing: the picture fills the first
  screen. Copy bottom-left as today.
- The picks become a numbered strip along the bottom edge: `01` + title + a
  thin progress line per feature, the running one filling over the reel's hold
  (`REEL_HOLD`). No thumbnails on desktop (Claude's call: thumbnails add noise;
  the title and the line are enough). Mobile: the strip scrolls sideways.
- Kept: `BackdropProjection` with its cut/wipe, the reel timing, the dock
  carrying the current title, the logo warm-up, members' eyebrow.

### Below the opening

- **Greeting line (members).** "Good evening, {first name}" (from
  `circle.name`; the part of day is read on the client after mount, "Welcome
  back" until then, so server and client markup match) and the library as
  one sentence of links: `120 films · 15 series · 73 to watch · 83 reviews`,
  each to its profile tab. Replaces the four tiles. Empty library: the line
  says so and offers "Find something to watch" (today's empty-state button).
  Series mode: the Keep watching cards follow, unchanged in content.
- **01 For you (members).** One chapter, one carousel, a `Segmented` tab per
  source, in this order: *Friends* (activity from people you follow, i.e.
  today's `HomeLive` when `friends`), *On your watchlist* (`circle.waiting`),
  *Your circle* (`circle.shared`), *Your taste* (`circle.matches`), *Because
  you liked X* (`circle.picks`). A tab only exists with ≥ 4 titles; if none
  qualify the chapter is not rendered. A member whose friends have fewer than 4
  entries gets *Happening now* (`feed.live`) as the first tab instead of
  *Friends* (Claude's call). Captions as today per source.
  Guests: this slot is *Happening now* (`feed.live`), a single carousel, no tabs.
- **02 Trailers.** One large 16:9 card (the newest trailer) beside a list of
  the next four (still, title, trailer name, date). Choosing one in the list
  makes it the feature; play opens the existing `VideoModal`. Mobile: the
  feature on top, the list below. Hidden under 2 trailers, as today.
- **03 What to watch.** Today's `HomeWatch` (tabs + 12-poster grid). Series
  mode adds *Trending* and *Worth the binge* as tabs here instead of their
  own shelves.
- **Series mode, *This week on TV*** (between For you and Trailers): *New
  episodes* (`fresh`) and *Coming back* (`returning`) as tabs of one carousel.
  Tab exists with ≥ 3 entries, as today. It takes the next number; numbering
  is by position, not fixed.
- **04 The canon.** Crown + ranks, kept.
- **05 Reviews.** Lead + briefs, kept.
- **06 Community.** Popular lists (3, not 6) above, members to follow below,
  one heading. Members' title still switches ("People you may know" vs
  "Reviewers to follow") as a sub-label.
- **Guests.** Manifesto right after the opening (before For you), "Roll
  credits" join at the very end; both re-set in the new chapter heading system,
  content unchanged.

### Chapter heading system

Every chapter opens with: a two-digit number and a short label in `TONE.label`
(`01 — For you`), a headline in sans semibold (between `text-heading` and
`text-figure`; the giant Zuume uppercase goes), an action link on the right
when there is one, and a hairline rule across the container that draws in.
Guest-only blurbs (`CHAPTERS[...].text`) stay, under the headline.
Spacing between chapters: roughly `gap-24 sm:gap-32` (from `gap-28 sm:gap-40`).

### Colour

The stage light follows the reel only while the opening is in view (the reel
already tracks `inView`). Out of view the light stays on the last picture it
had, so the page no longer changes colour while you read.

## Choreography

Same rules as the detail spec: each role plays once, never blocks scrolling or
clicks, reduced motion is opacity only, durations come from `pace.ts`, no new
animation library. Materials from `pace.ts`; new ones are added there.

### Opening (uses the `TITLES` timeline)

| At    | What                                                      |
| ----- | --------------------------------------------------------- |
| 0.0s  | Backdrop comes up out of the dark (`expose`)              |
| 0.2s  | Eyebrow racks into focus                                  |
| 0.45s | Logo (or title) emerges                                   |
| 1.15s | Logline unveils                                           |
| 1.5s  | Facts, one by one (`BEAT`)                                |
| 2.05s | Buttons: frame at full size, fade/scale from ~0.94, label racks (Ömer: controls must stay quick) |
| 2.3s  | Strip: numbers rack, lines draw left to right, one by one |

On a reel cut: the outgoing copy racks out (blur + fade, exit timing), the new
copy plays a short version (logo emerges, the rest racks, ~1s in all).

### Chapters (on entering the viewport)

Number + label rack → headline rises → rule draws → the chapter's own scene:

- For you / This week / What to watch: posters dealt along the row (capped
  stagger); a tab change slides the new set in from the tab's direction.
- Trailers: the feature opens (`aperture`, picture `recede`), list entries
  settle one by one.
- Greeting line: words rack in, figures tally.
- Canon: crown lands, ranks settle one by one, scores tally.
- Reviews: lead cover, then the quote unveils, briefs follow.
- Community: list poster stacks fan out, members' avatars gather.

## Micro-interactions

- **Posters** (all `TitlePoster`/`MoviePosterLink` on home): hover lifts a few
  px and tilts slightly toward the pointer (≤ 3°), a soft sheen crosses the
  picture, image scales ~1.04; press scales to 0.97. Springs: `touch` in,
  `smooth` back.
- **Tabs** (`Segmented`): the glass thumb already slides. Content swaps in the
  tab's direction (left/right by index), with an exit at `EXIT` timing.
- **Figures**: library figures and canon scores tally on entering; a figure
  that changes in place (tab swap) rolls its digits.
- **Arrows and links**: an arrow icon nudges 3px on hover; text links draw
  their underline from the left instead of fading it.
- **Carousel arrows** appear only while the row is hovered or focused.
- **Follow**: Follow → Following swaps with a check that draws; Requested
  stays plain. **Like hearts** pop once when their count is shown liked.
- **Reel strip**: hover brightens an entry and previews its line; choosing one
  cuts as today.
- **Reduced motion**: all of the above become opacity changes or nothing.

## Out of scope

- Data and queries: the feed is unchanged (`HomeFeed`); only what renders it.
- Other pages, the dock itself, the Top 100 page.
- New copy beyond headings, labels and the greeting line.

## Constraints

- Next.js in this repo differs from training data: read
  `node_modules/next/dist/docs/` before touching routing or data APIs.
- No version-suffixed names: replace components in place.
- Ömer allowed skipping tests/checks for this choreography work; the motion
  snapshot (`tests/__snapshots__/motion.test.ts.snap`) is updated if it moves.
- Keyboard rules from `a43ac51`/`e22988d` stay: focus never lands on something
  unseen; small controls keep a 44px touch target.
- Docs chapter 6 (`docs/design/06-motion.md`) gets a home section, like 6.12.

## Where it lives

- `src/discover/home/`: `view.tsx` (order), `reel.tsx` (opening), `parts.tsx`
  (chapter heading), `theme.tsx` (stage), `circle.tsx`/`live.tsx` (For you),
  `trailers.tsx`, `series.tsx`, `films.tsx`, `community.tsx`, `library.tsx`,
  `guest.tsx`, `skeleton.tsx` (must match the new layout).
- `src/design/tokens/pages.ts` (`HOME`), `src/motion/choreography/pace.ts`.

## Left to the builder

- Exact headline size and chapter spacing, tuned by eye in the browser.
- Whether the tilt/sheen lives in `MoviePosterLink` for every page or only on
  home (Claude's call: start home-only through the stage, promote later).
- Timings are starting points; verify by screencast on `localhost:3000`
  (member and guest, movies and series, desktop and mobile width).
