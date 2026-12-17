# 7. Interaction

How every control answers a pointer: hover, press and touch, the states it can
be in, how links are drawn, and how an open layer holds the page.

**Source of truth:** `src/design/tokens/tones.ts` (the states),
`src/design/liquid-glass.theme.ts` (`TOUCH`) (touch),
`src/design/tokens/interaction.ts` and the generated `styles/soft.css`
(softness), `src/design/styles/base.css` (the focus look, the 44px touch target).

## 7.1 Response

Controls answer hover and press with a change of state (colour, fill, ring),
softened by the one global transition (section 6.11): the `touch` spring,
`--soft-time`, in and out alike.
Transforms never transition there: they belong to the page's stage.

**Every control answers with touch.** Every `.liquid-touch` element is driven by
`src/design/liquid-glass.theme.ts` (`TOUCH`):

| Touch | Answer                                                                                                                                                                                                                                       |
| ----- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Hover | A mouse grows it 1px a side, without a wobble; the cursor's glass wraps it                                                                                                                                                                   |
| Press | It grows 2px a side and gives towards the point pressed (a field never gives); a soft glow lights under the finger and a faint wash fills it (`data-touch-glow`, `--glass-glow` / `-wash`), on a control with no background image of its own |
| Key   | Space and Enter press it from the centre                                                                                                                                                                                                     |

Hovering, no light of its own follows the pointer: the cursor marks the
pointer, wrapped round the control's shape (section 6.9). Only a press lights
the glass under the finger, and the glow goes when it lets go. Reduced motion drops
the movement; a disabled control does not answer. The modules answer the same
way as the page: the dock's actions, commands, surface controls, media buttons
and floating back/close, and the modal's close and switcher, all carry
`liquid-touch`. The framework's own press (`dockMotion.variants.press`) writes
no transform, so the glass spring is the only thing that moves them. A new control that should feel like glass
carries `liquid-touch` (and `glass-control` for the material, section 9.4); it
never runs its own pointer loop.

Who carries it: each `Button`, a select's trigger, a field, the segmented
control's track, the carousel arrows (no stage scales them; they fade in on
hover and press like a button), a surface `row` and action `groupRow`, the
picker's list cards and toggle tiles, filter chips, and the small icon buttons
and links of the page (diary month, diary flags and delete, a friend's review
link). Left out: a control whose own motion writes `transform` (a toast, a
context-menu item, which presses at 0.98), the switch (its knob is the glass:
section below), and an image card (`cine-card`; a `data-slot="dim"` scrim in its
overlay rests over the picture and clears on hover, so the card dims without
fading its glass lens). A field
(`liquid-field`: a text shell, a select's trigger) swells and lights but never
gives towards a drag, and typing keys inside it never press the glass.

**Thumbs turn to glass.** The segmented control's indicator and the switch's
knob (`liquid-glass.theme.ts`) are solid at rest. Pressed, dragged or crossing to a
new choice, they swell into clear liquid glass that bends what lies under them
at the rim (the labels, the track and its fill) and settle solid again. The
glass box is laid out once at the size the thumb rests at, so its lens is not
rebuilt per frame; the swell is a `scale` about its corner (section 9.6). The
bend is kept gentle so letters at the rim stay letters.

**Dock actions move like the dock.** The buttons under a dock card (`action`
slot, `dock-action`) press like every other button, and what they show moves the
way the dock moves words (`dock/action.tsx`):

| Change         | Answer                                                                             |
| -------------- | ---------------------------------------------------------------------------------- |
| Label's words  | `ActionLabel`: the old label lifts 5px and fades, the new one rises 5px behind it  |
| Label's number | Only the digits that changed roll, the same way ("117" → "97": the units stay put) |
| Icon           | `ActionIcon`: the old glyph swells and fades, the new one settles in from 0.84     |
| Arrival        | It rises 13px from below and settles; side by side, left to right, 55ms apart      |

On a fresh page the arrival waits for the dock itself to land (`ActionArrival`).
A dock action's icon and label use `ActionIcon` and `ActionLabel` (the label
takes a string), never a bare `Icon` and span.

**A surface's contents move the same way.** Inside a dock surface
(`SurfaceStage`) blocks are `item`, list rows `row` (with `index`), empty and
error states `note`; a view that a tab, filter or state replaces sits in a
`SurfaceSwap` (`items`, or `rows` for a list). They rise from below as the glass
opens and lift away before what replaces them. Buttons, fields and row links
press as above: the glass clips its contents. A surface button
whose label or icon changes (Follow → Requested, the spoiler switch, a list's
lock) uses `ActionLabel` / `ActionIcon` too.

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

Each row is one tone in `src/design/tokens/tones.ts` (`TONES.neutral`,
`accent`, `primary`, `danger`, `glass`, `ghost`): a complete
answer to rest and hover, written against roles only. `STATE.disabled` and
`STATE.busy` are added by the recipe base.

