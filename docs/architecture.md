# Architecture

How Guffin's code is laid out and how it uses `@omerdlw/base-framework`. The
design system (tokens, glass, motion, components) is in `docs/design/`.

## 1. Stack

- **Next.js 16** (App Router) and **React 19**, with the React Compiler on
  (`reactCompiler` in `next.config.mjs`).
  Components pass the `react-hooks` compiler rules.
- **Runtime:** local only for now, run as if it were production. `npm run dev`
  and `npm start` go through `scripts/run.mjs`, which starts Next and a small
  scheduler that posts to the `/api/cron` routes on the schedules in
  `scripts/cron-jobs.mjs`, signed with `CRON_SECRET`. Database access goes
  through one shared `pg` pool (`src/server/db/client.ts`). Mail always goes
  through Resend (`RESEND_API_KEY`, `EMAIL_FROM`). Uploaded avatars and
  backgrounds are written to the local `.media/` folder and served through
  `/media`.
- **Data:** Postgres with row-level security through Drizzle, Better Auth,
  TMDB and MDBList, Sentry for errors.
- **Framework:** `@omerdlw/base-framework` 4 supplies the page kernel, dock,
  modals, toasts, context menu, ambient colour and navigation. It ships no CSS
  and no animation: Guffin styles and animates every module in
  `src/design/framework.theme.ts`.
- **Styling:** Tailwind CSS 4. The app owns every token (`docs/design/`).
  `src/app/globals.css` imports Tailwind and `src/design/styles/index.css`.
- **Motion:** Motion 13, wrapped by `src/motion`. Pages never import the
  library directly.
- **Icons:** `<Icon icon="solar:…" />` from `@/design/primitives/icon`, bundled
  into `public/icons.json` by `npm run icons`, never fetched.

## 2. Layers

`src` has eight folders. Each is a layer, and imports only point down:

```text
src/app        Routes: page, layout, loading, error. Parse params, hand off.
src/discover   Pages to browse from: home, search, top-100
src/screen     TMDB pages: detail (shared anatomy), movie, series, person, company
src/social     What members do: account, library, diary, reviews, lists,
               follows, notifications, safety, letterboxd
src/design     The design system: tokens, styles, glass, dock, primitives
src/motion     The motion engine: core, choreography, cursor, effects, webgl
src/server     Server-only code: db, tmdb, mdblist, auth, email, media, alerts,
               sitemap, action and route factories
src/lib        Neutral helpers: result, http, format, array, site, device, stores,
               hooks
```

```text
app → discover → screen → social → design → motion → lib
                                   server ───────────→ lib
```

A page layer may import any layer below it and `src/server`. `design` and
`motion` import server code only as types, and `motion` sees nothing of
`design` but `@/design/tokens`. `server` and `lib` import no page, design or
motion code. `eslint.config.mjs` enforces every arrow.

Pages take:

- a component from its own file: `@/design/primitives/<name>`,
  `@/design/dock/<name>`
- tokens and `cn` from `@/design/tokens`
- motion from `@/motion` or a file inside it (`@/motion/choreography/stage`,
  `@/motion/cursor/props`)

There is no `@/design` barrel. Every other file inside `@/design` is blocked
for pages; only `src/app` may import `@/design/provider`. The Motion library
and `@omerdlw/base-framework/ui` are blocked everywhere outside `src/motion`.

## 3. Module layout

A module is one flat folder (`src/screen/movie`, `src/social/reviews`). The
same role has the same file name everywhere:

| File                   | Role                                                |
| :--------------------- | :-------------------------------------------------- |
| `view.tsx`             | The page itself, what its route renders             |
| `skeleton.tsx`         | The page's loading frame                            |
| `theme.tsx`            | The page's choreography (`defineStage`)             |
| `chrome.tsx`           | The page's dock card and ambient colour (`usePage`) |
| `model.ts`             | Types, constants, pure helpers (client and server)  |
| `queries.ts`           | Server-only reads                                   |
| `actions.ts`           | Server Actions                                      |
| `api.ts`               | Browser fetchers for `/api` routes                  |
| `<name>.surface.tsx`   | A dock surface                                      |
| `<name>.modal.tsx`     | A modal                                             |
| any other `<name>.tsx` | A named part of the page (`hero.tsx`, `people.tsx`) |

- No `components/` folder and no barrel files: an import names the file that
  declares the symbol. Inside a module imports are relative; across modules
  they use `@/`.
- A piece used by one file lives in that file. Each name has one home: the
  review card, editor and queries all live in `src/social/reviews`, and the
  account page only composes them. The same goes for shelves
  (`src/social/library`) and notifications (`src/social/notifications`).
