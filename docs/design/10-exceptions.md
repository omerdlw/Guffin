# 10. Exceptions

The only places the rules bend. Each is tuned against the picture, the pointer
or light rather than the interface, and bounded to the files named here.

- **The projector's optics** (the cursor reticle, the Top 100 tunnel, the
  projector's camera and lens springs in `src/motion/webgl/projector.ts`) may
  sit below the 5% step and use raw white or black.
- **Pointer followers** (the cursor and reticle, glass touch and glass thumbs)
  run their own frame loop, because they track the pointer. The files allowed
  a loop are `ANIMATION_LOOPS` in `scripts/design-rules.mjs`.
- **The liquid glass** (`liquid.css`, `liquid-glass.theme.ts`, `--glass-*`):
  raw white and black, off-grid alphas, real shadows and `plus-lighter`
  blending, because it imitates light in a material.
- **The dock's geometry** (`dock/motion.ts`, `dock/theme.ts`): the 520px width,
  the 48px header row and icon.
- **The detail marquee** (`marqueeClass`): Zuume sized by width, `W / φ³`
  clamped to 96–192px, off the display ladder.
- **Scene renderers** (the Top 100 tunnel, the projection) keep their own
  time-bases and shaders; only their frames, `dt`, pixel ratio and leaving come
  from the engine.

Anything else that seems to need an exception needs a role instead.
