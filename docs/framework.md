# Base framework guide

How Guffin uses `@omerdlw/base-framework`: the layers, the feature layout,
the framework's rules and its subpath imports. The design system is
`docs/design/`.

## 1. Quick Tech Stack & Foundations

- **Engine:** Next.js 16 (App Router), React 19, with the React Compiler on (`reactCompiler` in `next.config.mjs`). Components must pass the `react-hooks` compiler rules; a component the compiler cannot handle is left as written, never rewritten to please it.
- **Core Framework:** `@omerdlw/base-framework` (Microkernel & Declarative UI Modules)
- **Styling:** Tailwind CSS v4 (the app owns every token and utility; the framework ships no CSS)
- **Motion:** Motion (v13) with hardware GPU acceleration (`translate3d`, `scale`). Framework modules ship no animation of their own: the dock, modal, toast, context-menu and background motion lives in this app's theme files (`motion` next to `slots`), with tempo and vocabulary from `defineMotion`. Change module animation there, never in the framework.
- **Icons:** `<Icon icon="solar:..." />` from `@/design/primitives/icon`; the icons are bundled (`npm run icons`, checked by `npm run icons:check`), never fetched

---

## 2. The Application Architecture

`src` holds eight folders. Each one is a layer, and imports only point down:

```
src/app        Routes only: page, layout, loading, error. Parse params, hand off.
src/discover   Pages to browse from: home, search, top-100
src/screen     TMDB pages: detail (the shared anatomy), movie, series, person, company
src/social     What members do: account, diary, reviews, lists, follows
src/design     The design system: tokens, styles, glass, dock, primitives
src/motion     The motion engine: core, choreography, webgl, effects
src/server     Server-only code: db, tmdb, mdblist, auth, action and route factories
src/lib        Neutral helpers safe anywhere: result, http, format, site links, stores
```

```
app → discover → screen → social → design → motion → lib
                                   server ───────────→ lib
```

A page module may import any module below it and `src/server`. `design` and
`motion` never import server code (types excepted); `motion` sees nothing of
`design` but its tokens. ESLint (`eslint.config.mjs`) enforces every arrow.

Pages take a component from its own file (`@/design/primitives/<name>`,
`@/design/dock/<name>`), every token and `cn` from `@/design/tokens`
(`src/design/tokens/index.ts`), animation primitives from `@/motion`. There is
no `@/design` barrel. Any other file inside `@/design` (only the app may take
`@/design/provider`) and `@omerdlw/base-framework/ui` (gone in 4.0) are
blocked.

### Rules every layer keeps

- Server database and adapter files **must** begin with `import "server-only";`.
- Server Actions **must** begin with `"use server";` and return `ActionResult<T>` from `@/lib/result` (`ok()` or `fail()`). Every action is built by `action`, `readAction` or `writeAction` (`@/server/action`) from a zod `input` tuple.
- Server adapters (e.g. `src/server/tmdb`) return the framework's `Result<T, E>` from `@omerdlw/base-framework/result`.
- A module without `"use client"` is never folded into a client module when a server component imports its constants or functions (`primitives/tip.ts`, `awards-data.ts`, `lib/backdrop-store.ts`, `handoff.ts`).

### Module layout

A module is one flat folder (`src/screen/movie`, `src/social/reviews`). The
same role has the same file name everywhere:

| File                   | Role                                                       |
| :--------------------- | :--------------------------------------------------------- |
| `view.tsx`             | The page itself, what its route renders                    |
| `skeleton.tsx`         | The page's loading frame                                   |
| `theme.tsx`            | The page's choreography (`defineStage`)                    |
| `model.ts`             | Types, constants, pure helpers (safe on client and server) |
| `queries.ts`           | Server-only reads                                          |
| `actions.ts`           | Server Actions (`"use server"`)                            |
| `api.ts`               | Browser fetchers for `/api` routes                         |
| `<name>.surface.tsx`   | A dock sheet                                               |
| `<name>.modal.tsx`     | A modal                                                    |
| any other `<name>.tsx` | A named part of the page (`hero.tsx`, `people.tsx`)        |

