# Storyweaver Docs

Interactive multi-section documentation page for the Storyweaver agent ecosystem — uses Four Directions / Medicine Wheel framing, RISE pipeline, episodic memory, and scenario demos.

## How to Work Here

This is a client component (`"use client"`) with tabbed section navigation. Data lives in `_data.ts`; components in `_agents.tsx` and `_rise.tsx`; `page.tsx` composes them. When adding a new section, register it in the `NAV` array and handle its `SectionId` in the render block — that's the contract.

## Patterns

- Sections registered in `NAV` as `{ id, num, label, section }` — grouped by `section` string
- `SectionId` is derived as `typeof NAV[number]["id"]` — type-safe, add entries to `NAV` to extend
- `GROUPED` reduces NAV into section buckets for sidebar rendering
- Four Directions: `east` / `south` / `west` / `north` — each has `DIRECTION_BADGE` with color, glyph, role, and Anishinaabe name
- Shared components (`Eyebrow`, `H1`, `Lede`, `DemoBox`) are defined at top of `page.tsx` — reuse, don't duplicate

## Key Decisions

- `_data.ts` owns all constants: `DIRECTION_BADGE`, `PHASES`, `SKILLS`, `TENSIONS`, `EPISODE_SCHEMA`, `AGENTS`, etc.
- `AgentEcosystem` from `_agents.tsx` and `RISERail` from `_rise.tsx` are the two major composed widgets
- Direction glyphs: ✶ east, ◐ south, ◇ west, ◯ north — use these consistently

## Key Files

- `_data.ts` — All data constants; modify here, not inline
- `_agents.tsx` — Agent ecosystem visualization component
- `_rise.tsx` — RISE pipeline rail component
- `page.tsx` — Orchestrator; `NAV` array controls section list

## Pitfalls

| Mistake | Fix |
|---------|-----|
| New section not in `NAV` | Register in `NAV` first — rendering depends on it |
| Data defined inline in page | Extract to `_data.ts` |
| New direction glyph | Reuse the four canonical glyphs |
