# @miadi/tide

TypeScript client boundary between Miadi and the ironsilk `tide` runtime. The single place the web app talks to `tide` — replaces per-route `exec("tide …")` calls.

## How to Work Here

Verb surface (`getContext`, `peek`, `steerProposal`, `send`, etc.) is the stable API. Transport selection (daemon socket vs CLI) is internal — callers don't choose. When you add a new verb, add it to `client.ts` and export from `index.ts`. Never add a direct `exec("tide …")` call outside this package.

`README.md` ships to npm: keep it to behaviour and configuration. Issue, episode, grounding and cross-repo pointers go in `AGENTS.md` → "Relations" (jgwill/Miadi#685).

## Transport Logic

| Transport | When used | Path |
|-----------|-----------|------|
| Daemon (Unix socket) | Socket available | `socket.ts` → `daemonRequest()` |
| CLI (execFile) | Socket unavailable / operator verbs | `client.ts` → `pExecFile(tideBin, args)` |
| herdr CLI (execFile) | `multiplexer: "herdr"` on `sendKeys`/`peek`, or the `*Herdr` verb family | `herdr.ts` → `runHerdr(args)` — live-verified on herdr 0.7.4 |

- `TIDE_BIN` env var → `which tide` → `LEGACY_TIDE_BIN` fallback (`/home/jgi/anaconda3/bin/tide`)
- `TIDE_HERDR_BIN` env var → `herdr` on PATH (herdr transport binary)
- `TIDE_SOCKET` env var for socket path override
- Socket default mirrors runtime state root: `${MIADI_HOME || ~/.miadi/navigator}/daemon.sock`
- Operator verbs (`peek`, `steerProposal`, `send`) are CLI-only — daemon does not expose them
- The `*Herdr` functions (`listHerdrPanes`, `readHerdrPane`, `runInHerdrPane`, `renameHerdrPane`, `waitForHerdrOutput`, `waitForHerdrAgentStatus`, `resolveHerdrPaneId`, …) are part of the stable surface: herdr pane ids are session-scoped (`w1:p2`), so pass `paneLabel` (set via `renameHerdrPane`) and every action re-resolves label → current id

## Key Files

- `src/client.ts` — Verb implementations, transport switching
- `src/herdr.ts` — herdr CLI transport (`multiplexer: "herdr"`): steer, read, run, rename, wait, inventory, label→id resolution
- `src/annotate.ts` — the web leg of the plannotator review loop: `fetchReply`, `mark` (attributed), `exportReview`, `deliver` (bound to the source pane); an adapter over the gaia review script and a headless `plannotator-tui`, never a second resolver
- `src/socket.ts` — Daemon socket connection (`daemonRequest`, `isSocketAvailable`)
- `src/errors.ts` — `TideError`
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
