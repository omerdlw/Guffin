# 10. Exceptions

The only places the rules bend. Each is tuned against the picture, a device or
the pointer rather than the interface, and each is bounded to the files named
here.

- **The projection room's optics:** the reticle, the film
  tube and the projector's camera and lens springs may sit below the 5% step and
  use raw white or black.
- **The idle screen's CRT** (switch-off collapse, beam) keeps its own curves and
  timings; it imitates a device, not the interface.

- **Pointer followers** (the cursor and reticle, glass touch and glass thumbs in
  `liquid-glass.theme.ts`) run their own frame loop, because they track the pointer.
- **The liquid glass** (`liquid.css`, `liquid-glass.theme.ts`, `--liquid-*`,
  `--glass-control-*`): raw white and black, off-grid alphas, real shadows and
  `plus-lighter` blending, because it imitates light in a material.
- **The dock's geometry** (`dock/motion.ts`, `dock/theme.ts`): the 520px width, the 48px header
  row and icon.
- **The detail marquee** (`marqueeClass`): Zuume sized by width, `W / φ³`
  clamped to 96–192px, off the display ladder.
- **Scene renderers** (the Top 100 wall, the projection) keep their own
  time-bases and shaders; only their frames, `dt`, pixel ratio and leaving come
  from the engine.
- **Data-viz geometry** (the career chart's 3px gaps and bar corners) follows
  the chart, not the radius scale.

Anything else that seems to need an exception needs a role instead.
