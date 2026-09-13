# `@miadi/tide`

Typed client boundary between Miadi and the **ironsilk `tide`** runtime. The single place the web app talks to `tide` — replacing the per-route
`exec("/home/jgi/anaconda3/bin/tide …")` calls.

Grounded in `foundations/terminal-workspace-orchestration/` (Decision C) and
`rispecs/tide-runtime/05-ui-surface.spec.md` (daemon-socket transport).

## Runtime dependency — install `tide`

This package is a **client**; it does not bundle the runtime. The `tide` CLI is the
console entry point of the **`ironsilk`** PyPI package (`[project.scripts]`
`tide = tide_runtime.cli:main`). Install / upgrade it in the Python env the
Next.js server can reach:

```bash
pip install -U ironsilk      # provides the `tide` CLI (0.9.27+)
tide --help                  # verify
```

Source for the runtime lives at `/usr/local/src/ironsilk/runtime/` (editable:
`pip install -e .`). `@miadi/tide` resolves the binary via `TIDE_BIN` →
`which tide` → legacy `/home/jgi/anaconda3/bin/tide`; set `TIDE_BIN` when `tide`
is outside the server's `PATH`. The daemon socket is resolved separately via
`TIDE_SOCKET` (see below).

## Verbs

```ts
import { getContext, getTerminals, detect, peek, steerProposal, send, sendKeys, buildSendKeysPlan, pingDaemon, describeTransport, TideError } from "@miadi/tide"

const snapshot  = await getContext()          // R2 live context (daemon socket → CLI fallback)
const terminals = await getTerminals()        // operator terminals inventory (CLI, read-only)
const match     = await detect({ pane: "56" })// R1 domain detection for a pane/cwd → match | null (CLI)
const scroll    = await peek("56", 80)        // operator peek %56  (CLI)
const proposal  = await steerProposal("56", "continue from checkpoint")  // (CLI)
const sent      = await send("56", "continue") // guarded --run, controller mode (CLI)

// Direct, simple steer transport — `tmux send-keys` via execFile (no shell, no Python):
const keyed     = await sendKeys("56", "continue")                 // types text + Enter
const noEnter   = await sendKeys("56", "ls -la", { submit: false })// types text, leaves it unsubmitted
const plan      = buildSendKeysPlan("56", "ls -la", false)         // pure dry-run plan (no execution)

const up   = await pingDaemon()              // daemon liveness (ping → pong)
const how  = describeTransport()             // { transport: "socket"|"cli", socketPath, socketAvailable }
```

### `sendKeys` — the operator cockpit's primary steer path

`sendKeys(pane, message, { submit })` drives **`tmux send-keys` directly** through `execFile`
with argument arrays (no shell, no escaping, no Python spawn, no reviewed-proposal artifact) —
the simple, robust transport behind `POST /api/tide/steer`. `submit` (default `true`) controls
the trailing Enter (`C-m`): set it `false` to type content into the pane and leave it on the
prompt for a human to review and submit. `buildSendKeysPlan(...)` returns the exact `tmux` argv
pair without executing — used for the cockpit's inline command preview. The tmux binary is
resolved via `TIDE_TMUX_BIN` -> `tmux` on `PATH`.

### herdr transport — `multiplexer: "herdr"` (live-verified)

`sendKeys(pane, message, { multiplexer: "herdr" })` dispatches to the herdr CLI transport
(`src/herdr.ts`): `herdr pane send-text` types the text, `herdr pane send-keys … Enter` submits
(`submit: false` skips it, same toggle as tmux). The result is the herdr variant of the
`TideSendKeysResult` union from `@miadi/tide-contract` (`multiplexer: "herdr"`, herdr CLI argv).
herdr pane ids (`"w1:p2"` as of herdr 0.7; legacy `"1-2"` accepted) are **session-scoped** —
they reset on herdr restart, and a stale id fails loudly with `pane_not_found`. Pass `paneLabel`
(set via `herdr pane rename`) and the client re-resolves label → current id via
`herdr pane list` before **every** action; duplicate labels throw rather than guess. Additional
verbs: `runInHerdrPane`, `readHerdrPane` (recent-unwrapped text), `renameHerdrPane` (sets the
durable label), `waitForHerdrOutput` (typed `TideHerdrWaitOutputResult`),
`waitForHerdrAgentStatus` (typed `TideHerdrAgentStatusEvent` — live hits print an event
envelope), `listHerdrPanes/Workspaces/Tabs`, and `getHerdrInventory({ includeTabs? })` — the
one-call snapshot (`TideHerdrInventory`: workspaces + panes, tabs on request) behind
`GET /api/tide/herdr`, so cockpit routes stay thin. `peek(pane, lines, { multiplexer: "herdr" })`
reads herdr scrollback through the stable peek verb. Pane-id segments are alphanumeric
(`w2:pE` past `p9`). Binary resolution: `TIDE_HERDR_BIN` → `herdr` on `PATH`.

