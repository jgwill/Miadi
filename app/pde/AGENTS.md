# PDE Dashboard & Workbench

Prompt Decomposition Engine UI at `/pde` — dashboard listing active decompositions and a full workbench editor at `/pde/workbench`.

## How to Work Here

Two distinct surfaces with different purposes. Dashboard is a lightweight list view; Workbench is a full-viewport cockpit. They share one skin: both resolve colour, radius and type from `app/globals.css`. Auth note: `/api/pde/` requires a Bearer reader token — `lib/api-tokens.ts` fails closed and has no `NODE_ENV` branch, so an unauthenticated dashboard fetch returns 401 in dev too.

## Patterns

- Dashboard: client component, fetches `GET /api/pde/list?limit=20`, renders `DecompositionCard` per item
- Workbench: server component (`workbench/page.tsx`) rendering `PdeWorkbench`; no private webfonts — Inter arrives from the root layout
- `PdeSummary` type from `@/lib/pde-types` — the data contract between API and UI
- UI primitives: `Card`, `Badge`, `Separator` from `@/components/ui/` (shadcn)
- Workbench styles: `workbench.css` alongside `page.tsx` — scoped to workbench only

## Key Decisions

- Workbench keeps its own CSS file for LAYOUT, but its `--wb-*` tokens resolve from the app shell tokens (`--background`, `--card`, `--border`, `--foreground`, `--primary`, `--radius`) plus the Medicine Wheel accents, so it follows the site theme toggle. Restyle by editing the token block, not the 300 rules under it
- The reader-token requirement is not environment-dependent — do not add a dev bypass to `/api/pde/`
- `/pde/workbench` is a destination route in `components/site-chrome.tsx` (like `/tide`): no navbar, own titlebar, own way out
- `DecompositionCard` is the canonical display unit — do not inline decomposition rendering in the list page
- `/pde/<uuid>` draws the decomposition from `@miadi/pde-ui`'s `PdeReading` (`packages/pde-ui`, over `@miadi/pde-core`); its stylesheet is imported in `layout.tsx`. Change the reading in the package, specified in `rispecs/pde/04-pde-reading-packages.rispec.md`, never inline here. The page keeps only fetching, links, provenance, the request, the folder's files and structural validation (jgwill/Miadi#1081)

## Key Files

- `page.tsx` — Dashboard list view
- `workbench/page.tsx` — Workbench server component
- `workbench/workbench.css` — Workbench-scoped styles (Newsreader, JetBrains Mono vars)
- `@/components/pde/decomposition-card.tsx` — Decomposition card component (the list)
- `packages/pde-ui`, `packages/pde-core` — the reading of one decomposition; lineage and phases in `skills/miadi-pde-lineage`
- `@/lib/pde-types.ts` — `PdeSummary` and related types

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Removing auth check from prod path | Token requirement is intentional for production |
| Adding fonts via `@import` in CSS | Use `next/font` (already done in workbench layout) |
