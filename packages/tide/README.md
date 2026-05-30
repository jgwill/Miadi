# `@miadi/tide`

Typed client boundary between Miadi and the **ironsilk `tide`** runtime (historically
`hermes-navigator`). This is the single place the web app talks to `tide` — replacing the
per-route `exec("/home/jgi/anaconda3/bin/tide …")` calls.

Grounded in `foundations/terminal-workspace-orchestration/` (Decision C) and
`rispecs/hermes-navigator/05-ui-surface.spec.md` (which mandates a daemon-socket transport).

## What it gives you

```ts
import { getContext, peek, steerProposal, send, TideError } from "@miadi/tide"

const snapshot = await getContext()          // R2 live context
const scroll   = await peek("56", 80)        // operator peek %56
const proposal = await steerProposal("56", "continue from checkpoint")
const sent     = await send("56", "continue") // guarded --run (controller mode)
```

- **Binary resolution** (`resolveTideBin`): `TIDE_BIN` env → `which tide` → legacy
  `/home/jgi/anaconda3/bin/tide` fallback (so current Gaia behavior is preserved).
- **Safe invocation**: `execFile` with argument arrays — no shell, no hand-escaping.
- **Types**: `ContextSnapshot`, `TerminalContext` (confidence is **0–100 int**, not 0–1).

## Transport status

| Layer | Status |
|---|---|
| One-shot CLI (`tide … --format json`) | **implemented** (this skeleton) |
| Daemon + Unix-domain-socket transport | **documented, not built** — see below |
| Schema-first contract (`tide-api.schema.json` → generated types) | planned |

### Planned daemon transport (do not overbuild yet)

`tide daemon` exposes a `*.sock` under the runtime state root. A future `SocketTransport`
will be selected when the socket exists (persistent connection, newline-delimited JSON,
streaming), with the CLI path kept as the fallback. The verb signatures in `client.ts` are
the stable surface; only the transport underneath changes.

## How the app consumes it (current)

Resolved as **source** via a `tsconfig.json` path alias
(`"@miadi/tide": ["./packages/tide/src/index.ts"]`) — no `pnpm install`, no lockfile change.
When the daemon transport and a real build land, switch the app to a `workspace:*` dependency
and point `main`/`types` at `dist/`.
