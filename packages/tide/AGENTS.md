# package `@miadi/tide`

* codename 'Ironsilk' (old name 'hermes-navigator')

## see `/usr/local/src/ironsilk` for the source code of codename branch

## Status (2026-05-29) — Branch 1 operator-cockpit skeleton landed

`@miadi/tide` is now a real (private, source-entry) client boundary, not just a pointer.
It is the **single place** Miadi talks to the `tide` runtime. The three `app/api/tide/*`
routes import its typed verbs instead of each `exec()`-ing a hardcoded binary path.

- `src/types.ts` — `ContextSnapshot`, `TerminalContext` (confidence is **0–100 int**), result shapes.
- `src/client.ts` — `resolveTideBin` (`TIDE_BIN` → `which tide` → legacy path), `runTideJson`
  (`execFile` arg-arrays, no shell), verbs `getContext` / `peek` / `steerProposal` / `send`, `TideError`.
- `src/index.ts` — re-exports.

**Transport:** one-shot CLI now; daemon + Unix-socket transport is **documented, not built**
(see `README.md`). Verb signatures are the stable surface; only the transport underneath changes.

**App wiring:** consumed via the `tsconfig.json` path alias `@miadi/tide` →
`./packages/tide/src/index.ts` (same pattern as `@miadi/a2a-contracts`) — no `pnpm install`,
no lockfile change. Switch to a `workspace:*` dep + `dist/` build when the daemon transport lands.

Grounded in `foundations/terminal-workspace-orchestration/` (Decision C) and
`foundations/terminal-workspace-orchestration/branch-1-operator-cockpit.plan.md`.