- Small helpers that more than one module needs live in `src/lib`: names and
  years in `src/lib/format.ts`, de-duplication in `src/lib/array.ts`. Look
  there before writing one again.
- Each area's lazy surface handles sit in one file: `src/screen/surfaces.ts`
  and `src/social/surfaces.ts`.
- A file without `"use client"` that a server component imports for constants
  or functions stays that way; don't fold it into a client file
  (`src/design/primitives/tip.ts`, `src/screen/detail/awards-data.ts`,
  `src/lib/backdrop-store.ts`, `src/app/_route/handoff.ts`).

## 4. Factories

A pattern that repeats is written once, and every use goes through it:

| Pattern                            | Factory                                         | File                                   |
| :--------------------------------- | :---------------------------------------------- | :------------------------------------- |
| Server Action                      | `action`, `readAction`, `writeAction`           | `src/server/action.ts`                 |
| Paged loader of an account shelf   | `pageLoader` (`OFFSET`, `oneOf`)                | `src/server/action.ts`                 |
| `/api` route handler               | `route({ caller, limit, query, body, params })` | `src/server/route.ts`                  |
| Metadata of a TMDB entity page     | `entityMetadata`                                | `src/lib/site.ts`                      |
| Subscribable state (UI and motion) | `createStore`, read with `useStore`             | `src/lib/store.ts`                     |
| Counted "someone holds this" flag  | `createHold`                                    | `@omerdlw/base-framework/hooks`        |
| A click that runs async work       | `useTask` (pending, toast, report)              | `@omerdlw/base-framework/notification` |
| Data read when a component mounts  | `useLoad(key, load, { fallback, name })`        | `@omerdlw/base-framework/hooks`        |
| A list that pages                  | `usePages`                                      | `@omerdlw/base-framework/notification` |
| Dock surface                       | `defineSurface`                                 | `src/design/dock/define.ts`            |
| Surface that loads on first open   | `lazySurface`, `useSurfacePreload`              | `@omerdlw/base-framework/dock`         |
| Page choreography                  | `defineStage`                                   | `@/motion/choreography/stage`          |
| Modal                              | `defineModal`                                   | `@omerdlw/base-framework/modal`        |

Classes are used only for long-lived imperative objects outside React (the
Top 100 `Tunnel`, the cursor's springs) and for error types caught with
`instanceof`. State that something subscribes to is a `createStore`.

`route` checks the origin of every request that isn't `GET` or `HEAD` (cron
excepted), reads the caller, applies `limit` keyed by `scope:userId` (or the
address when signed out), parses `query`, `body` and `params` with zod (a
failure is a 400) and turns a thrown error into a JSON error response.

`useTask` and `useLoad` treat a `{ success: false }` result as the error it
carries. `useTask` runs one job per `key` at a time and returns `null` when it
fails.

## 5. Rules

### 5.1 Server code

- Server-only files (database, TMDB and MDBList adapters, auth, factories,
  queries) begin with `import "server-only";`.
- A view never queries the database itself. Reads live in the module's
  `queries.ts`, and most `/api` routes only parse the request and call them.
- Server Actions begin with `"use server";`, are built by `action`,
  `readAction` or `writeAction`, and return `ActionResult<T>` from
  `@/lib/result` (`ok()` or `fail()`). They never throw to the caller.
- TMDB adapters return the framework's `Result<T, E>` from
  `@omerdlw/base-framework/result`.

### 5.2 Server Actions

| Builder       | Caller                  | Adds                                                         |
| :------------ | :---------------------- | :----------------------------------------------------------- |
| `action`      | anyone, no session read | input check, error reporting                                 |
| `readAction`  | anyone                  | + the viewer (`userId` is `null` when signed out)            |
| `writeAction` | a signed-in user        | + `scope:userId` rate limit (`perMinute: null` turns it off) |

`input` is a tuple of zod schemas, one per argument (`TMDB_ID`, `ID` and the
rest). Arguments are parsed before the session is read. A failure returns
`BAD_REQUEST`, or `invalid` when given, or the message of a `refine` issue. A
thrown `UserError` reaches the user, `message` maps a known error (such as a
database code) to its text, and anything else becomes `fallback`.

```tsx
"use server";

import { z } from "zod";
import { ID, writeAction } from "@/server/action";
import { ok, type ActionResult } from "@/lib/result";

export const renameListAction = writeAction(
  {
    fallback: "Couldn't rename the list",
    input: [ID, z.string().trim().min(1).max(120)],
    name: "Rename list",
  },
  async (
    [listId, title],
    { userId },
  ): Promise<ActionResult<{ title: string }>> => {
    return ok({ title });
  },
);
```

