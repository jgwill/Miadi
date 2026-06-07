# PDE Dashboard & Workbench

Prompt Decomposition Engine UI at `/pde` — dashboard listing active decompositions and a full workbench editor at `/pde/workbench`.

## How to Work Here

Two distinct surfaces with different purposes. Dashboard is a lightweight list view; Workbench is a rich editor that loads its own fonts. Keep them separate. Auth note: `/api/pde/` requires Bearer token in production but allows unauthenticated access in dev — this asymmetry is intentional and documented.

## Patterns

- Dashboard: client component, fetches `GET /api/pde/list?limit=20`, renders `DecompositionCard` per item
- Workbench: server component (layout.tsx), loads Newsreader + JetBrains Mono via `next/font`, renders `PdeWorkbench`
- `PdeSummary` type from `@/lib/pde-types` — the data contract between API and UI
- UI primitives: `Card`, `Badge`, `Separator` from `@/components/ui/` (shadcn)
- Workbench styles: `workbench.css` alongside `page.tsx` — scoped to workbench only

## Key Decisions

- Workbench has its own CSS file and fonts — intentionally isolated from global styles, keeps the editor feel distinct
- Auth asymmetry (dev open / prod gated) is a development convenience — do not remove the production token check
- `DecompositionCard` is the canonical display unit — do not inline decomposition rendering in the list page

## Key Files

- `page.tsx` — Dashboard list view
- `workbench/page.tsx` — Workbench server component
- `workbench/workbench.css` — Workbench-scoped styles (Newsreader, JetBrains Mono vars)
- `@/components/pde/decomposition-card.tsx` — Decomposition card component
- `@/lib/pde-types.ts` — `PdeSummary` and related types

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Removing auth check from prod path | Token requirement is intentional for production |
| Adding fonts via `@import` in CSS | Use `next/font` (already done in workbench layout) |
