# @miadi/tide

TypeScript client boundary between Miadi and the ironsilk `tide` runtime. The single place the web app talks to `tide` — replaces per-route `exec("tide …")` calls.

## How to Work Here

Verb surface (`getContext`, `peek`, `steerProposal`, `send`, etc.) is the stable API. Transport selection (daemon socket vs CLI) is internal — callers don't choose. When you add a new verb, add it to `client.ts` and export from `index.ts`. Never add a direct `exec("tide …")` call outside this package.

## Transport Logic

| Transport | When used | Path |
|-----------|-----------|------|
| Daemon (Unix socket) | Socket available | `socket.ts` → `daemonRequest()` |
| CLI (execFile) | Socket unavailable / operator verbs | `client.ts` → `pExecFile(tideBin, args)` |

- `TIDE_BIN` env var → `which tide` → `LEGACY_TIDE_BIN` fallback (`/home/jgi/anaconda3/bin/tide`)
- `TIDE_SOCKET` env var for socket path override
- Socket default mirrors runtime state root: `${MIADI_HOME || ~/.miadi/navigator}/daemon.sock`
- Operator verbs (`peek`, `steerProposal`, `send`) are CLI-only — daemon does not expose them

## Key Files

- `src/client.ts` — Verb implementations, transport switching
- `src/socket.ts` — Daemon socket connection (`daemonRequest`, `isSocketAvailable`)
- `src/types.ts` — `ContextSnapshot`, `TideTerminalsResult`, etc.
- `src/index.ts` — Public exports

## Key Decisions

- `LEGACY_TIDE_BIN` is a last-resort shim for Gaia's hardcoded path — set `TIDE_BIN` instead
- `execFile` with argument arrays (no shell interpolation) — security requirement, never `exec(string)`

## Pitfalls

| Mistake | Fix |
|---------|-----|
| `exec("tide " + args)` in app routes | Import from `@miadi/tide` and call typed verb |
| Choosing transport in caller code | Caller uses verbs; transport is internal to this package |
