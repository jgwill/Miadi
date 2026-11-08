# R16 — Steering Clients And Cockpit RISE Spec
<!-- Ref: jgwill/Miadi#377; jgwill/Miadi#378; jgwill/Miadi#381; jgwill/Miadi#486; jgwill/Miadi#559; jgwill/Miadi#647; jgwill/Miadi#683; jgwill/Miadi#686 -->

**Version:** 1.0
**Status:** Implemented. `@miadi/tide` 0.6.1, `@miadi/tide-contract` 0.3.2 (npm, 2026-09-29), Miadi `/tide` on port 3335
**Parent:** `rispecs/tide-runtime/00-tide-runtime-master.spec.md`
**Companions:** `06-daemon-lifecycle.spec.md` (socket envelope), `07-mode-and-safety.spec.md` (posture),
`14-presence-first-studio.spec.md` (the terminal cockpit), `15-agent-continuity.spec.md`
**Package rispecs:** `packages/tide/rispecs/RISPEC.md`, `packages/tide-contract/rispecs/RISPEC.md`
**Grounding:** `foundations/terminal-workspace-orchestration/runtime-integration-and-api-evolution.md`,
`foundations/terminal-workspace-orchestration/multi-entity-observability-and-dashboards.md`
**Date:** 2026-09-29

---

## Core Creative Intent

A person, or a program acting for one, sees what every agent on the machine is doing and answers
the one that is waiting, from a desk or a phone, without opening a terminal. Every keystroke
that reaches a pane was consented to.

## Current Reality (reverse-engineered)

The Python runtime (`ironsilk`, `tide` CLI and daemon) observes tmux and herdr panes and can
send to them. Three TypeScript pieces bring that to the web: a shared contract, a client, and
Miadi's cockpit page with its API routes. `packages/tide` was first committed on 2026-05-29
(5eb033a8) and `packages/tide-contract` on 2026-05-30 (a49d8d35); the latest changes are
#683 and #686 (2026-09-24 to 26). They had no RISE spec: the package rispec files were generic
placeholders.

## Desired Outcome

One contract that the Python runtime and every TypeScript caller agree on; one client that
every Miadi surface uses to read and steer panes; one cockpit where a person reads a pane,
answers it, or marks up the agent's last reply and sends the review back.

## Structure

```
ironsilk daemon ── unix socket, miadi.tide.daemon.v2 ──┐
tide CLI (--format json, execFile, no shell) ──────────┤
tmux / herdr CLIs (sends) ─────────────────────────────┤
                                                       ▼
                      @miadi/tide  (verbs, steer gate, annotate adapter)
                      typed by @miadi/tide-contract
                                                       ▼
                      app/api/tide/*  (access check per route)
                                                       ▼
                      app/tide  (/tide cockpit, client component)
```

## Data

### TideContract (`@miadi/tide-contract`)
One JSON Schema (`schema/tide-api.schema.json`) and hand-written TypeScript types for it.
- **Covers:** live context (`ContextSnapshot`, `TerminalContext`, `WindowEvent`,
  `TideHealthResult`), terminals and detection, peek and steer results, herdr inventory and
  agent status events, episode lanes and checkpoints.
- **Multiplexer union:** results that differ by multiplexer are discriminated by
  `multiplexer: "tmux" | "herdr"`; absent means `tmux`, so pre-0.2.0 payloads stay valid.
- **herdr ids:** `w<N>:p<M>`, alphanumeric (`w2:pE`), session-scoped, never reused while herdr
  runs; legacy `1-2` accepted. A stale id fails with `pane_not_found`.
- **Constants:** `TIDE_CLI_COMMAND = "tide"`, `TIDE_STATE_ROOT_ENV = "MIADI_HOME"`,
  `TIDE_DEFAULT_STATE_ROOT = "~/.miadi/navigator"`,
  `TIDE_DAEMON_CONTRACT_VERSION = "miadi.tide.daemon.v2"`, mirrored in the schema's `x-tide`.
- **Drift guard:** a test fails when the types and the schema disagree.

### DaemonEnvelope
Newline-delimited JSON on `${MIADI_HOME:-~/.miadi/navigator}/daemon.sock`.
Request `{contract_version, request_id, action, payload}`. Reply
`{contract_version, request_id, ok: true, data}` or
`{…, ok: false, error: {code, message, retryable}}`. An unknown action answers
`unknown_action` and does nothing.

## Components

### TideClient (`@miadi/tide`)
- **Read verbs:** `getContext` (socket first, CLI fallback; `transport: auto | socket | cli`),
  `getTerminals`, `detect`, `peek`, `pingDaemon`, `describeTransport`.
- **Steer verbs:** `sendKeys` (tmux `send-keys` through `execFile` with argument arrays;
  `submit` controls the trailing Enter), `send` and `steerProposal` through the `tide` CLI,
  herdr verbs through the herdr CLI. Plan builders (`buildSendKeysPlan`,
  `buildHerdrSendKeysPlan`) return the command without running it.
- **herdr:** label-to-id resolution before every action (NFC-normalized, duplicates refused,
  optionally scoped to one workspace); `getHerdrSnapshot` returns the whole inventory in one
  round trip; `describeHerdrCapabilities` never throws and reports
  `lifecycle_authorized: false`: this client does not create or close workspaces.