> **Readiness: `live-verified`.** Smoked against a real herdr 0.7.4 instance (EP137
> herdr-smoke lane, 2026-07-16) — inventory parsing, send-text/send-keys, pane run, read,
> wait output (hit + timeout exit codes), agent-status, and label→id resolution — in
> addition to the injected-runner tests in `test/herdr.test.ts`.

#### Observer inventory + capability advertisement (EP152, live-verified)

```ts
import { getHerdrSnapshot, describeHerdrCapabilities } from "@miadi/tide"

const snap = await getHerdrSnapshot()
// `herdr api snapshot` — the whole observer inventory in ONE socket round-trip
// (socket method session.snapshot): workspaces, tabs, panes, detected agents,
// the focus triple, and the server's version/protocol. Read-only, consistent
// (no tearing across a workspace/tab/pane list stitch).

const caps = await describeHerdrCapabilities()
// `herdr api schema --json` — capability advertisement DERIVED from the live
// schema document: { available, protocol, schema_version, methods[] } plus
// deterministic boolean views (inventory, snapshot, labels, agents,
// wait_output, wait_events, lifecycle_advertised). `lifecycle_authorized` is
// constant false: the server ADVERTISING workspace.close does not authorize
// this client to drive it — that flips only when the closure-receipts ladder
// lands as code. Never throws: a failed probe returns { available: false,
// reason } — safe for /api/tide/health.
```

Live receipts (herdr 0.7.4, protocol 16, EP152 2026-07-18): 85 advertised socket
methods, all seven derived flags true, snapshot of 7 workspaces / 22 tabs / 44
panes / 21 agents. That smoke also showed pane ids go **alphanumeric** past `p9`
(`w2:pE`, `w7:pA`) — herdr's own schema types `pane_id` as a plain string — so the
client id pattern accepts the family agreed with `@miadi/tide-contract` 0.2.3:
`w[0-9A-Za-z]+:p[0-9A-Za-z]+` (the dashed legacy form stays digits-only).

#### Steer gate — ACTIVE_CONTROLLER + TTY + live target (EP152 wave-2)

Every steer **execution** (`sendKeys` tmux + herdr, `sendKeysViaHerdr`,
`runInHerdrPane`) passes the 3-part gate ported from the Python runtime's
`tide operator send --run` boundary (`src/steer-gate.ts`):

1. **live-resolved target** — the pane must appear in the CURRENT multiplexer
   inventory (`tmux list-panes -a` / `herdr pane list`; label resolution counts
   as live proof);
2. **ACTIVE_CONTROLLER posture** — `mode: controller` in
   `${MIADI_HOME|~/.miadi/navigator}/config.yml`, with the controller TTL lease
   applied on every read (an expired lease reads as observer, fail-closed);
3. **interactive local TTY** — or `TIDE_ALLOW_NON_INTERACTIVE_RUN=1` set by an
   approval-queue-fronted service after its own review.

A refused steer throws `TideError` naming **every** failed check and never
touches the multiplexer. Plan builders (`buildSendKeysPlan`,
`buildHerdrSendKeysPlan`) stay ungated — dry-run is the covenant's default
posture. `evaluateSteerGate`/`requireSteerGate`/`readNavigatorPosture` are
exported for `/api/tide/health`-style surfaces. The `gate` option injects
probes (tests, first-party wiring); it cannot disable the gate, and overrides
are only accepted when branded by `trustSteerGateProbes()` — which is NOT on
the package surface (direct module import only; the brand is a module-private
non-enumerable Symbol, so JSON/request-derived gate options are structurally
refused).

Label hardening (same wave): resolution is NFC-normalized, label-only (the
`title` fallback is gone), **duplicate labels are a hard refusal**, and
`{ workspace: "w7" }` scopes resolution. Wrong-multiplexer dispatch fails
loudly in both directions (a herdr-shaped id on the tmux path and vice versa).

