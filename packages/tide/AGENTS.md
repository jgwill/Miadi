# package `@miadi/tide`

TypeScript client boundary between Miadi and the ironsilk `tide` runtime. The single place the web app talks to `tide` — replaces per-route `exec("tide …")` calls.

## How to Work Here

Verb surface (`getContext`, `peek`, `steerProposal`, `send`, etc.) is the stable API. Transport selection (daemon socket vs CLI) is internal — callers don't choose. When you add a new verb, add it to `client.ts` and export from `index.ts`. Never add a direct `exec("tide …")` call outside this package.

## Transport Logic

| Transport | When used | Path |
|-----------|-----------|------|
| Daemon (Unix socket) | Socket available | `socket.ts` → `daemonRequest()` |
| CLI (execFile) | Socket unavailable / operator verbs | `client.ts` → `pExecFile(tideBin, args)` |
| herdr CLI (execFile) | `multiplexer: "herdr"` on `sendKeys`/`peek`, or the `*Herdr` verb family | `herdr.ts` → `runHerdr(args)` — live-verified on herdr 0.7.4 |

- `TIDE_BIN` env var → `MIADI_TIDE_BIN` (`/usr/bin/tide`, the miadi-tide package's, the binary its daemon unit runs) → `which tide` (Termux's miadi-tide); a miss is `binary_missing` naming the package
- `TIDE_HERDR_BIN` env var → `herdr` on PATH (herdr transport binary)
- `TIDE_SOCKET` env var for socket path override
- Socket default mirrors runtime state root: `${MIADI_HOME || ~/.miadi/navigator}/daemon.sock`
- Operator verbs (`peek`, `steerProposal`, `send`) are CLI-only — daemon does not expose them
- The `*Herdr` functions (`listHerdrPanes`, `readHerdrPane`, `runInHerdrPane`, `renameHerdrPane`, `waitForHerdrOutput`, `waitForHerdrAgentStatus`, `resolveHerdrPaneId`, …) are part of the stable surface: herdr pane ids are session-scoped (`w1:p2`), so pass `paneLabel` (set via `renameHerdrPane`) and every action re-resolves label → current id
- `getContext()` runs in `auto` mode by default (daemon socket first, CLI fallback). `socket` and `cli` modes are also available. The daemon protocol is `miadi.tide.daemon.v2`.

## Key Files

- `src/client.ts` — Verb implementations, transport switching, `resolveTideBin`, diagnostics `pingDaemon` / `describeTransport`
- `src/herdr.ts` — herdr CLI transport (`multiplexer: "herdr"`): steer, read, run, rename, wait, inventory, label→id resolution
- `src/annotate.ts` — `fetchReply`, attributed `mark`, `exportReview`, pane-bound `deliver`; adapter over this package's `scripts/plannotator-tmux-review.sh` and the pinned `runtime/plannotator-tui` binary
- `scripts/` — canonical terminal review loop, exact Codex/Pi session resolver, and pane-write guard; shipped by `miadi-tide` apt, also consumed through the web routes by `@miadi/chronicle-tui`. No Gaia checkout is needed.
- `src/socket.ts` — Daemon socket connection (`daemonRequest`, `isSocketAvailable`)
- `src/errors.ts` — `TideError`
- `src/types.ts` — `ContextSnapshot`, `TerminalContext` (confidence is a 0–100 integer), `TideTerminalsResult`, etc.
- `src/index.ts` — Public exports

## Key Decisions

- `tide` comes from the `miadi-tide` package (jgwill/miadi-orchestration-kit, `packages/miadi/deb`), which also ships this package's `scripts/`: a host installs it, a service sets `TIDE_BIN=/usr/bin/tide`
- `execFile` with argument arrays (no shell interpolation) — security requirement, never `exec(string)`

## Pitfalls