- **Annotate adapter:** `fetchReply`, `listBlocks`, `mark`, `exportReview`, `deliver`. It holds
  no review logic: it drives the plannotator tmux review script and a headless
  `plannotator-tui`, so a review started in the browser can be finished in the terminal (`tan`)
  and the other way round. A document remembers its source pane and `deliver` refuses any other.
  Marks are read where `plannotator-tui` wrote them (#686), with the rules of
  `@miadi/annotate-core` (#683).

### SteerGate
Applied by `@miadi/tide` to every executing send, and by `tide operator send --run` in Python.
- **Checks:** (1) the target is in the live multiplexer inventory; (2) `config.yml` under the
  state root says `mode: controller` with an unexpired lease (an expired lease reads as
  observer); (3) stdin is a TTY, or `TIDE_ALLOW_NON_INTERACTIVE_RUN=1` is set by a service that
  reviewed the request.
- **Refusal:** throws `TideError` naming every failed check; the multiplexer is not touched.
- **Human consent:** a server route that has authenticated a person passes
  `humanConsentSteerGate("<route and gate name>")`. Checks 2 and 3 then count as satisfied and
  check 1 still applies. No other gate option is accepted from outside the package, so options
  built from a request cannot bypass the gate.

### TideApiRoutes (`app/api/tide/*`)
| route | method | access |
|---|---|---|
| `context`, `detect`, `terminals`, `herdr`, `health` | GET | reader tier (`requireApiAccess`) |
| `peek` | GET | writer tier; a signed-in person keeps their tier through the cookie (`readOnly`), because it reads a live terminal |
| `steer` | POST | writer token, an admin's own token, or a named person over the tailnet (`isTrustedTailnetRequest`); then `humanConsentSteerGate` |
| `annotate/resolve`, `annotate/marks`, `annotate/mark` | POST, GET, POST | `annotateAccess`: a person's token needs `tide_annotate`, anything else passes the writer tier; a mark records its author |
| `annotate/deliver` | POST | a person needs `tide_deliver` to paste and also `tide_submit` to press Enter (/admin → Additional permissions); otherwise the writer gate or a tailnet identity |
- **Behavior:** `steer` checks access before it reads the body. A delivery to a pane where a
  person is typing answers 200 with `held` and a `redeliver` hint. A person's delivery is written
  to the review vessel's `deliveries.jsonl` (route headers).

### TideCockpit (`app/tide/page.tsx`, `/tide`)
- **Behavior:** Loads context and terminals through `/api/tide/*`, groups panes by domain, and
  opens a pane in the inspector: scrollback, reply box, and the reply annotator
  (`@miadi/annotate-ui`). herdr panes are grouped by workspace and steered by label.
  Transport health (socket or CLI fallback, stale snapshot age) is shown, never hidden.
- **Identity:** a pane leads with its name (`session:window`, or herdr label) and trails its
  address (`%22`, `w1:p2`); `withPaneTitles()` joins live tmux names onto an older snapshot.
- **Address:** the open pane is kept in the URL (`?pane=`, with `mux`, `session`, `label`) by
  `replaceState`, so a pane can be bookmarked or reloaded.
- **Phone:** below desktop width the inspector is a bottom sheet with a drag handle
  (`components/sheet`, shared); dragging down returns to the list.
- **Constraint:** the page never calls `exec`; all tide communication goes through the API
  routes and `@miadi/tide`.

## Creative Advancement Scenarios

**Creative Advancement Scenario**: Answering from the phone
**Desired Outcome**: An agent waiting on a question gets its answer while William is away from the desk.
**Current Reality**: The agent's pane shows a question; William has only his phone on the tailnet.
**Natural Progression**: He opens `/tide?pane=%22` from a voice card, reads the scrollback in the
sheet, types the answer. `/api/tide/steer` recognizes him on the tailnet, passes
`humanConsentSteerGate`, confirms the pane is live, and `sendKeys` types it.
**Resolution**: The agent continues; the answer came from a named person.

**Creative Advancement Scenario**: Reviewing a long reply
**Desired Outcome**: The agent receives precise marks on its reply instead of a vague "revise".
**Current Reality**: A plan of 80 lines sits in a pane.
**Natural Progression**: The annotator fetches the reply into a review document, William marks
three quotes, and `deliver` pastes the review into the same pane, pressing Enter only if he has
`tide_submit`.
**Resolution**: The review is in the pane and in `deliveries.jsonl`; the same document opens
with its marks in `tan` at the desk.

## Verification

- `cd packages/tide && npm test`, `cd packages/tide-contract && npm test` (schema drift test).
- Cockpit logic outside React is tested in `tests/tide-pane-identity.test.mjs` and
  `tests/sheet-gesture.test.mjs`.
- Route access for annotate is covered by `tests/annotate-routes.test.mjs` (resolve route header).

## Open

- **Pane agents in the contract:** ironsilk 0.9.35 adds `agent` (spec 15), `window_index` and
  `pane_index` to each terminal (ffdcfa90). `@miadi/tide-contract` 0.3.2 declares them; the
  0.3.1 schema rejected all 52 terminals of gaia's live snapshot (83dec8c8). 0.3.2 and
  `@miadi/tide` 0.6.1 are published. The cockpit does not show a pane's agent yet.
- The types are hand-written; generating them from the schema is planned.
- Pane lifecycle (create, close) stays outside the client until closure receipts exist.
