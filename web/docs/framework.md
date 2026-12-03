# Base framework guide

How Guffin uses `@omerdlw/base-framework`: the layers, the feature layout,
the framework's rules and its subpath imports. The short guide for agents is
`AGENTS.md` at the root; the design system is `docs/design/`.

## 1. Quick Tech Stack & Foundations

- **Engine:** Next.js 16 (App Router), React 19, with the React Compiler on (`reactCompiler` in `next.config.mjs`). Components must pass the `react-hooks` compiler rules; a component the compiler cannot handle is left as written, never rewritten to please it.
- **Core Framework:** `@omerdlw/base-framework` (Microkernel & Declarative UI Modules)
- **Styling:** Tailwind CSS v4 (the app owns every token and utility; the framework ships no CSS)
- **Motion:** Motion (v13) with hardware GPU acceleration (`translate3d`, `scale`). Framework modules ship no animation of their own: the dock, modal, toast, context-menu and background motion lives in this app's theme files (`motion` next to `slots`), with tempo and vocabulary from `defineMotion`. Change module animation there, never in the framework.
- **Icons:** `<Icon icon="solar:..." />` from `@/ui`; the icons are bundled (`npm run icons`, checked by `npm run icons:check`), never fetched

---

## 2. The Application Architecture

Code in this project strictly follows a four-layer dependency hierarchy:

```
src/app (Routing, Next.js page composition & layout orchestration)
   ↓ imports
src/features (Domain capabilities: auth, account, social, checkout)
   ↓ imports
src/infrastructure (Adapters: database, HTTP client, proxy, rate limiting)
   ↓ imports
src/shared + @omerdlw/base-framework (App-wide neutral helpers + framework primitives)
```

`src/shared` contains small, domain-neutral application helpers such as URL
builders, formatting and ambient palette configuration. It may be imported by
app, features and infrastructure, but must not import from those layers.
`src/design` and `src/motion` are presentation foundations that app and features
may use; they must not depend on routes or domain features. App and features
reach the design layer through one door: components, surfaces, the dock pieces
and `cn` from `@/ui` (`src/ui/index.ts`), tokens from `@/ui/tokens`
(`src/ui/tokens.ts`). They never import `@/design/*` or
`@omerdlw/base-framework/ui` (gone in 4.0); ESLint blocks both.

### Strict Architectural Boundaries:

- `src/features/*` must **never** import from `src/app/*`.
- `src/infrastructure/*` must **never** import from `src/features/*` or `src/app/*`.
- `src/shared/*` must **never** import from `src/features/*`, `src/infrastructure/*`, or `src/app/*`.
- Server database and adapter files **must** begin with `import "server-only";`.
- Server Actions **must** begin with `"use server";` and return `ActionResult<T>` from `@/shared/result` (`ok()` or `fail()`). Every action is built by `action`, `readAction` or `writeAction` (`@/features/auth/server`) from a zod `input` tuple.
- Infrastructure adapters (e.g. `src/infrastructure/tmdb`) return the framework's `Result<T, E>` from `@omerdlw/base-framework/result`.

### Feature layout

Every feature folder uses the same file names, so the same role lives in the same place everywhere:

| File / folder | Role                                                       |
| :------------ | :--------------------------------------------------------- |
| `model.ts`    | Types, constants, pure helpers (safe on client and server) |
| `queries.ts`  | Server-only reads                                          |
| `actions.ts`  | Server Actions (`"use server"`)                            |
| `api.ts`      | Browser fetchers for `/api` routes                         |
| `components/` | React components                                           |
| `surfaces/`   | Dock sheets, lazy-loaded through the folder's `index.ts`   |
| `motion.tsx`  | The page's choreography (`defineStage`)                    |

Routes import the module that declares what they need; features have no barrel file. A piece used by one file lives in that file.

### Factories: one owner per pattern

A pattern that repeats is written once as a factory, and every use goes through it. Never hand-roll the pattern beside its factory.

