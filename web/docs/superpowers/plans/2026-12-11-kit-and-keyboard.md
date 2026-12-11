# Kit and Keyboard Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Everything works from the keyboard with Guffin's focus look, every control reads one box table, and the hand-written controls stand on Base UI.

**Architecture:** Keyboard first (CSS and one small modality script), then the control table, then one component at a time onto `@base-ui/react`, keeping each component's public props so call sites do not move. Base UI owns state, focus and ARIA; `useGlassThumb` owns movement.

**Tech Stack:** Next 16, React 19, Tailwind 4, `@base-ui/react` 1.9, Vitest 5.

**Spec:** `docs/superpowers/specs/2026-12-10-design-system-rework-design.md`, section 7

## Global Constraints

- Branch `design-kit`, on top of `design-glass`. Commands run in `web/`. `@omerdlw/base-framework`, `mobile/`, `admin/` untouched.
- Native execution in one session; reviews, screenshots and comparisons wait until all phases are done (user, 2026-12-11).
- Sizes: `xs` 24/caption/10/12/4/thumb, `sm` 32/footnote/12/14/6/inset, `md` 40/body/16/16/8/card, `lg` 48/callout/20/20/10/card (height/text/side padding/icon/gap/corner; `pill` is full). `md` is the default.
- Intents: `neutral`, `primary`, `accent`, `danger`, `ghost`, `glass`.
- Focus: `:focus-visible` only; 2px `--color-focus` outline 2px outside; mouse and touch never show it.
- Public props of existing components do not change unless the task says so.
- Every task: `npm test`, `npm run typecheck` green; lint and audit no worse than `main`.

## Review Focus

- A text field clicked with the mouse shows no outline; reached with Tab it does.
- A select inside a dock surface: opens, arrows move, Escape closes only the select, focus returns to its trigger.
- A disabled option, tab or radio is skipped by the arrows.
- Dragging a segmented or switch thumb still works after Base UI owns the state.
- A carousel with off-screen cards: one Tab stop, and focus never lands on an invisible card.

---

### Task 1: Keyboard and focus
Files: `styles/base.css`, `styles/interaction.css`, `provider.tsx`, `app/providers.tsx`, `app/layout.tsx`, `design/index.ts`; test `tests/design.test.ts`.
Produces: `<KeyboardFocus />` (sets `data-keyboard` on `<html>` after Tab or arrows, removes it on pointerdown); `.skip-link` to `#main`.
- [ ] `NoTab` and the blanket `outline: none` go; unlayered `:focus-visible` outline with the spring-in; fields draw it on their shell only under `[data-keyboard]`; rims light fully; picture cards draw it outside the picture; skip link first in the body.

### Task 2: One control table
Files: `tokens/shape.ts`, `primitives/{button,input,select,segmented}.tsx`, `tokens/tones.ts`, call sites of `chosen`.
Produces: `CONTROL_BOX: Record<"xs"|"sm"|"md"|"lg", { height; text; px; icon; gap; radius }>`; `TONES.accent`.
- [ ] Button, Input, Select and Segmented take `size` and `shape` from the table; `chosen` becomes `accent`; `armed` goes.

### Task 3: Switch and the glass thumb hook
Produces: `useGlassThumb` in `primitives/glass-thumb.ts`.
- [ ] Install `@base-ui/react`; move the pointer/spring loop shared by Switch and Segmented into the hook; Switch is `Switch.Root` + `Switch.Thumb`.

### Task 4: Segmented
- [ ] `Tabs` by default (switches a view); `kind="value"` renders `RadioGroup`. All four sizes. Same drag.

### Task 5: Select
- [ ] `Select.Root/Trigger/Portal/Positioner/Popup/Item`; keeps growing from its trigger, rows sharpening and drag-to-pick; type-to-find comes from Base UI. Check inside a dock surface first.

### Task 6: Toggle and Field
- [ ] New `Toggle` and `Field`; first call sites: liked/watched/listed filters and list cards; sign-in, profile and security settings.

### Task 7: Rating, OtpField, Combobox
- [ ] `design/primitives/rating.tsx` on `RadioGroup` (arrows move half a star); `OtpField` replaces the invisible input in `verification.surface.tsx`; `Combobox` replaces the hand-written one in `search/action.tsx`.

### Task 8: Carousel
- [ ] One Tab stop; Left/Right move between cards and scroll them into view; off-screen cards are not tabbable.

### Task 9: Tooltip and preview card
- [ ] `Tooltip` and the account card on Base UI `Tooltip` and `PreviewCard`; `data-tip` stays.

### Task 10: Raw buttons and docs
- [ ] The raw `<button>` elements outside `src/design` use a kit component or `Button` without an intent; chapters 1, 7, 8 describe the keyboard rules and the kit; `npm run manifest`; `npm run build`.
