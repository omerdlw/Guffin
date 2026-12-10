# Design system rework (design)

Status: approved 2026-12-11. Phase 1 is being built.

## 1. Intent

Guffin's first design system settled the product's identity: a dark room lit by
the film on screen, liquid glass for what floats, and corners that nest. That
identity stays. What changes is the machinery under it, which has grown past
what the interface needs, and four places where the craft is uneven: control
symmetry, contrast, keyboard access and motion.

Success looks like this:

- A contributor can hold the whole token set in their head and guess a name
  correctly.
- Any two controls of the same size line up in height, text, padding and icon.
- Text passes WCAG AA on the page and on glass, whatever the picture.
- Everything can be used from the keyboard, and focus looks like Guffin.
- A poster, a headline, a sheet of glass and a chart each arrive in their own
  way, with the same spring feel.

### Goals, from the request

1. Fewer tokens. 2. Standard semantic names. 3. A rebuilt UI kit on a headless
   base. 4. A modern type scale. 5. A professional colour architecture (critical).
2. A motion language of its own, on springs. 7. Simpler liquid glass.
3. Radius kept and built into the components.

### Non-goals

- No light theme, no theme switch.
- No change to `@omerdlw/base-framework`. The dock, modal, context menu and
  toast stay the framework's; it already traps and restores focus.
- No change to the WebGL projector, the Top 100 scene, the ambient pipeline or
  the custom cursor's behaviour.
- The iOS app (`mobile/`) and `admin/` are untouched.
- Shared-element flight between pages (a poster flying into its film page).
  Worth doing later, on top of section 8.

### Anti-goals

- Two systems living side by side. No `v2` in any file, token or component name.
- A page that loses its picture's colour, or glass that reads as grey plastic.
- A component nobody calls. Every new component below names its first call site.

## 2. Where it stands (measured 2026-12-10)

| What                                          | Today                                                                            |
| --------------------------------------------- | -------------------------------------------------------------------------------- |
| CSS custom properties defined in `src`        | 307                                                                              |
| of which light and glass, in `styles/themes/` | 59                                                                               |
| Colour utilities                              | 51, each also declared a second time as a raw variable                           |
| Text roles over the 5 ink steps               | 11, about 295 uses; only `home` rebinds any                                      |
| Type steps                                    | 17                                                                               |
| Files that name a design class                | 115                                                                              |
| Entrances                                     | 116 of 169 are opacity only; most of the rest are opacity + blur                 |
| `md` control text                             | Button 13px; Input and Select 14px. Select pads 14px, the others 16px            |
| Sizes offered                                 | Button 5, Input 3, Select 2, Segmented 1                                         |
| Headless library                              | None. Select, Segmented, Switch and Tooltip are hand-written (about 2,700 lines) |

### Contrast, worst case over every hue

Page = the picture-lit top of the page. Glass = a menu or modal with a pure
white picture behind it.

| Text  | Page | On `fill` | Glass (Chromium) | Glass (Safari, Firefox) |
| ----- | ---: | --------: | ---------------: | ----------------------: |
| body  |  8.6 |         — |          **4.0** |                 **2.5** |
| muted |  4.7 |   **4.0** |          **2.1** |                 **1.3** |

Bold fails AA (4.5). Edges measure 1.1 to 1.7:1 against the page; WCAG asks 3:1
where an edge is what identifies a control. The glass figures are computed from
the tint and the tone filter, before blur, so they are a floor.

## 3. Approaches

### How to change the system

|               | Approach                                                        | Trade-off                                                                    |
| ------------- | --------------------------------------------------------------- | ---------------------------------------------------------------------------- |
| **A. Chosen** | Rename and reduce in place, one layer at a time, with a codemod | Every phase ships alone and leaves one system. Each phase touches many files |
| B             | Build a new system beside the old, move pages one by one        | Smaller diffs, but two vocabularies for weeks and double CSS                 |
| C             | One big rewrite                                                 | Fastest on paper; nothing can be checked until the end                       |

### What the UI kit stands on