| Pattern                                     | Factory                                                      | File                                  |
| :------------------------------------------ | :----------------------------------------------------------- | :------------------------------------ |
| Server action                               | `action`, `readAction`, `writeAction`                        | `src/features/auth/server.ts`         |
| Paged loader of a profile shelf             | `pageLoader` (`OFFSET`, `oneOf`)                             | `src/features/auth/server.ts`         |
| `/api` route handler                        | `route({ caller, limit, query, body, params })`              | `src/features/auth/route.ts`          |
| Page metadata of a TMDB entity              | `entityMetadata`                                             | `src/shared/site.ts`                  |
| Subscribable state (UI and motion engine)   | `createStore` (no React; `useStore` reads it)                | `src/shared/store.ts`, `use-store.ts` |
| Counted "someone holds this" flag           | `createHold`                                                 | `src/shared/use-store.ts`             |
| A click that runs async work                | `useTask` (pending, toast, report)                           | `src/shared/task.ts`                  |
| Data read when a component mounts           | `useLoad(key, load, { fallback, name })`                     | `src/shared/load.ts`                  |
| A list that pages                           | `usePages`                                                   | `src/shared/pages.ts`                 |
| Page choreography, surfaces, modals, themes | `defineStage`, `defineSurface`, `defineModal`, `defineTheme` | their own modules                     |

Classes are kept for two things only: long-lived imperative objects outside React (the motion engine's `Value`, `ScrollDriver`, the Top 100 `Tunnel`) and error types caught with `instanceof`. State that something subscribes to is a `createStore`, the motion engine's signals included; everything else is a function or a factory.

`route` checks the origin of every request that is not `GET` or `HEAD` (cron excepted), reads the caller, applies `limit` keyed by `scope:userId` (or the address when signed out), parses `query`, `body` and `params` with zod (a failure is a 400, or a `refine` message) and turns a thrown error into `apiErrorResponse`. `useTask` and `useLoad` treat a `{ success: false }` result as the error it carries; `useTask` runs one job per `key` at a time and returns `null` when it fails.

`src/motion` is split into `core/`, `choreography/` (`pace.ts` holds the one golden-ratio vocabulary: `beat`, curves, `load`/`reveal`), `webgl/` and `effects/`. `src/design` is split into `foundations/`, `theme/`, `glass/`, `dock/`, `surface/`, `components/` and `styles/`.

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

Never throw from a Server Action or return a raw error. Every action returns `ActionResult<T>` (`{ success: true, ...data }` or `{ success: false, error }`) and is built by one of three builders in `@/features/auth/server`:

| Builder       | Caller                  | Adds                                                         |
| :------------ | :---------------------- | :----------------------------------------------------------- |
| `action`      | anyone, no session read | input check, error reporting                                 |
| `readAction`  | anyone                  | + the viewer (`userId` is `null` when signed out)            |
| `writeAction` | a signed-in user        | + `scope:userId` rate limit (`perMinute: null` turns it off) |

`input` is a tuple of zod schemas, one per argument (`TMDB_ID`, `ID` and the rest). The arguments are parsed before the session is read; a failure is `BAD_REQUEST`, or `invalid` when given, or the message of a `refine` / `superRefine` issue. The work receives the parsed values. A thrown `UserError` reaches the user; `message` maps a known error (a database code) to its text; anything else becomes `fallback`.

```tsx
"use server";

import { z } from "zod";
import { ID, writeAction } from "@/features/auth/server";
import { ok, type ActionResult } from "@/shared/result";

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

| What you need                          | Where to import it                     |
| :------------------------------------- | :------------------------------------- |
| `usePage`, `defineModule`              | `@omerdlw/base-framework/kernel`       |
| `CoreProvider`                         | `@omerdlw/base-framework/provider`     |
| `ok`, `err`, `isResult`, `type Result` | `@omerdlw/base-framework/result`       |
| `globalEvents`, `EVENT_TYPES`          | `@omerdlw/base-framework/events`       |
| `useToast`                             | `@omerdlw/base-framework/notification` |
| `useDockActions`, `useDockStatus`      | `@omerdlw/base-framework/dock`         |
| `useModal`, `useModalContext`          | `@omerdlw/base-framework/modal`        |
| `useAmbientTheme`                      | `@omerdlw/base-framework/ambient`      |
| `report`, `createStore`                | `@omerdlw/base-framework/utils`        |
| `cn`, `defineRecipe`, `splitVariants`  | `@omerdlw/base-framework/recipes`      |
| `ThemeProvider`, `defineTheme`         | `@omerdlw/base-framework/theme`        |
| `useClickOutside`, `useGlobalEvent`    | `@omerdlw/base-framework/hooks`        |
| `Button`, `Icon`, `Spinner`, `Tooltip` | `@/ui` (tokens: `@/ui/tokens`)         |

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