Every dock sheet's lazy handle sits in one file per area, `src/screen/surfaces.ts`
and `src/social/surfaces.ts`. There is no `components/` folder and no barrel file: an import names the
module that declares the symbol. Inside a module imports are relative;
across modules they use `@/`. A piece used by one file lives in that file.
Each name has one home: the review card, editor, queries and the account's
Reviews tab all live in `src/social/reviews`; the account page only
composes them.

### Factories: one owner per pattern

A pattern that repeats is written once as a factory, and every use goes through it. Never hand-roll the pattern beside its factory.

| Pattern                                     | Factory                                                      | File                               |
| :------------------------------------------ | :----------------------------------------------------------- | :--------------------------------- |
| Server action                               | `action`, `readAction`, `writeAction`                        | `src/server/action.ts`             |
| Paged loader of an account shelf            | `pageLoader` (`OFFSET`, `oneOf`)                             | `src/server/action.ts`             |
| `/api` route handler                        | `route({ caller, limit, query, body, params })`              | `src/server/route.ts`              |
| Page metadata of a TMDB entity              | `entityMetadata`                                             | `src/lib/site.ts`                  |
| Subscribable state (UI and motion engine)   | `createStore` (no React; `useStore` reads it)                | `src/lib/store.ts`, `use-store.ts` |
| Counted "someone holds this" flag           | `createHold`                                                 | `src/lib/use-store.ts`             |
| A click that runs async work                | `useTask` (pending, toast, report)                           | `src/lib/hooks.ts`                 |
| Data read when a component mounts           | `useLoad(key, load, { fallback, name })`                     | `src/lib/hooks.ts`                 |
| A list that pages                           | `usePages`                                                   | `src/lib/hooks.ts`                 |
| Page choreography, surfaces, modals, themes | `defineStage`, `defineSurface`, `defineModal`, `defineTheme` | their own modules                  |

Classes are kept for two things only: long-lived imperative objects outside React (the Top 100 `Tunnel`) and error types caught with `instanceof`. State that something subscribes to is a `createStore`, the motion engine's signals included; everything else is a function or a factory.

`route` checks the origin of every request that is not `GET` or `HEAD` (cron excepted), reads the caller, applies `limit` keyed by `scope:userId` (or the address when signed out), parses `query`, `body` and `params` with zod (a failure is a 400, or a `refine` message) and turns a thrown error into `apiErrorResponse`. `useTask` and `useLoad` treat a `{ success: false }` result as the error it carries; `useTask` runs one job per `key` at a time and returns `null` when it fails.

---

## 3. The 5 Golden Rules of Base Framework

### Rule 1: Declarative Chrome (`usePage`)

**Never** build custom top navigation bars, ad-hoc sticky headers, or scattered floating buttons.  
All route-level visual state (title, dock card, loading state, background, modals) **must** be declared using `usePage()` from `@omerdlw/base-framework/kernel`:

```tsx
"use client";

import { usePage } from "@omerdlw/base-framework/kernel";

export default function MyPage() {
  const page = usePage({
    title: "Dashboard",
    dock: {
      description: "Project metrics and activity",
      icon: "solar:widget-bold",
    },
    loading: false,
  });

  return <main>...</main>;
}
```

### Rule 2: One Result Shape for Server Actions

Never throw from a Server Action or return a raw error. Every action returns `ActionResult<T>` (`{ success: true, ...data }` or `{ success: false, error }`) and is built by one of three builders in `@/server/action`:

| Builder       | Caller                  | Adds                                                         |
| :------------ | :---------------------- | :----------------------------------------------------------- |
| `action`      | anyone, no session read | input check, error reporting                                 |
| `readAction`  | anyone                  | + the viewer (`userId` is `null` when signed out)            |
| `writeAction` | a signed-in user        | + `scope:userId` rate limit (`perMinute: null` turns it off) |

