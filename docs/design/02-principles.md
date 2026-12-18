# 2. Principles

The reasons behind the rules. When a rule seems not to fit a case, these decide
it.

- **The picture leads.** Guffin is a projection room: the chrome recedes so the
  film's own image carries the page. One colour, read from the picture, gives
  the page its mood, and the accent is that hue made vivid.
- **Dark first, light by choice.** A dark page in the picture's hue with
  near-white ink is the default. A visitor can pick light (or follow the
  device) in Account settings; `styles/themes/light.css` re-declares the same
  roles under `data-theme="light"`. Components name roles and never branch on
  the theme themselves.
- **One material for what floats.** The dock, modals, menus, tooltips, toasts
  and controls over a picture are liquid glass: a thin tint, refraction at the
  bezel, frost behind. Never glass on glass: a control inside glass is a fill
  (a well), and glass redeclares fills, edges and text ranks so the same
  classes read right inside it.
- **Light, not weight.** Hierarchy comes from content ranks and type, never from
  heavy shadows or borders. Surfaces are fills and 1px rings; layers are glass
  with its own soft shadow.
- **One answer to a touch.** Every control steps up on hover, and glass
  controls give under a press and come back with one soft wobble. Consistency
  is the polish.
- **Chosen by eye, solved where it can be checked.** Lengths, radii, type and
  timings are plain values chosen by eye, each listed once (`RADIUS`,
  `CONTROL`, `TYPE`, `SPRINGS`, the constants of section 5.4). What can be
  proved is solved: ink for contrast against the worst ground
  (`tests/contrast.test.ts`), the signals for Lc 60, a row of cards by its own
  width (`DEAL`). CSS is generated from the TypeScript (`npm run tokens`),
  never copied.
- **One way to move.** A page's content is there as soon as it is drawn. Only
  the picture behind a page comes up and drifts, and what a hand touches
  answers on a named spring, the same on every page (chapter 6).
- **Smooth before showy.** Motion that costs frames is cut, not tuned: nothing
  enters, scrolling is native, what moves runs on the compositor. Performance
  work removes motion; it never changes how a value reads (timing, sharpness,
  colour).
