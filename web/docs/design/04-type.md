# 4. Type

Three faces, one computed scale. Text is sized only through `type-*` utilities;
each step carries its own line height and tracking.

**Source of truth:** `src/design/tokens/type.ts` (the scale, from the seeds
in `harmony.ts`), `src/design/styles/tokens/` (the written result),
`src/design/tokens/layout.ts` (headlines and prose).

## 4.1 Faces

| Face       | Variable                           | Loaded in                                   | For                                                                                                         |
| ---------- | ---------------------------------- | ------------------------------------------- | ----------------------------------------------------------------------------------------------------------- |
| Geist      | `--font-geist` → `font-sans`       | `next/font/google` in `src/app/layout.tsx`  | The interface: every control, label, figure and the synopsis; variable on `wght`                            |
| Newsreader | `--font-newsreader` → `font-serif` | `next/font/google` in `src/app/layout.tsx`  | The reading voice: biography, tagline (italic), the home lead (the synopsis and review cards read in Geist) |
| Zuume      | `--font-zuume` → `font-zuume`      | `next/font/local` (`zuume-bold.woff2`, 700) | The headline ladder and big figures, always uppercase bold                                                  |
| Ultra      | `--font-rating` → `font-rating`    | `next/font/google` in `src/app/layout.tsx`  | The film's certificate only (R, PG-13), as the rating mark prints it; not preloaded                         |

`--font-*` is reset in the system tokens; only these four exist. The serif is
never set below `type-copy`, and never on a control, label or figure:
`PROSE_TYPE` carries it for long-form reading.

## 4.2 Scale

Sizes are `type-*` utilities (`styles/type.css`). Tailwind's sizes
(`text-sm` …) and arbitrary ones (`text-[13px]`) are off.

A step is a **pitch**: the 16px root moved n semitones in equal temperament,
`16 · 2^(n/12)`, rounded to the pixel. Twelve semitones are an octave, so
`type-display-2xl` (+36) is three octaves over the root. Its **line height** is
the size times a just interval, snapped to the grid, and its **tracking** lies
on one optical curve (section 4.4). `npm test` (`tests/design.test.ts`)
holds `styles/tokens/` and this table to the function.

| Utility            | Pitch            | px / line                   | Interval            | Tracking          | Figures | For                                          |
| ------------------ | ---------------- | --------------------------- | ------------------- | ----------------- | ------- | -------------------------------------------- |
| `type-micro`       | −8               | 10 / 12                     | minor third 6:5, up | +0.02em           | tabular | Calendar digits, badges, captions under 11   |
| `type-label`       | −7               | 11 / 16                     | minor third 6:5, up | +0.013em          | tabular | Small caps labels (`TONE.label`), fine print |
| `type-meta`        | −5               | 12 / 16                     | minor third 6:5, up | +0.008em          | tabular | Dates, counts, descriptions, tooltips        |
| `type-control`     | −4               | 13 / 16                     | minor third 6:5, up | +0.004em          | tabular | Buttons, chips, compact rows                 |
| `type-body`        | −2               | 14 / 20                     | fifth 3:2           | 0                 |         | The default UI text                          |
| `type-copy`        | −1               | 15 / 24                     | fifth 3:2           | −0.003em          |         | Card titles and excerpts; dock titles        |
| `type-base`        | 0                | 16 / 24                     | fifth 3:2           | −0.005em          |         | Larger titles                                |
| `type-prose`       | 0, +1 from 40rem | 16 / 26, 17 / 28 from 40rem | golden φ            | −0.003 / −0.004em |         | Long-form reading (`PROSE_TYPE`)             |
| `type-title`       | +2               | 18 / 28                     | fifth 3:2           | −0.009em          |         | Section, list and dialog titles              |
| `type-heading`     | +7               | 24 / 32                     | fourth 4:3          | −0.014em          |         | Page headings and figures inside a layer     |
| `type-display-xs`  | +14              | 36 / 1                      | unison              | —                 |         | The Zuume ladder, big figures                |
| `type-display-sm`  | +19              | 48 / 1                      | unison              | —                 |         |                                              |
| `type-display-md`  | +23              | 60 / 1                      | unison              | —                 |         |                                              |
| `type-display-lg`  | +26              | 72 / 1                      | unison              | —                 |         |                                              |
| `type-display-xl`  | +31              | 96 / 1                      | unison              | —                 |         |                                              |
| `type-display-2xl` | +36              | 128 / 1                     | unison              | —                 |         |                                              |

**Intervals.** A measure names how a step's lines are spaced:

