# 2. Principles

The reasons behind the rules. When a rule seems not to fit a case, these decide
it.

- **The picture leads.** Guffin is a projection room: the chrome recedes so the
  film's own image can carry the page. One palette, read from the picture, gives
  the page its colour (the mood) and its accent (the grade: that hue made
  vivid).
- **One theme, in the dark.** A dark page in the picture's hue with near-white
  ink. Components name roles and `styles/themes/` gives each role its one value.
  There is no light mode, no theme switch and no `data-theme`: never add a
  second value for a role.
- **One material for what floats.** The dock, modals, menus, tooltips, toasts
  and controls over a picture are all liquid glass: a thin tint, refraction at
  the bezel, frost behind. Never glass on glass: a control inside glass is a
  fill (a well): glass declares its own fills, edges and text ranks, so the
  same classes read right inside it.
- **Light, not weight.** Hierarchy comes from content ranks and type, never from
  heavy shadows or borders. Surfaces are fills and 1px rings; layers are glass
  that falls on a shadow cut from the page's own hue.
- **One answer to a touch.** Every control answers the same way: its state steps
  up on hover, and glass controls give under a press and come back with one soft
  wobble. Consistency is the polish.
- **Chosen by eye, solved where it can be checked.** Lengths, radii, type and
  timings are plain values chosen by eye, each listed once (`RADIUS`,
  `CONTROL`, `TYPE`, `SPRINGS`, the fixed constants of section 5.4). What can
  be proved is solved instead: ink is solved for contrast against the worst
  ground a picture can give (`tests/contrast.test.ts`), the signals for Lc 60,
  and a row of cards is dealt by its own width (`DEAL`). Values that CSS needs
  are generated from the TypeScript (`npm run tokens`), never copied.
- **One way to move.** A page's content is there as soon as it is drawn. Only
  the picture behind a page comes up and drifts, and what a hand touches
  answers on a named spring, the same on every page (chapter 6).
- **Smooth before showy.** Motion that costs frames is cut, not tuned:
  nothing enters, scrolling is native, and what moves runs on the compositor.
  Performance work must not change how a value reads (timing, sharpness,
  colour), only remove motion that cannot be afforded.
