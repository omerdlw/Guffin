# Guffin

A film diary for people who take films seriously: log what you watch, rate
and review it, keep a diary and a watchlist, build ranked lists and follow
friends to see what they are watching.

Built with **Next.js 16** (App Router, React Server Components), **React 19**,
**TypeScript**, **Tailwind CSS 4**, **Postgres** with Row Level Security,
**Better Auth**, and a hand-built motion and liquid-glass layer on top of
[`@omerdlw/base-framework`](https://www.npmjs.com/package/@omerdlw/base-framework).

## Highlights

- **The database enforces the rules.** Row Level Security decides who may
  read a row; triggers keep counters, activity and notifications in step. The
  app talks to Postgres as the signed-in viewer, so a bug in a query cannot
  leak a private profile ([data access](docs/architecture/data-access.md)).
- **Server first.** Pages are Server Components that stream; mutations are
  Server Actions with one result shape and one error path
  ([rendering](docs/architecture/rendering.md)).
- **Passwordless auth.** Email codes, passkeys and OAuth (Google, GitHub)
  through Better Auth ([auth](docs/architecture/auth.md)).
- **A real catalogue.** TMDB data validated with zod, retried, cached, and
  ranked with a Bayesian quality score and rank fusion
  ([algorithms](docs/architecture/algorithms.md)).
- **Motion as a system.** Every page declares its choreography in one
  `theme.tsx`; a shared vocabulary of golden-ratio durations and easing
  curves keeps the whole app on one tempo. WebGL backdrops and liquid-glass
  controls are part of the same system ([design system](docs/design/README.md)).

## Project structure

```
src/
├── app/          Routes only: page, layout, loading, error
├── discover/     home · search · top-100
├── screen/       detail · movie · series · person · company
├── social/       account · diary · reviews · lists · follows
├── design/       The design system, one door: @/design
│   ├── tokens/   colour, type, shape, layout, deal, pages, motion timing (no React)
│   ├── styles/   index.css → tokens, themes, base, type, liquid, dock, tip …
│   ├── dock/     the dock, its surfaces and their motion
│   ├── *.tsx     one global component per file: button, input, select, switch,
│   │             segmented-control, tooltip, backdrop, image, avatar, carousel …
│   ├── liquid-glass.theme.ts  the liquid glass system
├── motion/       The motion engine: core, choreography, webgl, effects
├── server/       Server-only: db (Drizzle + RLS sessions), tmdb, auth, action and route factories
└── lib/          Neutral helpers: result, http, format, site links, stores
scripts/db/       Drizzle config and hand-written SQL migrations
docs/             Architecture and design-system documentation
```

A module is one flat folder whose files say what they are: `view.tsx`,
`skeleton.tsx`, `theme.tsx` (the page's choreography), `model.ts`,
`queries.ts`, `actions.ts`, `<name>.surface.tsx` for a dock sheet.

The layers only point down,
`app → discover → screen → social → design → motion → lib`, with `server`
under every page. ESLint enforces each arrow, so the design system cannot
reach a page and the motion engine cannot reach the design system.

**Conventions**

- File and folder names are kebab-case. A file's name says what it is in the
  feature it lives in (`queries.ts`, `components/review-card.tsx`), so the
  same role has the same name everywhere. Routes import a feature's modules
  directly; there are no barrel files, and a piece used by one file lives in
  that file.
- Server Actions return `ActionResult` (`{ success: true, ...data }` or
  `{ success: false, error }`) and is built by `action`, `readAction` or
  `writeAction`, which check its arguments against zod schemas first. A
  repeated pattern has one factory (`route`, `useTask`, `useLoad`,
  `usePages`, `createStore`…): see the table in `docs/framework.md`.
- Raw values never appear in components: colour, radius, duration and
  z-index come from tokens in `src/design`.

## Getting started

Requirements: Node 24+, a Postgres 16 database (Neon works), a
[TMDB](https://developer.themoviedb.org/) read access token.

```bash
npm install
cp .env.example .env      # fill in the values
npm run db:migrate        # apply scripts/db/migrations
npm run dev
```

While `npm run dev` runs, every page load, move between pages, long frame and
scroll is written to `web/frames.log` (the run before is kept as
`frames.prev.log`). See `src/lib/frame-watch.ts`.

## Scripts

| Script                            | What it does                       |
| --------------------------------- | ---------------------------------- |
| `npm run dev`                     | Start the dev server               |
| `npm run build` / `npm start`     | Production build and server        |
| `npm run typecheck`               | TypeScript, no emit                |
| `npm run lint`                    | ESLint, including layer boundaries |
| `npm run format` / `format:check` | Prettier                           |
| `npm run db:migrate`              | Apply SQL migrations               |
| `npm run db:new <name>`           | Create an empty migration          |

## Documentation

- [Architecture](docs/architecture/README.md): how a request moves through
  rendering, the catalogue, data access, auth, the library, reviews and the
  social graph.
- [Design system](docs/design/README.md): colour, type, shape, motion,
  interaction, components and liquid glass.
