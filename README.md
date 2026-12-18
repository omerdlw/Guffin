# Guffin

A film and series diary: log what you watch, rate and review it, build lists
and follow friends.

Next.js 16 (App Router), React 19, TypeScript, Tailwind CSS 4, Postgres with
Row Level Security, Drizzle, Better Auth and TMDB, deployed to Cloudflare with
vinext.

## Structure

```
src/
├── app/       routes
├── discover/  home, explore, search, top-100
├── screen/    movie, series, person, company and their shared detail parts
├── social/    account, library, diary, stats, reviews, lists, follows,
│              notifications, safety, letterboxd
├── design/    tokens, styles, primitives, dock
├── motion/    choreography, cursor, effects, webgl
├── server/    db, tmdb, auth, email, media, alerts, actions and routes
│              (server only)
└── lib/       shared helpers
worker/        Cloudflare Worker entry and cron schedules
scripts/       dev server, token and icon generators, lint rules, db migrations
tests/         vitest
docs/          architecture and design system
```

Layers only import downward:
`app → discover → screen → social → design → motion → lib`, with `server`
under every page. ESLint enforces this.

See `docs/architecture.md` for how the code is laid out and
`docs/design/README.md` for the design system.

## Getting started

Requirements: Node 24+, Postgres 16 and a TMDB read access token.

```bash
npm install
cp .env.example .env
npm run db:migrate
npm run dev
```

## Scripts

| Script                        | What it does                   |
| ----------------------------- | ------------------------------ |
| `npm run dev`                 | Dev server                     |
| `npm run build` / `npm start` | Production build and server    |
| `npm run typecheck`           | TypeScript                     |
| `npm run lint`                | ESLint                         |
| `npm run audit:design`        | Stylelint and design rules     |
| `npm test`                    | Doc checks and Vitest          |
| `npm run tokens`              | Regenerate token CSS and docs  |
| `npm run icons`               | Regenerate `public/icons.json` |
| `npm run db:migrate`          | Apply SQL migrations           |
| `npm run db:new <name>`       | Create an empty migration      |
| `npm run deploy:prod`         | Build and deploy to Cloudflare |
