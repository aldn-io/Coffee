# Ma caféothèque

Mobile-first web app for coffee, recipes and brewing gear. UI copy is in French.

- Design handoff: `Ma caféothèque — Design handoff.md`
- Build plan: `PLAN.md`
- Mockup sources: `design/canvas/` (see `design/README.md`)

## Stack

Next.js 16 (App Router) · React 19.3 · TypeScript strict · CSS Modules + tokens (`src/styles/tokens.css`) ·
Vitest · Playwright. Node 24 (`.nvmrc`).

## Local setup

Needs Node 24 and Docker.

```bash
npm install
npm run db:start     # local Supabase in Docker: Postgres, Auth, Mailpit (first run pulls images)
npm run db:env       # writes .env.local from it
npm run db:seed      # demo data
npm run dev          # http://localhost:3000
```

Sign in with any e-mail: the link and code land in Mailpit, http://127.0.0.1:54324.
The demo accounts `antonin@cafeotheque.test` and `camille@cafeotheque.test` have the mockup's
coffees and recipes. Database admin: http://127.0.0.1:54323 (Supabase Studio, when started).

## Commands

```bash
npm run dev          # http://localhost:3000, token specimen at /dev/tokens
npm run check        # lint + typecheck + format check + unit tests
npm run build
npm run e2e          # Playwright: seeds, signs in the demo users, 390 × 844 (E2E_PORT=3000 reuses a dev server)
npm run db:reset     # rebuild the local database from migrations + seed
npm run db:types     # regenerate src/lib/supabase/database.types.ts after a migration
VISUAL_REPORT=1 npm run e2e -- visual   # print each screen's real diff ratio
E2E_WEBKIT=1 npm run e2e                 # add the iPhone/WebKit project (needs: sudo npx playwright install-deps webkit)
node scripts/render-canvas.mjs           # re-render design/screens from design/canvas
```

## Layout

```
src/app/            routes (App Router): /, /partition/[id], …/jouer, …/ecrire, /ajouter, /comptoir, /comptoir/ajouter
src/styles/         tokens.css, type.css, transitions.css
src/components/     shared UI (buttons, nav pill, tickets, curve, drawings, icons, transitions, cup/ = three.js cup)
src/data/           types, repo.ts (Supabase reads), fixtures (seed source, P4 stand-ins)
src/lib/supabase/   server client, generated types · src/lib/auth.ts: session helpers
src/proxy.ts        session refresh + sign-in gate
supabase/           config, migrations, e-mail template
scripts/            seed, env writer, canvas renderer
src/lib/            pure logic: dial, curve, cup, staff, recipe, format, transitions (+ *.test.ts)
e2e/                Playwright: foundations, a11y (axe), visual (vs design/screens), interactions, layout (5 phone sizes)
design/canvas/      mockup sources · design/screens/: their renders (scripts/render-canvas.mjs)
```
