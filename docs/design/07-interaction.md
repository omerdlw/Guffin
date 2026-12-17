# 7. Interaction

How controls answer a pointer and a key, their states, links, open layers
and messages.

**Source of truth:** `src/design/tokens/tones.ts` (the states),
`src/design/liquid-glass.theme.ts` (`TOUCH`),
`src/design/tokens/interaction.ts` and the generated `styles/soft.css`
(softness), `src/design/styles/base.css` (the focus look, the 44px touch
target).

## 7.1 Response

Controls answer hover and press with a change of colour, fill or ring,
softened by the one global transition (section 6.11); transforms belong to
the stage.

**Every control answers with touch.** `src/design/liquid-glass.theme.ts`
(`TOUCH`) drives every `.liquid-touch` element:

| Touch | Answer                                                                                                                                                                                                                  |
| ----- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover | A mouse grows it 1px a side, without a wobble; the cursor's glass wraps it                                                                                                                                              |
| Press | It grows 2px a side and gives towards the point pressed; a soft glow lights under the finger and a faint wash fills it (`data-touch-glow`, `--glass-glow` / `--glass-glow-wash`), on a control with no background image |
| Key   | Space and Enter press it from the centre                                                                                                                                                                                |

- No light follows a hovering pointer; the cursor marks it (section 6.9).
  Only a press lights the glass, until it lets go.
- Reduced motion drops the movement; a disabled control does not answer.
- A field (`liquid-field`: a text shell, a select's trigger) swells and lights
  but never gives towards a drag, and typing never presses it.
- A new glass-feeling control carries `liquid-touch` (and `glass-control` for
  the material, section 9.4), never a pointer loop of its own.

**Who carries it:** every `Button`, select trigger and field, the segmented
control's track, the carousel arrows (they fade in on hover and press at 0.96
like a button), a surface `row` and action `groupRow`, the picker's cards and
toggle tiles, filter chips, the page's small icon buttons and links; in the
modules, the dock's actions, commands, surface controls, media buttons and
back/close, and the modal's close and switcher. The framework's own press
(`dockMotion.variants.press`) writes no transform, so the glass spring alone
moves them.

**Left out:** a control whose own motion writes `transform` (a toast, a
context-menu item), the switch (its knob is the glass), and an image card
(`cine-card`: a `data-slot="dim"` scrim clears on hover, so the card dims
without fading its glass lens).

**Thumbs turn to glass.** The segmented control's indicator and the switch's
knob are solid at rest. Pressed, dragged or crossing to a new choice, they
swell into clear glass that gently bends the labels and track at the rim, then
settle solid. The glass is laid out once at rest size and swells by `scale`
(section 9.6), so its lens is never rebuilt per frame. Only Chromium without
reduced transparency does this (`thumbTurnsToGlass`); elsewhere they stay
solid.

**Dock actions** (the buttons under a dock card) press like any button. Their
icon and label are always `ActionIcon` and `ActionLabel` (`dock/action.tsx`;
the label takes a string), never a bare `Icon` and span:

| Change         | Answer                                                                              |
| -------------- | ----------------------------------------------------------------------------------- |
| Label's words  | `ActionLabel`: the old label fades out as the new one fades in, on `snappy`         |
| Label's number | Only the digits that changed swap ("117" → "97": the units stay put)                |
| Icon           | `ActionIcon`: the old glyph swells to 1.12 and fades, the new one settles from 0.84 |

