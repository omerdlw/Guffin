# Spring Motion Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans.

**Goal:** One motion language: four named springs and two curves, and each material arrives its own way with no blur.

**Architecture:** `pace.ts` defines the springs once (SwiftUI duration and bounce), writes them as `linear()` for CSS and as framer springs for modules, and exports one entrance function per material. `defineStage` and its compiler stay; stages swap their moves.

**Spec:** `docs/superpowers/specs/2026-12-10-design-system-rework-design.md`, section 8

## Global Constraints

- Springs: `touch` 0.25/0, `snappy` 0.35/0.15, `smooth` 0.55/0, `heavy` 0.9/0.1; curves `ease-light`, `ease-exit`.
- Exits ~60% of the entrance, never bounce. Stagger 40ms, capped at 8.
- Opacity covers at most the first 120ms of a move, never the whole move (unless it is the only thing that can move: reduced motion, light).
- No blur in an entrance. Reduced motion: opacity only, at most 0.3s.
- No change to WebGL projector, Top 100 scene or cursor behaviour. At most 150 custom properties.
- Branch `design-motion`, on top of `design-kit`; native execution; reviews at the end.

## Review Focus

- A card far down the page moves once when it arrives and never again.
- Reduced motion: nothing translates, rotates or scales.
- A section that is swapped leaves before the new one lands.
- Hover and press on a card whose entrance has finished.

---

- [x] Task 1: springs, curves, material functions, tokens; compiler: opacity cover, stagger cap, no blur.
- [x] Task 2: every stage uses the material functions and spring moves; tempo and reach go.
- [x] Task 3: module motion (framework theme, dock) and CSS move to the springs; beats go.
- [x] Task 4: docs chapter 6, tests, manifest, build.
