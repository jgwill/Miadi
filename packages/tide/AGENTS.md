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
- `src/socket.ts` — daemon Unix-socket transport (`miadi.tide.daemon.v2`): `resolveSocketPath`,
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

## Relations — issues, repos, episodes, grounding

`README.md` is published to npm with the package, so it describes behaviour and configuration
only. Pointers into this repo's issues, episodes, grounding and other repos live here, where
agents read them and npm does not ship them (`package.json` `files` is `["src"]`). When a README
edit wants to cite an issue, an episode or another repo, put the pointer here instead.
Convention and the list of packages still to migrate: jgwill/Miadi#685.

### Grounding and specs
- `foundations/terminal-workspace-orchestration/` (Decision C) and
  `rispecs/tide-runtime/05-ui-surface.spec.md` (daemon-socket transport): the client boundary
- `foundations/annotation-as-coordination/`: the annotate surface

### Runtime source
- `runtime/tide-runtime` in this repo (PyPI `ironsilk`, `tide` CLI); editable source on gaia at
  `/usr/local/src/ironsilk/runtime/` (`pip install -e .`)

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
- jgwill/gaia `linux_migration/11-plannotator-tmux-review.sh` is the script `DEFAULT_REVIEW_SCRIPT`
  runs (jgwill/gaia#80). `tan <pane>` (`/opt/binscripts/scripts/fn_tan.sh`) is its terminal client.
- jgwill/gaia#87: one fork-built `plannotator-tui` for every user, shipped by the miadi packages.
  On gaia, `11-plannotator-annotate.sh --system` installs `/usr/local/bin/plannotator-tui`, which
  the service finds through its pinned PATH before this package's `~/.cargo/bin` fallback.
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
  through `node_modules`. It replaced the per-route `exec("/home/jgi/anaconda3/bin/tide …")`
  calls. Switch to a built `dist/` when a build step is introduced.
- `cd packages/tide && npm test` compiles `src` + `test` to a temp dir and runs `node --test`.
  The suite proves socket selection and CLI fallback with a fake Unix-socket daemon and a fake
  `tide` binary, herdr with an injected runner (`test/herdr.test.ts`), and annotate delivery
  (`test/annotate-deliver.test.ts`). No live daemon or `tide` required.
