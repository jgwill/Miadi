# `@miadi/tide`

Typed client boundary between Miadi and the **ironsilk `tide`** runtime (historically
`hermes-navigator`). The single place the web app talks to `tide` — replacing the per-route
`exec("/home/jgi/anaconda3/bin/tide …")` calls.

Grounded in `foundations/terminal-workspace-orchestration/` (Decision C) and
`rispecs/hermes-navigator/05-ui-surface.spec.md` (daemon-socket transport).

## Verbs

```ts
import { getContext, peek, steerProposal, send, pingDaemon, describeTransport, TideError } from "@miadi/tide"

const snapshot = await getContext()          // R2 live context (daemon socket → CLI fallback)
const scroll   = await peek("56", 80)        // operator peek %56  (CLI)
const proposal = await steerProposal("56", "continue from checkpoint")  // (CLI)
const sent     = await send("56", "continue") // guarded --run, controller mode (CLI)

const up   = await pingDaemon()              // daemon liveness (ping → pong)
const how  = describeTransport()             // { transport: "socket"|"cli", socketPath, socketAvailable }
```

## Transport status

| Layer | Status |
|---|---|
| One-shot CLI (`tide … --format json`, `execFile` arg-arrays, no shell) | **implemented** |
| Daemon + Unix-domain-socket transport (`hermes.navigator.daemon.v1`) | **implemented** (`src/socket.ts`) |
| Schema-first contract (`tide-api.schema.json` → generated types) | planned |

### How transport selection works

`getContext()` is transport-aware:

- **`auto`** (default): use the daemon socket if it is up; on absence *or* daemon error, fall
  back to the CLI. No Python spawn on the hot path when the daemon is running (~µs socket
  round-trip vs ~200–500 ms CLI spawn).
- **`socket`**: daemon only — throws `TideDaemonError` if unavailable.
- **`cli`**: force the CLI.

`peek` / `steerProposal` / `send` are **CLI-only**: the daemon exposes `get_context` / `ping` /
`detect`, not the operator mutation verbs. They join the socket path when the runtime adds those
actions — verb signatures are the stable surface; only the transport underneath changes.

### Wire protocol (mirrors `hermes_navigator/daemon.py`)

Newline-delimited JSON over a Unix socket. Request
`{contract_version:"hermes.navigator.daemon.v1", request_id, action, payload}` →
`{contract_version, request_id, ok:true, data}` (or `ok:false, error:{code,message,retryable}}`).

### Socket path resolution

`TIDE_SOCKET` (explicit) → `${HNAVIG_HOME || HERMES_HOME || ~/.miadi/navigator}/daemon.sock`
(mirrors the runtime's `get_config_dir()`). Binary resolution for the CLI fallback:
`TIDE_BIN` → `which tide` → legacy `/home/jgi/anaconda3/bin/tide`.

## Operator-cockpit surface (next)

`describeTransport()` + `pingDaemon()` are the building blocks for a `GET /api/tide/health`
endpoint so a Hermes/Ava/Miadi session can see *which transport is live and whether the daemon is
answering* before it reads context or proposes a steer. See the foundations plan.

## Tests

```bash
cd packages/tide && npm test
```

Compiles `src` + `test` to `/tmp/miadi-tide-test` (CJS) and runs `node --test`. The suite proves
socket selection and CLI fallback with a **fake Unix-socket daemon** and a **fake `tide` binary** —
no live daemon, no live `tide` required.

## App wiring (current)

Resolved as **source** via a `tsconfig.json` path alias
(`"@miadi/tide": ["./packages/tide/src/index.ts"]`) — same pattern as `@miadi/a2a-contracts`,
no `pnpm install`, no lockfile change. Switch to a `workspace:*` dependency + `dist/` build when a
real build step is introduced.