| Measure   | Interval        | Grid            | Steps                                       |
| --------- | --------------- | --------------- | ------------------------------------------- |
| `compact` | minor third 6:5 | 4px, rounded up | Single-line UI: micro, label, meta, control |
| `text`    | fifth 3:2       | 4px, nearest    | Interface text: body, copy, base, title     |
| `heading` | fourth 4:3      | 4px, nearest    | `type-heading`                              |
| `reading` | golden φ        | 1px             | `type-prose`: long-form reading             |
| `display` | unison 1:1      | —               | The Zuume ladder, set on its caps           |

The display ladder climbs in consonances too: +14 → +19 is a fourth, +19 → +23 a
major third, +23 → +26 a minor third, then two fourths.

A `leading-*` or `tracking-*` class beside a `type-*` wins over the step's own
(the utilities read `--tw-leading` / `--tw-tracking` first). `cn` knows the
`type-*` family, so a later step replaces an earlier one.

## 4.3 Line height

Use the step's own. Beyond it: `leading-none` for a single line set tight,
`leading-3` to `leading-9` (the 4px grid) for a paragraph, and `leading-crop`
(0.8) to set a Zuume figure on its caps. `tight`, `snug`, `relaxed` and
arbitrary line heights are off.

## 4.4 Tracking

Tracking is optical and lives in the step. The steps (Inter's and Newsreader's) lie on one exponential,
0 at the body size and open to +0.02em at the micro size:
`tracking(s) = K · (e^(−(s − 14) / 5) − 1)`, with K set by that opening. Small
text opens, large text closes in toward −K, and prose sits halfway back toward
zero (reading wants air, not grip). Zuume sets its own spacing, so the display
ladder has none.

Never add tracking by hand, except through these three roles:

| Token              | Value  | For                                            |
| ------------------ | ------ | ---------------------------------------------- |
| `tracking-label`   | 0.14em | Small caps labels                              |
| `tracking-tagline` | 0.12em | A spaced caps line set larger (the cast stage) |
| `tracking-slate`   | 0.32em | The intermission card                          |

## 4.5 Weight

Use `font-medium`, `font-semibold` and `font-bold`; `font-normal` only to return
to the body weight inside a heavier line (a year after a title). Each weight has
one value in `styles/themes/`: light ink on the dark page reads at its nominal
weight.

| Weight            | `styles/themes/` |
| ----------------- | ---------------: |
| normal (the body) |              400 |
| `font-medium`     |              500 |
| `font-semibold`   |              600 |
| `font-bold`       |              700 |

`font-bold` keeps Tailwind's own 700 (no `styles/themes/` row): Zuume's one cut,
badges and the crash screen's glyph.

## 4.6 Headlines

Page headlines are Zuume, uppercase and bold, sized by the length of the text so
a long title steps down instead of wrapping into a wall
(`src/design/tokens/layout.ts`):

```ts
headlineClass(title, TITLE_LIMITS); // movie: TITLE_LIMITS = [26, 37, 49]
// ≤ 26 chars: display-lg → sm:display-xl → lg:display-2xl
// ≤ 37:       display-md → display-lg → display-xl
// ≤ 49:       display-sm → display-md → display-lg
// longer:     display-xs → display-sm → display-md
```

- `HEADLINE_BOX` pulls the caps onto the grid (Zuume's ascent sits high: a
  −0.14em top shift rounded to whole pixels, and matching margins).
- `HEADLINE_TYPE` is the face and the largest step, for skeletons.
- `marqueeClass(text, [short, …])` is the detail hero's marquee: a short name is
  set at `W / φ³`, the viewport less its gutters over φ³ (`(100vw − 2rem) / 4.236`,
  `− 3rem` from sm), clamped between 96px (+31) and 192px (+43), and a flat 192px
  from lg (`MARQUEE_SIZE`). Past `short` characters it
  falls back to `headlineClass`. It is the one place a size sits off the ladder
  (chapter 10).
- `personNameClass(name)` is the person hero's name on one line: the headline
  ladder one step under a film's title (`PERSON_NAME_LIMITS` 26 / 37
  characters step it down again); on a phone it may balance onto two lines.

## 4.7 Labels and small actions

- **`TONE.label`** is `type-label font-semibold tracking-label uppercase`. Every
  small caps label uses it. A label set at `type-micro` (a badge, the reticle)
  adds `tracking-label` itself. A centred label pulls back its last letter's
  tracking with `-mr-(--tracking-label)`.
- **`TONE.link`** is a label-sized action ("More", "Read more"): the label,
  `content-tertiary` rising to `content`.
- **Prose** is `PROSE_CLASS`: `max-w-article text-left font-serif type-prose text-pretty`.
