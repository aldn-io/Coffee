# Ma caféothèque

Mobile-first web app for coffee, recipes and brewing gear. UI copy is in French.

- Design handoff: `Ma caféothèque — Design handoff.md`
- Build plan: `PLAN.md`
- Mockup sources: `design/canvas/` (see `design/README.md`)

## Stack

Next.js 16 (App Router) · React 19.3 · TypeScript strict · CSS Modules + tokens (`src/styles/tokens.css`) ·
Vitest · Playwright. Node 24 (`.nvmrc`).

## Commands

```bash
npm install
npm run dev          # http://localhost:3000, token specimen at /dev/tokens
npm run check        # lint + typecheck + format check + unit tests
npm run build
npm run e2e          # Playwright at 390 × 844 (E2E_PORT=3000 reuses a running dev server)
VISUAL_REPORT=1 npm run e2e -- visual   # print each screen's real diff ratio
E2E_WEBKIT=1 npm run e2e                 # add the iPhone/WebKit project (needs: sudo npx playwright install-deps webkit)
node scripts/render-canvas.mjs           # re-render design/screens from design/canvas
```

## Layout

```
src/app/            routes (App Router): /, /partition/[id], …/jouer, …/ecrire, /ajouter, /comptoir, /comptoir/ajouter
src/styles/         tokens.css, type.css, transitions.css
src/components/     shared UI (buttons, nav pill, tickets, curve, drawings, icons, transitions, cup/ = three.js cup)
src/data/           types, fixtures, repo.ts (async data access; Supabase in P3)
src/lib/            pure logic: dial, curve, cup, staff, recipe, format, transitions (+ *.test.ts)
e2e/                Playwright: foundations, a11y (axe), visual (vs design/screens), interactions, layout (5 phone sizes)
design/canvas/      mockup sources · design/screens/: their renders (scripts/render-canvas.mjs)
```