|            | Library                            | Why / why not                                                                                                                                                                                                                                                                                    |
| ---------- | ---------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| **Chosen** | **Base UI** (`@base-ui/react` 1.9) | Unstyled, React 19, one package with Select, Combobox, OTP Field, Field and Slider. `actionsRef.unmount` with `preventUnmountOnClose()` lets our own spring finish before a menu leaves the page, which glass needs. Its Select can open with the chosen item over the trigger, as ours does now |
|            | Radix (`radix-ui` 1.8)             | Mature, but no Combobox. Its exits wait for CSS animations; a JS spring needs `forceMount` and our own bookkeeping                                                                                                                                                                               |
|            | React Aria Components 1.23         | Strongest accessibility, but heavier and brings its own press and collection model, which would compete with `liquid-touch`                                                                                                                                                                      |

You chose: keyboard on. You handed over: the library. Everything else below is a
proposal until you approve this document.

## 4. Tokens and names

### Rules

1. **One name per value.** A token is registered once with Tailwind
   (`@theme reference`) and valued once in `styles/themes/`. The raw mirror
   (`--ink` beside `--color-ink`) goes. Verified against Tailwind 4.3.5: scoped
   overrides and `/50` opacity both work.
2. **Name = role, then rank, then state:** `content-secondary`, `fill-hover`.
   Never a look (`ink`, `veil`) or a place (`dock-shelf`).
3. **A token earns its name with two uses.** One use is a value in its component.
4. **A context changes values, not names.** `.on-glass` and `.on-media` (section 5) re-value the same tokens, so a component never asks where it is.
5. **A budget, held by a test: at most 150 custom properties,** down from 307.

### Colour roles: 51 to 28

| Group   | Tokens                                                                                      | Replaces                                                              |
| ------- | ------------------------------------------------------------------------------------------- | --------------------------------------------------------------------- |
| Surface | `surface`, `surface-raised`, `surface-overlay`, `scrim`                                     | `page`, `plate`, `glass`, `veil` + `dim`                              |
| Fill    | `fill`, `fill-hover`, `fill-pressed`                                                        | `fill*`, `fill-lift`, `--liquid-well*`, `--glass-control*`, skeletons |
| Content | `content`, `content-secondary`, `content-tertiary`, `content-quaternary`, `content-inverse` | `ink*`, all 11 `role-*`, `on-primary`, `on-accent`                    |
| Border  | `border`, `border-strong`, `border-control`                                                 | `edge*`, `rule`, `line`, `--liquid-well-edge*`                        |
| Accent  | `accent`, `accent-fill`, `accent-fill-hover`, `accent-border`, `accent-content`             | `grade`, `chosen*`                                                    |
| Action  | `action`, `action-hover`                                                                    | `primary*`                                                            |
| Status  | `danger`, `watched`, `listed`, `liked`, `rated`                                             | unchanged, less `rated-off` (`content-quaternary`)                    |
| Focus   | `focus`                                                                                     | new                                                                   |

The page's light (its tint, fall, glows and presence) keeps its formulas as private
`--_light-*` variables that no component reads. They count toward the budget.

`heat-1…4` become `bg-accent/25`, `/40`, `/60` and `bg-accent`.

Text roles map one to one, by codemod: `title`, `name`, `quote` to `content`;
`copy`, `action` to `content-secondary`; `figure`, `meta`, `handle`, `note`,
`label` to `content-tertiary`; `mark` to `content-quaternary`. `ink-lead` and
`ink-plain` (15 uses) become `content`. Home's rebinding is replaced by
`.on-media`, and `defineStage` loses its `ink` option.

### Other scales

- **Spacing:** `fib-1…7` fold into Tailwind's 4px grid (4, 8, 12, 20, 32, 56,
  88). Nothing moves more than 2px.
- **Control heights:** `control-xs/sm/md/lg` (24, 32, 40, 48). `chrome` (36)
  becomes a constant inside the dock and modal themes, its only home.
- **Measures:** six become two: `max-w-measure` (62ch) and
  `max-w-measure-narrow` (44ch).
- **Scroll heights:** `scroll-xs…xl` and `menu*` become `scroll-sm` (24rem) and
  `scroll-lg` (34rem), each capped by the viewport.
- **Radius: unchanged**, every name and value, `nested()` and the continuous
  corners included.

## 5. Colour

The pipeline stays: picture, one page hue, every colour derived from it, solved
in code and held by tests. What changes is what it solves for.

### Text is solved against its worst ground

