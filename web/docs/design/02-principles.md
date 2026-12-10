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
- **Computed, not chosen.** The scales come from three series in
  `src/design/tokens/harmony.ts`: φ for time and reading leading, Fibonacci
  for staggers, blur and spacing, and equal temperament (`16 · 2^(n/12)`) for
  type, radius, controls and the page frame. Ink is solved for perceived
  contrast (APCA), and every spring is a point on one lattice, `tone(q, n)`. A
  value is a seed run through a function, and tests hold every written copy to
  it. The few values set by the eye instead are listed as fixed constants
  (section 5.4).
- **Each page its own rhythm.** Motion is written per page, not inherited.
  Components name their parts; the page decides how they move (chapter 6).
- **Visible quality over measured speed.** Performance work must not change what
  is seen: animation timing, scroll feel and image sharpness are part of the
  design.