So does a surface button whose label or icon changes (Follow → Requested,
the spoiler switch, a list's lock).

**A surface's contents** (`SurfaceStage`) name their roles: blocks `item`,
list rows `row` (with `index`), tiles `tile`, loading and empty states `note`.
A view that a tab, filter or state replaces sits in a `SurfaceSwap` (`cue`
`items` or `rows`) and is replaced in place; the dock's height spring does
the reveal (section 6.7).

## 7.2 States

| State    | Treatment                                                                            |
| -------- | ------------------------------------------------------------------------------------ |
| Rest     | Text `content-secondary` (never dimmer for a control); surface `fill`, ring `border` |
| Hover    | Text `content`; surface `fill-hover`, ring `border-strong`                           |
| Active   | The active fill                                                                      |
| Chosen   | `TONES.accent`: accent 15% fill, an accent-tinted ring, the chosen rim lights        |
| Disabled | `STATE.disabled`: `opacity-50`, no pointer, no press                                 |
| Busy     | `STATE.busy`: keeps its colour, wait cursor, the loader over the label               |
| Submit   | `<Button intent="primary">`. The accent marks a chosen state, never a submit         |

Each tone in `TONES` is a complete answer to rest and hover in roles only;
the recipe base adds `STATE.disabled` and `STATE.busy`.

| Tone      | Rest                                                                                                       | Hover                                            |
| --------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `neutral` | `fill`, `border` ring, `content-secondary`; a `Button` drops the ring for the shared rim (`glass-control`) | `fill-hover`, `border-strong`, `content`         |
| `accent`  | `accent-fill`, `accent-border`, `accent-content`                                                           | `accent-fill-hover`                              |
| `primary` | `action`, `content-inverse`, `ui-sheen` (10%)                                                              | `action-hover`                                   |
| `danger`  | `danger/15`, ring `danger/25`, `text-danger`                                                               | `20 / 30`                                        |
| `glass`   | the liquid lens, `content`                                                                                 | `--glass-tint-hover`                             |
| `ghost`   | clear, no ring, `content-secondary`                                                                        | `fill-hover`, `content`; `fill-pressed` on press |

**Inside one hover target** (`group`: a row, card or tile) the title rises to
`content` and its secondary parts step from `content-tertiary` to
`content-secondary`. The stylesheet does this for a hovered `.group` (section
3.1); never write `group-hover:text-content-secondary`. Nothing else steps by
one.

Fields are `<Input>` / `<Textarea>`, never a copy of their classes: a glyph
goes in `icon` (or `start`), buttons in `end`, and `className` only places the
field.

**Keyboard.** Everything that works with a pointer works from the keyboard.

- **Focus look:** `:focus-visible` only, never for a mouse or finger. A 2px
  `focus` outline 2px outside, springing in from 6px further out on `touch`,
  while the glass rim lights to full (`styles/base.css`). It is unlayered, so
  no utility can switch it off.
- A field draws it on its shell, and only once the keyboard was used
  (`html[data-keyboard]`, set by `<Keyboard />`), since a text input matches
  `:focus-visible` under a mouse too. Arrows typed in a field do not count.
- A select's rows draw it inside the row, where the list cannot clip it.
- A finger gets 44px wherever a control is drawn smaller: `.hit` (every
  `Button`, ghosts included, and the switch) grows an invisible target on a
  coarse pointer.
- The first Tab stop is "Skip to content"; order follows the page and the dock
  comes last.
- A carousel is one Tab stop: Left, Right, Home and End move between its cards.
  Radios and tabs are one Tab stop each; the arrows move inside them.
- A `data-tip` shows on keyboard focus as on hover; `Esc` closes it.
- Escape, focus trap and focus return in surfaces and modals are the
  framework's. Anything portaled out of a dock surface must be a
  `role="dialog" aria-modal="true"`, or the dock pulls focus back.

## 7.3 Links and text decoration

Two forms, both `underline-offset-2`. A link's text never dims on hover, and
`hover:underline` is not used.

| Form                | Where                          | Classes                                                                                 |
| ------------------- | ------------------------------ | --------------------------------------------------------------------------------------- |
| Always underlined   | A link inside running text     | `INLINE_LINK`: decoration (or border) `content-quaternary`, `content-tertiary` on hover |
| Underlined on point | A name or title that is a link | `underline decoration-transparent hover:decoration-current`                             |

## 7.4 An open layer holds the page

**While a select is open, the page behind it does not scroll.** A wheel or
drag over the list moves the list and stops at its end. Every floating layer
with its own scroller does the same, through one hook:

```tsx
import { useScrollLock } from "@omerdlw/base-framework/hooks";
useScrollLock(isOpen);
```

`<Select>` already calls it. The hold is counted (released when the last
layer lets go), published as `data-scroll-lock` on `<html>`, and changes no
`overflow`, so nothing shifts. The layer's scroller carries
`overflow-y-auto overscroll-contain`. A new floating list uses `<Select>` or
the hook.

## 7.5 Helper classes

| Class                   | Effect                                                                       |
| ----------------------- | ---------------------------------------------------------------------------- |
| `ui-sheen`              | Clipping and isolation for `PRIMARY`                                         |
| `ui-fade`               | A marker the dock's CSS gives an opacity transition                          |
| `ui-motion`, `ui-scene` | Motion scopes (layers carry `ui-motion`; a page's `main` carries `ui-scene`) |
| `center`                | `flex items-center justify-center`                                           |

## 7.6 Messages

Every toast, `fail()` and `UserError` speaks in one voice; `tests/lint.test.ts`
holds the old phrasings out.

| Kind                         | Shape                                        | Example                                              |
| ---------------------------- | -------------------------------------------- | ---------------------------------------------------- |
| A failure worth retrying     | `Couldn't <verb> <object>. Please try again` | Couldn't save your log. Please try again             |
| A rule the reader hit        | A plain statement, no retry                  | You can't like your own review                       |
| A field to fix               | What to do, or the rule with its number      | Usernames need at least 3 characters                 |
| Done                         | `<Thing> <past participle>`                  | Profile updated                                      |
| A request the UI never sends | `BAD_REQUEST` (`src/lib/result.ts`)          | Something went wrong. Refresh the page and try again |

- Contractions always (couldn't, can't, isn't); sentence case; no full stop at
  the end; no em dash; "movie", not "film" or "title".
- The "Please try again" tail matches the framework's own `USER_MESSAGES`
  (offline, timeout, server), so a toast reads the same whoever wrote it.
- A database refusal is translated once, in `src/server/db/client.ts`
  (trigger message, constraint name, error code). Validate in the action first
  with the reason the reader can act on; the translation is the net.
- The client never wraps a server's `error` in `new Error()`: `toUserMessage`
  drops a plain `Error`'s text. Toast `result.error`, or throw `UserError`.
- A refusal the client can know (the viewer's own review) is said at once,
  without the round trip.