The ink ladder is solved today for APCA on black. It will be solved for WCAG 2
ratios against the worst ground of its context, swept over every hue. APCA stays
as a second check on order and spacing.

| Role                 | Must reach                                   |           Page L | On glass L |
| -------------------- | -------------------------------------------- | ---------------: | ---------: |
| `content`            | 7:1                                          |                1 |          1 |
| `content-secondary`  | 7:1 page, 4.5:1 glass                        |  0.842 (today's) |       0.88 |
| `content-tertiary`   | 4.5:1 on the surface and on a resting `fill` | 0.72 (was 0.669) |       0.80 |
| `content-quaternary` | 3:1; marks only, never words                 | 0.58 (was 0.506) |       0.68 |

On a hovered `fill` the tertiary step drops to about 4.2:1; hover already lifts
text to `content`, so the rule is that text on a hovered fill rises a step.

### Elevation

| Level | What                       | Surface                                        | Edge     | Shadow            |
| ----- | -------------------------- | ---------------------------------------------- | -------- | ----------------- |
| 0     | Page                       | `surface`                                      | none     | none              |
| 1     | Card, row, control         | `fill`, or `surface-raised` over another frame | `border` | none              |
| 2     | Dock, menu, tooltip, toast | glass                                          | lit rim  | `shadow-floating` |
| 3     | Modal                      | glass over `scrim`                             | lit rim  | `shadow-floating` |

Depth reads from light, as now. `shadow-raised` (today's `lift`) is for pictures
only.

### Contexts

- **`.on-glass`** (dock, menu, modal, tooltip, toast): fills and borders become
  the well's; tertiary and quaternary rise. Applied by the glass class itself.
- **`.on-media`** (text and controls on a picture: home's reel, film heroes):
  tertiary takes secondary's value, fills go from 5/10/15% to 10/15/20%. It
  replaces the `lit` button and the home rebinding.

### Glass legibility

The standard glass tint goes from 44% to 60% of the page colour, and the
brightness of what shows through drops to 0.5 in every browser. Fills inside glass
sit at 6, 10 and 14%. Every rank then passes over pure white, on the glass itself
and on a filled row inside it. Over ordinary dark scenes
the glass looks a little denser than today; this is the most visible colour
change, and the first thing to judge by eye.

### Borders

`border` and `border-strong` stay quiet (6% and 11%). `border-control` (35%, 3:1)
is used only where the edge is the control: a text field, a switch track that is
off, a checkbox-like mark. Buttons keep quiet edges, because their label and
fill identify them.

### Visitor settings

- `prefers-contrast: more`: tertiary takes secondary's value, every control gets
  `border-control`, glass turns solid.
- `prefers-reduced-transparency`: glass is `surface-overlay` (as now).

## 6. Type

The faces stay: Geist, Newsreader for long reading, Zuume for headlines, Ultra
for the certificate. Seventeen steps become eleven. They use Tailwind's own
`text-*` theme keys, so size, line, tracking and weight travel in one class and
the hand-written `type-*` utilities go. Sizes are in rem, so the browser's text
size setting works.

| Step              | Size / line                 | Tracking | Weight | For                                   | Was               |
| ----------------- | --------------------------- | -------: | -----: | ------------------------------------- | ----------------- |
| `text-caption`    | 11 / 16                     | +0.013em |    500 | Labels, badges, calendar digits       | micro, label      |
| `text-footnote`   | 12 / 16                     | +0.008em |    400 | Dates, counts, small controls         | meta              |
| `text-body`       | 14 / 20                     |        0 |    400 | Interface text, controls              | control, body     |
| `text-callout`    | 16 / 24                     | −0.005em |    400 | Card titles, large controls, synopsis | copy, base        |
| `text-reading`    | 16 / 26, 17 / 28 from 40rem | −0.003em |    400 | Newsreader prose                      | prose, prose-wide |
| `text-title`      | 18 / 24                     | −0.009em |    600 | Section titles                        | title             |
| `text-heading`    | 24 / 30                     | −0.014em |    600 | Page and surface headings             | heading           |
| `text-display-sm` | 36 to 60                    |        0 |    700 | Zuume, longest headlines              | xs, sm, md        |
| `text-display-md` | 48 to 72                    |        0 |    700 |                                       | sm, md, lg        |
| `text-display-lg` | 60 to 96                    |        0 |    700 |                                       | md, lg, xl        |
| `text-display-xl` | 72 to 128                   |        0 |    700 | Zuume, short headlines                | lg, xl, 2xl       |

- Display steps are fluid (`clamp`) between 40rem and 64rem, replacing three
  breakpoint classes per headline. Their line height is 1.
- 11px is the floor (Apple's minimum). The 10px step goes.
- Weights in use: 400, 500, 600, and 700 for Zuume only.
- The 11 `type-*` steps set tabular figures on small text today. Columns, timers
  and counters will ask for `tabular-nums` themselves.
- One caps style, `label`: caption, 600, 0.08em, uppercase. The three tracking
  tokens become that one; the slate card keeps its own value.

## 7. UI kit

### One control table

Every control reads its box from one table, `CONTROL`, so symmetry cannot drift.

| Size | Height | Text     | Side padding | Icon | Gap | Corner (`card` / `pill`) |
| ---- | -----: | -------- | -----------: | ---: | --: | ------------------------ |
| `xs` |     24 | caption  |           10 |   12 |   4 | `thumb` / full           |
| `sm` |     32 | footnote |           12 |   14 |   6 | `inset` / full           |
| `md` |     40 | body     |           16 |   16 |   8 | `card` / full            |
| `lg` |     48 | callout  |           20 |   20 |  10 | `card` / full            |

- Button, Field, Select, Segmented, Toggle, Combobox and OTP take the same
  `size`, `shape` and `width` props with the same values. `md` is the default.
- **Concentric inside:** a control inside a control is inset by
  `(outer − inner) / 2` on all sides, and its corner is `nested(outer, inset)`.
- **Optical sides:** a side that starts with an icon pads 2px less (4px at `lg`).
- **Hit area:** at least 24px everywhere, 44px on touch through an invisible
  extension.
- `intent`: `neutral`, `primary`, `accent` (was `chosen`), `danger`, `ghost`,
  `glass`. `outline` (3 call sites) becomes `neutral` or `ghost`, `lit` (the film
  and series actions over the hero) becomes `neutral` in `.on-media`, and `armed`
  (no call sites) goes.

### Components

| Component                        | Base UI part          | Notes                                                                                                               |
| -------------------------------- | --------------------- | ------------------------------------------------------------------------------------------------------------------- |
| `Button`, `Link`, `TextButton`   | Button                | `loading` keeps focus and announces itself                                                                          |
| `Field`, `Input`, `Textarea`     | Field, Input          | New `Field`: label, hint and error, joined for screen readers. First used in sign-in, profile and security settings |
| `Select`                         | Select                | Same look: grows out of its trigger, options sharpen row by row. Gains type-to-find                                 |
| `Segmented`                      | Tabs or RadioGroup    | One look, two meanings: `Tabs` when it switches a view, `RadioGroup` when it sets a value. All four sizes           |
| `Switch`                         | Switch                | Knob still turns to glass                                                                                           |
| `Toggle`                         | Toggle                | New: liked, watched, listed, filter chips, the list cards that are hand-drawn buttons now                           |
| `Combobox`                       | Combobox              | New: replaces the hand-written one in `search/action.tsx`                                                           |
| `OtpField`                       | OTP Field             | New: replaces the invisible-input boxes in `verification.surface.tsx`                                               |
| `Rating`                         | RadioGroup            | New home for `social/reviews/rating.tsx`: arrows move by half a star                                                |
| `Tooltip`, account card          | Tooltip, Preview Card | Replaces most of `tooltip.tsx` (1,073 lines). The `data-tip` attribute stays as the way to ask for one              |
| `Carousel`                       | none                  | One Tab stop; arrow keys move between cards                                                                         |
| Modal, context menu, dock, toast | none                  | The framework's, restyled through its themes                                                                        |

**One glass thumb.** The pointer, spring and lens loop now written three times
(Segmented, Switch, Select) becomes one hook, `useGlassThumb`. Base UI owns
state, focus and ARIA; the hook owns only movement.

**Call sites.** The 18 raw `<button>` elements outside `src/design` move to a kit
component, or to `Button` without an intent when they draw their own content.

### Keyboard

- `NoTab` goes, and so does the blanket `outline: none`. The "no keyboard"
  passages in chapters 1 and 7 are replaced by these rules.
- **Focus look:** `:focus-visible` only. A 2px `focus` outline (the accent mixed
  into white, at least 3:1 on every ground) 2px outside the control, while the
  control's own glass rim lights to full. The outline springs in from 6px away.
  Mouse and touch never show it.
- On a picture card the outline sits on the page outside the picture, so a bright
  poster cannot hide it.
- A field shows its focus on its shell, as today, plus the outline from the
  keyboard.
- A skip link to the main content is the first Tab stop.
- Order follows the page; the dock comes last. Escape, focus trap and focus
  return in surfaces and modals are already the framework's.
- Verified by walking each page with Tab alone: film, series, person, home,
  search, profile, one modal, one surface.

### Touch

Unchanged in feel: 1px hover swell, 2px press, glow under the finger. One touch
system, `liquid-touch`; stages stop adding their own press and hover to buttons.

## 8. Motion

### Springs are the vocabulary

Nine curves, seven beats and a two-number spring lattice become four named
springs and two curves, defined once and written to both CSS (`linear()`) and JS.

| Token    | Duration | Bounce | For                                  |
| -------- | -------: | -----: | ------------------------------------ |
| `touch`  |    0.25s |      0 | Hover, press, colour                 |
| `snappy` |    0.35s |   0.15 | Thumbs, toggles, menus, small things |
| `smooth` |    0.55s |      0 | Text, layout, sheets                 |
| `heavy`  |     0.9s |    0.1 | Posters, hero pictures, the dock     |

`ease-light` is for light and colour on a picture, and `ease-exit` for leaving.
Exits take about 60% of the entrance and never bounce. One stagger, 40ms, capped
at 8 items. Duration and bounce are the pair Apple's SwiftUI springs use, so a
value can be carried to the iOS app.

### Each material arrives its own way

This replaces blur-fade. Opacity may cover the first 120ms of a move; it is never
the whole move. Blur leaves entrances entirely.

| Material                                  | Entrance                                                                         | Why                                          |
| ----------------------------------------- | -------------------------------------------------------------------------------- | -------------------------------------------- |
| **Picture** (hero, backdrop)              | Exposes: dark and slightly close, then light comes up while it pulls back        | A projector lamp warming. Exists today; kept |
| **Card** (poster, review, list)           | Is dealt: 28px from the side its row scrolls from, turned 2°, landing on `heavy` | It has weight and comes from the row         |
| **Headline**                              | Rises line by line from behind its own baseline, masked                          | Title cards, credits                         |
| **Text**                                  | Moves 12px as one block with its headline, on `smooth`. No motion of its own     | Reading starts at once                       |
| **Glass**                                 | Grows out of what opened it and returns there. Never fades                       | Glass has volume                             |
| **Line and figure** (rule, chart, rating) | Is drawn from its origin; numbers count up beside it                             | Ink being laid down                          |
| **Chosen mark** (tab thumb, highlight)    | Travels from the last place to the new one, stretching with speed                | It is one object                             |

### Each page opens in one way

| Page                | Opening                                                                 |
| ------------------- | ----------------------------------------------------------------------- |
| Home                | The reel exposes, then the rows deal from the right                     |
| Film, series        | The picture exposes, the title rises in lines, the cast deals as a hand |
| Person              | The portrait lands first on `heavy`; the films deal after it            |
| Company             | The mark draws; the films fill in as a wall, nearest the mark first     |
| Profile             | The avatar lands, the diary's marks are drawn day by day                |
| Search and surfaces | `snappy`, no delay; results slide up a single step                      |
| Legal               | Still                                                                   |

- Only what is on screen at arrival plays in full. Further down, a section moves
  once as it enters and never again.
- `defineStage` and its CSS compiler stay. `rise`, `fade`, `reveal` and `load`
  are replaced by one function per material: `expose`, `deal`, `riseLines`,
  `settle`, `draw`.
- Reduced motion: opacity only, at most 0.3s, as now.

## 9. Liquid glass

The look stays. `@omerdlw/liquid-glass` is not changed; only the names and values
Guffin hands it.

|                         | Today                   | After                                                         |
| ----------------------- | ----------------------- | ------------------------------------------------------------- |
| Materials in the engine | 7                       | 3: `regular`, `sheer`, `lens`                                 |
| Classes                 | 11 `liquid-*`           | 3: `glass`, `glass-sheer`, `glass-lens`, plus `glass-control` |
| Design variables        | 59                      | 12                                                            |
| Rim colours             | 12 (four sets of three) | 1 light colour and 1 strength                                 |

- **`glass`**: menus, modals, toasts, controls on a picture, account card.
  **`glass-sheer`**: no frost; the dock, tooltips, the cast. **`glass-lens`**:
  clear; moving thumbs, carousel arrows, the cursor.
- **The rim** is one gradient with fixed proportions (key 14.6%, fill 9%, shade
  3.4%) times `--glass-rim`, in the colour `--glass-light`. Chosen, hovered,
  focused and dock rims only change the strength.
- **`glass-control`** (controls lying on the page) is `fill` + rim, with no values
  of its own.
- The variables: `--glass-tint`, `--glass-tint-hover`, `--glass-light`,
  `--glass-rim`, `--glass-rim-width`, `--glass-shadow`, `--glass-frost`,
  `--glass-tone`, `--glass-bend`, `--glass-bezel`, `--glass-glow`,
  `--glass-glow-wash`. What the engine writes at runtime (lens, light angle,
  touch position) is private and prefixed `--_glass-`.
- Special tints (poster colour on a review card, the deep library drawer) set
  `--glass-tint` where they are used.
- The long scoped selector (`.liquid-control:not(:where(.dock-root, …))`) goes:
  `.on-glass` already turns a control into a plain fill, so glass on glass cannot
  happen.

## 10. Phases

Each phase is its own plan, ships alone, and updates its chapters in
`docs/design`, its tests and the manifest in the same change.

|     | Phase            | Contains                                                                | Done when                                                       |
| --- | ---------------- | ----------------------------------------------------------------------- | --------------------------------------------------------------- |
| 0   | Clear the ground | The uncommitted home and design work is committed by its owner          | `git status` is clean                                           |
| 1   | Foundation       | Sections 4, 5, 6; the codemod; a token page at `/design` in development | No old name left in `src`; contrast tests pass                  |
| 2   | Glass            | Section 9                                                               | 3 materials, 12 variables; before and after compared on 6 pages |
| 3   | Kit and keyboard | Section 7                                                               | Control table tested; every page walked with Tab                |
| 4   | Motion           | Section 8                                                               | No blur in an entrance; every stage uses the material functions |

The `/design` page shows every token and component in every state on a neutral, a
dark and a bright picture. It is where each phase is judged by eye.

### Checks

- `npm test`, `npm run typecheck`, `npm run lint`, `npm run audit:design`.
- New tests: contrast over every hue on page, fill and glass; the custom property
  budget; one box per control size; no retired name in `src`.
- Screenshots of home, film, person, profile, search and one surface before and
  after each phase, in Chromium and Safari.
- Scrolling and opening a menu on a film page must not drop more frames than
  before the phase.

### Risks

- **Wide diffs.** Phase 1 touches about 115 files. The codemod is a script with
  its own test, kept until phase 1 lands, then deleted.
- **The denser glass** may feel heavy on quiet pages. If so, the tint can follow
  the brightness of the picture, which the ambient palette already knows.
- **Base UI and the dock.** A select inside a dock surface opens in a portal, so
  the dock's focus trap must accept it. This is the first thing phase 3 tries.
- **Bundle size.** Base UI replaces about 2,700 hand-written lines but adds its
  own. Phase 3 measures the page's JavaScript before and after.

## 11. Calls made here, for you to check

1. The standard glass is denser (44% to 60%), so menus stay readable over white.
2. `md` buttons go from 13px to 14px text to match fields.
3. Buttons at `sm` round at 12 and `xs` at 10, from the same radius set, instead
   of 18, so a small button keeps the same shape as a large one.
4. Fibonacci spacing folds into the 4px grid.
5. Fields and switches that are off get a visibly stronger edge.
6. `outline`, `lit` and `armed` button styles are removed.
7. Text roles (`role-*`) are removed in favour of four content ranks.

## 12. Left to the builder

Exact solved lightnesses, the codemod's form, file layout inside
`src/design/styles`, the fluid type formula, how `useGlassThumb` is split, and the
order of components within phase 3.