`input` is a tuple of zod schemas, one per argument (`TMDB_ID`, `ID` and the rest). The arguments are parsed before the session is read; a failure is `BAD_REQUEST`, or `invalid` when given, or the message of a `refine` / `superRefine` issue. The work receives the parsed values. A thrown `UserError` reaches the user; `message` maps a known error (a database code) to its text; anything else becomes `fallback`.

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
    { session, userId },
  ): Promise<ActionResult<{ title: string }>> => {
    return ok({ title });
  },
);
```

A paged loader (a server action that fetches the next page of a profile shelf) returns its page, `{ items, next }`, not an `ActionResult`. It is built by `pageLoader(input, work)`, where `input` is a zod object. A field with a fallback (`OFFSET`, `oneOf(SORTS, "newest")`, `.catch()`) quietly takes the fallback when its value is bad; a field without one (`ID`) turns a bad value into an empty page.

### Rule 3: Check `success` in the UI

Consumers branch on `result.success` and surface `result.error` (a toast via `useToast()` from `@omerdlw/base-framework/notification`, or `report()` for background loads); they do not wrap actions in `try` / `catch`:

```tsx
const result = await renameListAction(id, title);
if (!result.success) return toast(result.error);
setTitle(result.title);
```

### Rule 4: Subpath Imports Only

Always import from the exact subpaths exposed by `@omerdlw/base-framework`:

| What you need                          | Where to import it                                       |
| :------------------------------------- | :------------------------------------------------------- |
| `usePage`, `defineModule`              | `@omerdlw/base-framework/kernel`                         |
| `CoreProvider`                         | `@omerdlw/base-framework/provider`                       |
| `ok`, `err`, `isResult`, `type Result` | `@omerdlw/base-framework/result`                         |
| `globalEvents`, `EVENT_TYPES`          | `@omerdlw/base-framework/events`                         |
| `useToast`                             | `@omerdlw/base-framework/notification`                   |
| `useDockActions`, `useDockStatus`      | `@omerdlw/base-framework/dock`                           |
| `useModal`, `useModalContext`          | `@omerdlw/base-framework/modal`                          |
| `useAmbientTheme`                      | `@omerdlw/base-framework/ambient`                        |
| `report`, `createStore`                | `@omerdlw/base-framework/utils`                          |
| `cn`, `defineRecipe`, `splitVariants`  | `@omerdlw/base-framework/recipes`                        |
| `ThemeProvider`, `defineTheme`         | `@omerdlw/base-framework/theme`                          |
| `useClickOutside`, `useGlobalEvent`    | `@omerdlw/base-framework/hooks`                          |
| `Button`, `Icon`, `Spinner`, `Tooltip` | `@/design/primitives/<name>` (tokens: `@/design/tokens`) |

### Rule 5: Modals and Surfaces Must Be Declared or Scoped

Do not create floating unmanaged `fixed z-50` dialog div wrappers.

- For sheets/drawers sliding up from the dock: use `useDockActions().openSurface(...)`.
- For standard dialogs: register them in `usePage({ modal: { ... } })` or trigger with `useModal().openModal(...)`.

---

## 4. Standard Next.js Root Layout Recipe

In `src/app/providers.tsx`:

```tsx
"use client";

import { CoreProvider } from "@omerdlw/base-framework/provider";
import { dockModule } from "@omerdlw/base-framework/dock";
import { modalModule } from "@omerdlw/base-framework/modal";
import { notificationModule } from "@omerdlw/base-framework/notification";
import { ambientModule } from "@omerdlw/base-framework/ambient";
import { backgroundModule } from "@omerdlw/base-framework/background";
import { controlsModule } from "@omerdlw/base-framework/controls";
import { loadingModule } from "@omerdlw/base-framework/loading";
import { navigationModule } from "@omerdlw/base-framework/navigation";

const modules = [
  dockModule,
  modalModule,
  notificationModule,
  ambientModule,
  backgroundModule,
  controlsModule,
  loadingModule,
  navigationModule,
];

export function Providers({ children }: { children: React.ReactNode }) {
  return <CoreProvider modules={modules}>{children}</CoreProvider>;
}
```

In `src/app/globals.css`:

```css
@import "tailwindcss";
@source "../node_modules/@omerdlw/base-framework";
```