| Tone      | Rest                                                                                                       | Hover                                            |
| --------- | ---------------------------------------------------------------------------------------------------------- | ------------------------------------------------ |
| `neutral` | `fill`, `border` ring, `content-secondary`; a `Button` drops the ring for the shared rim (`glass-control`) | `fill-hover`, `border-strong`, `content`         |
| `accent`  | `accent-fill`, `accent-border`, `accent-content`                                                           | `accent-fill-hover`                              |
| `primary` | `action`, `content-inverse`, `ui-sheen` (10%)                                                              | `action-hover`                                   |
| `danger`  | `danger/15`, ring `danger/25`, `text-danger`                                                               | `20 / 30`                                        |
| `glass`   | the liquid lens, `content`                                                                                 | `--glass-tint-hover`                             |
| `ghost`   | clear, no ring, `content-secondary`                                                                        | `fill-hover`, `content`; `fill-pressed` on press |

**Keyboard.** Everything that works with a pointer works from the keyboard.

- **Focus look:** `:focus-visible` only, so a mouse or a finger never shows it.
  A 2px `focus` outline 2px outside the control, springing in from 6px further
  out, while the control's glass rim lights to full (`styles/base.css`). Never
  switch it off with a utility; the rule is unlayered so you cannot.
- A field draws it on its shell, and only after the keyboard was used
  (`html[data-keyboard]`, set by `<Keyboard />`): a text input matches
  `:focus-visible` under a mouse too. A bare field follows the same rule on
  itself, and arrows typed in a field do not count as using the keyboard.
- Rows of a select draw it inside the row, where the list cannot clip it.
- A finger gets 44px wherever a control is drawn smaller: `.hit` (every
  `Button`, ghosts included, and the switch) grows an invisible target on a
  coarse pointer.
- The first Tab stop is "Skip to content"; order follows the page and the dock
  comes last.
- A carousel is one Tab stop: Left, Right, Home and End move between its cards.
- Radios and tabs are one Tab stop each; the arrows move inside them.
- A `data-tip` shows on keyboard focus as on hover; `Esc` closes it.
- Escape, focus trap and focus return in surfaces and modals are the
  framework's. Anything portaled out of a dock surface must be a
  `role="dialog" aria-modal="true"`, or the dock pulls focus back.

**Inside one hover target** (`group`: a row, card or tile) the title rises to
`content` and its secondary parts (an icon, a meta line) take one step,
`content-tertiary` to `content-secondary`. The stylesheet does the lift inside
a hovered `.group` (section 3.1), so nothing writes `group-hover:text-content-secondary`
by hand. Nothing else steps by one.

Fields are `<Input>` / `<Textarea>`, never a copy of their classes: a glyph goes
in `icon` (or `start`), buttons in `end`, and `className` only places the field.

## 7.3 Links and text decoration

Two forms, both with `underline-offset-2`. The text of a link never dims on
hover.

| Form                | Where                          | Classes                                                                  |
| ------------------- | ------------------------------ | ------------------------------------------------------------------------ |
| Always underlined   | A link inside running text     | Decoration (or border) `content-quaternary`, `content-tertiary` on hover |
| Underlined on point | A name or title that is a link | `underline decoration-transparent hover:decoration-current`              |

`hover:underline` is not used.

## 7.4 An open layer holds the page

**While a select is open, the page behind it does not scroll.** The wheel or a
touch drag over the list moves the list, and at the end of the list it stops
there; it never carries on to the page. Every floating layer that owns a
scroller of its own does the same, through one hook:

```tsx
import { useScrollLock } from "@omerdlw/base-framework/hooks";
useScrollLock(isOpen);
```

`<Select>` already calls it, so a select needs nothing from the page. The hold
is counted (two layers may hold it; the page is released when the last lets go),
is published as `data-scroll-lock` on `<html>`, and changes no `overflow`, so
the scrollbar stays and nothing shifts. The layer's own scroller carries
`overflow-y-auto overscroll-contain`. A new kind of floating list is not drawn
by hand: use `<Select>`, or call the hook.

## 7.5 Helper classes

| Class                   | Effect                                                                       |
| ----------------------- | ---------------------------------------------------------------------------- |
| `ui-sheen`              | Clipping and isolation for `PRIMARY`                                         |
| `ui-fade`               | A marker the dock's CSS gives an opacity transition                          |
| `ui-motion`, `ui-scene` | Motion scopes (layers carry `ui-motion`; a page's `main` carries `ui-scene`) |
| `center`                | `flex items-center justify-center`                                           |

## 7.6 Messages

Every toast, `fail()` and `UserError` speaks in one voice. `tests/lint.test.ts`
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