`getTerminals` and `detect` are the read-only surface behind `GET /api/tide/terminals`
and `GET /api/tide/detect` — the typed half of operator-terminal triage and manual
domain assignment (jgwill/Miadi#382). The write-back half (assign a pane to a domain)
is deferred to the runtime + a guarded route.

## Transport status

| Layer | Status |
|---|---|
| One-shot CLI (`tide … --format json`, `execFile` arg-arrays, no shell) | **implemented** |
| Daemon + Unix-domain-socket transport (`miadi.tide.daemon.v2`) | **implemented** (`src/socket.ts`) |
| herdr CLI transport (`src/herdr.ts`, `multiplexer: "herdr"`) | **live-verified** (herdr 0.7.4, EP137 smoke + runner-mocked tests) |
| Schema-first contract (`tide-api.schema.json` → generated types) | planned |

### How transport selection works

`getContext()` is transport-aware:

- **`auto`** (default): use the daemon socket if it is up; on absence *or* daemon error, fall
  back to the CLI. No Python spawn on the hot path when the daemon is running (~µs socket
  round-trip vs ~200–500 ms CLI spawn).
- **`socket`**: daemon only — throws `TideDaemonError` if unavailable.
- **`cli`**: force the CLI.

`peek` / `steerProposal` / `send` are **CLI-only**: the daemon exposes `get_context` / `ping` /
`detect`, not the operator mutation verbs. `sendKeys` is independent of both — it talks to `tmux` directly. They join the socket path when the runtime adds those
actions — verb signatures are the stable surface; only the transport underneath changes.

### Wire protocol (mirrors `tide_runtime/daemon.py`)

Newline-delimited JSON over a Unix socket. Request
`{contract_version:"miadi.tide.daemon.v2", request_id, action, payload}` →
`{contract_version, request_id, ok:true, data}` (or `ok:false, error:{code,message,retryable}}`).

### Socket path resolution

`TIDE_SOCKET` (explicit) → `${MIADI_HOME || ~/.miadi/navigator}/daemon.sock`
(mirrors the runtime's `get_config_dir()`). Binary resolution for the CLI fallback:
`TIDE_BIN` → `which tide` → legacy `/home/jgi/anaconda3/bin/tide`.

## Operator-cockpit surface

`describeTransport()` + `pingDaemon()` back the shipped `GET /api/tide/health` route, so a
Hermes/Ava/Miadi session can see *which transport is live and whether the daemon is answering*
before it reads context or proposes a steer. The cockpit routes (`steer`, `peek`, `detect`,
`terminals`) are still tmux-only — herdr reachability from `/api/tide/*` is tracked in
jgwill/Miadi#494.

### Annotate surface — `/api/tide/annotate/{resolve,mark,deliver}` (2026-09-12)

The web leg of the plannotator review loop that `tan <pane>` runs in a terminal. Verbs:
`fetchReply(pane, {pick, host})`, `listBlocks(doc)`, `mark(doc, {block | quote, text, kind})`,
`exportReview(doc)`, `deliver(pane, doc, {submit})`. An adapter over
`/opt/gaia/linux_migration/11-plannotator-tmux-review.sh` (jgwill/gaia#80) and a headless
`plannotator-tui` — no resolution or delivery logic of its own, so the two clients cannot drift.
Marks land in plannotator's store keyed by the vessel document, so a review begun in the browser
can be finished in the terminal TUI and the other way round. A block mark is always a comment;
`looks_good` / `delete` need a quote (plannotator-tui 0.6.0). tmux only.

Second pass (2026-09-12, Mia's marks, Episode 339): a vessel remembers the pane it was fetched
from (`source.json`) and `deliver` refuses any other pane, or a document with no source identity;
every mark made here carries `author` (a stable principal id) and `author_name` — required in
`mark()`, derived from a tailnet identity by the route when there is one — while marks made
earlier or in the TUI stay unattributed. Gates: `resolve` and `mark` are writer-tier
(`requireMiadiAuth({ write: true })`, as `/api/tide/peek`); `deliver` additionally needs the writer
token or a tailnet identity, as `/api/tide/steer`, and answers a pane-guard refusal as `held`, not
an error. Proven in `tests/annotate-routes.test.mjs` and `test/annotate-deliver.test.ts`.

Resolution: `PLANNOTATOR_TMUX_REVIEW_SCRIPT` → the gaia path above; `PLANNOTATOR_TUI_BIN` →
`which plannotator-tui` → `~/.cargo/bin/plannotator-tui` (the Next server's PATH lacks cargo's
bin); `PLANNOTATOR_TMUX_REVIEW_DIR` is the script's own vessel root, web runs sit under `web/`.
Grounding: `foundations/annotation-as-coordination/`. Routes: `app/api/tide/annotate/*`;
UI: `components/tide/reply-annotator.tsx` in the `/tide` pane inspector.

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