| Mistake | Fix |
|---------|-----|
| `exec("tide " + args)` in app routes | Import from `@miadi/tide` and call typed verb |
| Choosing transport in caller code | Caller uses verbs; transport is internal to this package |
| Sending `C-m` as an alias for Enter | Use tmux's `Enter` key name. Under Pi's modifyOtherKeys mode, Ctrl-M is a distinct key and does not submit (jgwill/Miadi#859). The real-PTY regression is `test/tmux-enter.test.ts` |

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes, grounding and other repos live here, where
agents read them and npm does not ship them (`package.json` `files` is `["src"]`). When a README
edit wants to cite an issue, an episode or another repo, put the pointer here instead.
Convention and the list of packages still to migrate: jgwill/Miadi#685.

### Grounding and specs
- `foundations/terminal-workspace-orchestration/` (Decision C, and `branch-1-operator-cockpit.plan.md` there, the plan this package landed from on 2026-05-29) and
  `rispecs/tide-runtime/05-ui-surface.spec.md` (daemon-socket transport): the client boundary
- `foundations/annotation-as-coordination/`: the annotate surface

### Runtime source
- Codename IronSilk. `runtime/tide-runtime` in this repo (PyPI `ironsilk`, `tide` CLI).

### Issues
- jgwill/Miadi#382: operator-terminal triage and manual domain assignment (`getTerminals`, `detect`);
  the write-back half is deferred to the runtime and a guarded route
- jgwill/Miadi#494: herdr reachability from `/api/tide/*` (the cockpit routes are still tmux-only)
- jgwill/Miadi#683: the reply annotator (`@miadi/annotate-core`, `@miadi/annotate-ui`) and
  `--annotate --occurrence`

### Episodes and provenance
- EP137 herdr-smoke lane (2026-07-16): the herdr transport's `live-verified` readiness, herdr 0.7.4
- EP152 (2026-07-18): observer inventory and capability advertisement receipts (protocol 16,
  85 socket methods, 7 workspaces / 22 tabs / 44 panes / 21 agents); steer gate wave-2
- Episode 339 (2026-09-12), from Mia's marks: the annotate surface's second pass (vessel
  `source.json`, pane-bound `deliver`, attributed marks)

### The plannotator review loop (annotate surface)
- `scripts/plannotator-tmux-review.sh` is the maintained backend (jgwill/Miadi#851),
  migrated from jgwill/gaia#80. `tan <pane>` from miadi-tide is its terminal client.
- jgwill/gaia#87: provenance of the fork-built `plannotator-tui` for every user.
  The maintained delivery is now the kit's `miadi-tide` apt package, which builds
  Miadi's `runtime/plannotator-tui` pin and installs the annotator in `/usr/bin`.
  Terminal runs now write `source.json` in this package's `SourceIdentity` schema (`"via": "tan"`),
  and since 0.5.2 `findMarkedVessel` searches them too, so a reply marked in `tan` reopens in the
  cockpit with its marks (jgwill/Miadi#686).
- `runtime/plannotator-tui`: the fork `miadisabelle/mia-plannotator-tui` as a submodule, pinned in
  `runtime/plannotator-tui.miadi-pin`.
- App side in this repo: routes `app/api/tide/annotate/*`, UI `components/tide/reply-annotator.tsx`
  in the `/tide` pane inspector, route tests `tests/annotate-routes.test.mjs`.
- Route gates: `resolve` and `mark` are writer-tier (`requireMiadiAuth({ write: true })`, as
  `/api/tide/peek`); `deliver` also needs the writer token or a tailnet identity, as
  `/api/tide/steer`, and answers a pane-guard refusal as `held`, not an error. The route derives
  `author` / `author_name` from the tailnet identity when there is one.

### Operator cockpit in this repo
- `GET /api/tide/health` is built on `describeTransport()` + `pingDaemon()`.
- The cockpit routes (`steer`, `peek`, `detect`, `terminals`) are tmux-only; herdr reachability
  from `/api/tide/*` is jgwill/Miadi#494.
- `humanConsentSteerGate` exists so the voice portal's reply button can steer on an
  authenticated person's presence (William's ruling, 2026-08-02).
- Planned: a schema-first contract (`tide-api.schema.json` → generated types).

### App wiring and tests
- The web app resolves `@miadi/tide` as source through a `tsconfig.json` path alias
  (`"@miadi/tide": ["./packages/tide/src/index.ts"]`, same as `@miadi/a2a-contracts`), not
  through `node_modules`. Switch to a built `dist/` when a build step is introduced.
- `cd packages/tide && npm test` compiles `src` + `test` to a temp dir and runs `node --test`.
  The suite proves socket selection and CLI fallback with a fake Unix-socket daemon and a fake
  `tide` binary, herdr with an injected runner (`test/herdr.test.ts`), and annotate delivery
  (`test/annotate-deliver.test.ts`). No live daemon or `tide` required.
