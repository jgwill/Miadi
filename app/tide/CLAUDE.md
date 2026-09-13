# Tide Cockpit UI

Operator surface for the `ironsilk` tide-runtime daemon — live pane/domain visibility, transport health, and terminal context at `/tide`.

## How to Work Here

This page talks directly to the tide daemon. Two transport paths exist: Unix socket (preferred, fastest) and CLI fallback. Health display tells the operator which transport is active. Do not add server-side logic here — route through `app/api/tide/` and the `@miadi/tide` package client.

## Patterns

- Client component (`"use client"`) — all data fetched client-side via `fetch()`
- `ContextSnapshot` and `HealthData` are the two core interfaces — defined locally in `page.tsx`
- Domain grouping: `DomainGroup` component from `@/components/tide/pane-card`
- Pane detail: `PaneInspector` component from `@/components/tide/pane-inspector`
- Domain colors: `domainColor()` from `@/components/tide/domain-badge`

## Key Decisions

- Transport status is surfaced as UI state — operator must know if socket is down and CLI fallback is active
- Polling or on-demand refresh (not streaming) — check the current implementation before adding websockets
- All actual tide communication goes through `/api/tide/` routes which use `@miadi/tide` client — never `exec()` directly in this page

## Key Files

- `page.tsx` — Single-file cockpit; the only file in this dir
- `@/components/tide/pane-card.tsx` — `DomainGroup`, `PaneData`, `PaneDrift` types and component
- `@/components/tide/pane-inspector.tsx` — Pane detail panel
- `@/components/tide/reply-annotator.tsx` — Annotate the agent's last reply and deliver the review (tmux only; mounted by the inspector)

## Pitfalls

| Mistake | Fix |
|---------|-----|
| Direct `exec("tide …")` call | Use `/api/tide/` routes via `fetch()` |
| Transport logic in this file | Belongs in `@miadi/tide` package |