A paged loader returns its page, `{ items, next }`, not an `ActionResult`.
`pageLoader(input, work)` takes a zod object: a field with a fallback
(`OFFSET`, `oneOf(SORTS, "newest")`, `.catch()`) takes the fallback when its
value is bad, and a field without one (`ID`) turns a bad value into an empty
page.

### 5.3 Results in the UI

Callers branch on `result.success` and show `result.error`, as a toast
(`useToast`) or through `report()` for background loads. They don't wrap
actions in `try` / `catch`. Most clicks go through `useTask`, which does this
for you.

```tsx
const result = await renameListAction(id, title);
if (!result.success) return toast(result.error);
setTitle(result.title);
```

### 5.4 Page chrome

A page never builds its own top bar, sticky header or floating button. Its
title, dock card and loading state are declared with `usePage` from
`@omerdlw/base-framework/kernel`, usually in the module's `chrome.tsx`:

```tsx
usePage({
  title: movie.title,
  dock: {
    action,
    description,
    icon: poster ?? MOVIE_FALLBACK_ICON,
    name: `movie-${movie.id}`,
  },
});
```

### 5.5 Surfaces and modals

No hand-made `fixed` dialogs. A sheet that opens from the dock is a surface,
defined with `defineSurface` and opened through its lazy handle:
`watchProvidersSurface.open(openSurface, props)`, where `openSurface` comes
from `useDockActions()`. A dialog is a modal, defined with `defineModal` and
opened with `useModal(Modal)`.

## 6. Providers

`src/app/providers.tsx` composes, from the outside in: `AuthProvider`,
`AccountProvider`, `DesignProvider` (the framework's `ThemeProvider` with the
themes in `src/design/framework.theme.ts`) and `CoreProvider`. `CoreProvider`
gets the dock's fixed entries (home, Top 100, account) and seven framework
modules:

| Module               | Subpath                                |
| :------------------- | :------------------------------------- |
| `ambientModule`      | `@omerdlw/base-framework/ambient`      |
| `navigationModule`   | `@omerdlw/base-framework/navigation`   |
| `dockModule`         | `@omerdlw/base-framework/dock`         |
| `controlsModule`     | `@omerdlw/base-framework/controls`     |
| `contextMenuModule`  | `@omerdlw/base-framework/context-menu` |
| `modalModule`        | `@omerdlw/base-framework/modal`        |
| `notificationModule` | `@omerdlw/base-framework/notification` |

Beside the page it mounts the app-wide pieces: the keyboard handler, auth and
account sync, the search command, the cursor, the glass engine, liquid touch,
the tooltip host and the scroll reset. Ambient analysis and navigation intent
are configured once at the top of the file.

## 7. Framework imports

Import from the exact subpath. These are the ones Guffin uses:

| Subpath           | What Guffin takes from it                                                                                                           |
| :---------------- | :---------------------------------------------------------------------------------------------------------------------------------- |
| `/kernel`         | `usePage`, `Compose`, `AppRegistryEntry`                                                                                            |
| `/provider`       | `CoreProvider`                                                                                                                      |
| `/result`         | `ok`, `err`, `Result`                                                                                                               |
| `/utils`          | `report`, `setReportSink`, `UserError`, `USER_MESSAGES`, `defineMotion`, `gpuTransform`                                             |
| `/events`         | `globalEvents`, `EVENT_TYPES`                                                                                                       |
| `/hooks`          | `useGlobalEvent`, `useScrollLock`, `useLoad`, `createHold`                                                                          |
| `/recipes`        | `createCn`, `compileRecipe`, `splitVariants`                                                                                        |
| `/theme`          | `ThemeProvider`, `defineTheme`                                                                                                      |
| `/dock`           | `useDockActions`, `useDockRegistration`, `useSurfaceAction`, `defineSurface`, `lazySurface`, `useSurfacePreload`, `preloadOnIntent` |
| `/modal`          | `useModal`, `defineModal`, `ModalContainer`                                                                                         |
| `/notification`   | `useToast`, `useTask`, `usePages`                                                                                                   |
| `/context-menu`   | `useContextMenu`, `useContextMenuActions`                                                                                           |
| `/navigation`     | `configureNavigation`, `useArrival`, `useDeparture`, `useNavigationPayload`                                                         |
| `/ambient`        | `useAmbientTheme`, `configureAmbient`, `extractPaletteFromImage`                                                                    |
| `/ambient/server` | `extractAmbientPalette`, `sharpDecoder`                                                                                             |

Pages reach most of these through Guffin's own wrappers: `cn` and recipes
through `@/design/tokens`, surfaces through `src/design/dock/define.ts`,
stores through `src/lib/store.ts`.
