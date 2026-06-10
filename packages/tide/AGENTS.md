# package `@miadi/tide`

* codename 'Ironsilk'

## see `/usr/local/src/ironsilk` for the source code of codename branch

## Status (2026-05-29) — Branch 1 operator-cockpit skeleton landed

`@miadi/tide` is now a real (private, source-entry) client boundary, not just a pointer.
It is the **single place** Miadi talks to the `tide` runtime. The three `app/api/tide/*`
routes import its typed verbs instead of each `exec()`-ing a hardcoded binary path.

- `src/types.ts` — `ContextSnapshot`, `TerminalContext` (confidence is **0–100 int**), result shapes.
- `src/client.ts` — `resolveTideBin` (`TIDE_BIN` → `which tide` → legacy path), `runTideJson`
  (`execFile` arg-arrays, no shell), verbs `getContext` / `peek` / `steerProposal` / `send`,
  diagnostics `pingDaemon` / `describeTransport`, `TideError`.
- `src/socket.ts` — daemon Unix-socket transport (`hermes.navigator.daemon.v1`): `resolveSocketPath`,
  `isSocketAvailable`, `daemonRequest`, `TideDaemonError`.
- `src/index.ts` — re-exports.
- `test/socket-transport.test.ts` — selection + fallback proof (fake daemon + fake bin); `npm test`.

**Transport (2026-05-29 update):** `getContext()` now prefers the daemon socket and falls back to
the CLI (`auto`); `socket`/`cli` modes available. `peek`/`steerProposal`/`send` stay CLI (the daemon
exposes `get_context`/`ping`/`detect`, not the operator mutation verbs). Verb signatures are the
stable surface; only the transport underneath changes. Next: `tide-api.schema.json` + a `/api/tide/health`
surface from `describeTransport`/`pingDaemon`.

**State root:** `TIDE_SOCKET` overrides the daemon socket path. Otherwise socket resolution mirrors
the runtime: `${MIADI_HOME || ~/.miadi/navigator}/daemon.sock`.

**App wiring:** consumed via the `tsconfig.json` path alias `@miadi/tide` →
`./packages/tide/src/index.ts` (same pattern as `@miadi/a2a-contracts`) — no `pnpm install`,
no lockfile change. Switch to a `workspace:*` dep + `dist/` build when the daemon transport lands.

Grounded in `foundations/terminal-workspace-orchestration/` (Decision C) and
`foundations/terminal-workspace-orchestration/branch-1-operator-cockpit.plan.md`.
