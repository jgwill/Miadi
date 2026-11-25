# Tide Runtime — Status
<!-- Ref: jgwill/Miadi#265; jgwill/Miadi#250; PR: jgwill/Miadi#267 -->

**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**Naming Issue:** [jgwill/Miadi#401](https://github.com/jgwill/Miadi/issues/401)
**ECF Issue:** [jgwill/Miadi#250](https://github.com/jgwill/Miadi/issues/250)
**Service Issue:** [jgwill/Miadi#290](https://github.com/jgwill/Miadi/issues/290)
**Overlay Issue:** [jgwill/Miadi#291](https://github.com/jgwill/Miadi/issues/291)
**Mapping Issue:** [jgwill/Miadi#292](https://github.com/jgwill/Miadi/issues/292)
**Polling Cost Issue:** [jgwill/Miadi#293](https://github.com/jgwill/Miadi/issues/293)
**Workspace Registry Issue:** [jgwill/Miadi#294](https://github.com/jgwill/Miadi/issues/294)
**0.7.0 Release Issue:** [jgwill/Miadi#326](https://github.com/jgwill/Miadi/issues/326)
**Cockpit Epic:** [jgwill/Miadi#377](https://github.com/jgwill/Miadi/issues/377) · **Cockpit:** [jgwill/Miadi#381](https://github.com/jgwill/Miadi/issues/381)
**Agent Continuity:** [jgwill/Miadi#691](https://github.com/jgwill/Miadi/issues/691)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Branch:** `main`
**Last Updated:** 2026-09-29 — published and read back from the registries that day: `ironsilk` 0.9.36 (PyPI, tag v0.9.36), `@miadi/tide-contract` 0.3.2 and `@miadi/tide` 0.6.1 (npm)

---

## Naming And Taxonomy Status

`Tide Runtime` is the runtime/spec label. The package is published on PyPI as
`ironsilk` (https://pypi.org/project/ironsilk/), its command is `tide`, its import path is
`tide_runtime`; the naming decision is tracked in jgwill/Miadi#359 (open). The master spec
cites the commit that set the current distribution name.

Tide Runtime organization is `domain -> workspace/project -> session -> pane`.
`Universe` is not a Tide Runtime organizing term. The state root is `MIADI_HOME`, else
`~/.miadi/navigator` (`tide_runtime/paths.py`, commit dbdfa462); `scripts/migrate-state`
prints a non-destructive plan for an old `~/.miadi/navigator`. The import path `tide_runtime` is
migration debt until the durable product name is chosen. The Zellij ingest path
(`~/.miadi/navigator/zellij-events.ndjson`) is the one remaining `~/.miadi/navigator` use in code.
Workspace/project config lives at `.miadi/tide.yaml`. The user unit is
`tide-runtime.service`.

---

## Current Phase: Phase 2/3 — safe always-on controller, cockpits, agent continuity

Since 2026-07 the runtime has a web cockpit (`/tide` in Miadi, over `@miadi/tide`), a
terminal cockpit (`tide studio`), a steer gate shared by Python and TypeScript, reply
annotation, and agent continuity across tmux restores. See the addenda below and specs
15 and 16. The Phase 1 record follows.

### Phase 1 record — ECF Prototype + Minimum Useful Slice

Phase 1 implementation exists as a greenfield Python package under
`runtime/tide-runtime/`. The ECF (Environment Context Fabric) prototype
has been implemented, adding desktop window observation, workspace scene
management, and a scene launcher (controller mode) to the existing tmux-based
domain detection substrate.

**ECF additions (jgwill/Miadi#250):**
- `DesktopObserver` — `tide ecf observe` (wmctrl + /proc fallback)
- `SceneStore` — `tide scene activate/snapshot/resume/list` (SQLite backend)
- `SceneLauncher` — opens terminals/editors/browsers for a scene (ACTIVE_CONTROLLER)
- `WindowEvent`, `Scene`, `SceneProfile`, `SceneWindow` models
- isolated demo/state root via `MIADI_HOME` for safe local try-runs
- scene snapshots now capture a persisted `context_snapshot_id` so the demo proves scene↔context linkage
- context snapshots now persist `desktop_windows`, so daemon polling captures workstation window state
- `tide service` writes and controls a user-level systemd service for the daemon
- runtime state falls back to `~/.local/state/tide-runtime` when `~/.miadi/navigator` is inaccessible
- live Gaia service is installed with a 15-second interval; polling-cost follow-up is tracked in #293
- `tide doctor` provides a v0.7.0 release/install smoke gate for package version, tmux, daemon, service, context, operator CLI, and named session CLI readiness
- `tide session new` and `tide session attach` provide tmux-backed named session verbs with dry-run defaults and controller-gated execution
- 200 tests pass, including the isolated workspace-snapshot/context smoke path, desktop-window context fusion, user-service helpers, release gate, domain detection, and tmux-backed named sessions

---

## Source Inputs For Current Review

| Source | Role |
|--------|------|
| `.mia/domain/workspace-context-spec.md` | Original R1-R8 intent and open questions |
| `.mia/domain/workspace-context--deep-search--report--perplexity--2604291402--28ec34ab-0855-4d51-b381-011b6e34253e.md` | Research grounding for MCM, Hermes/OpenClaw, safety, relation graph |
| `.mia/260429191911.claude-pr-267-review-01.txt` | Claude review identifying spec gaps |
| `.mia/jgwill-Miadi-267-PR--Survey-on_Terminal_Management_Solutions.md` | Imported survey on terminal/session/agent building blocks |
| `.mia/miadi-265-270-conceptual-survey-of-potential-opensource-projects--260430.md` | Conceptual survey of tmux/Zellij/session-manager/product patterns for intent-driven workspace orchestration |
| `.mia/2604291951--miadi-pr-267_rispecs_hermes-navigator_______Produc.perplexity.md` | Perplexity spec review against the original five Tide Runtime specs |
| `.mia/deep-search--HCI--proactive-workspace--context-aware-environment-orchestration--2604290849--a3113fdd.perplexity--d2b42ce7-13e4-4ca7-891f-06ab092a944c.Product-Platform-Whatitgivesyou-Price.csv` | Product/platform comparison naming WezTerm + custom Lua as a free/OSS programmable workspace substrate candidate |
| `llms/llms-rise-framework.txt` | RISE language, structural tension, and creative advancement framing |

The last four `.mia/` documents were added to PR #267 after the previous
Copilot session and should be treated as new context for the next one.

---

## Component Status

| Component | Requirement | File | Status |
|-----------|-------------|------|--------|
| Models | All | `tide_runtime/models.py` | Implemented scaffold + ECF models |
| Config | All | `tide_runtime/config.py` | Implemented scaffold + scene_db_path |
| Domain Detector | R1 | `tide_runtime/domain_detector.py` | Implemented and tested |
| Domain Focus | R4 | `tide_runtime/focus.py` | Implemented and tested |
| Context Engine | R2 | `tide_runtime/context_engine.py` | Implemented tmux + desktop-window snapshots with tests |
| Session Store | R7 | `tide_runtime/session_store.py` | Implemented and tested |
| Named Session CLI | R7 / #320 / #326 | `tide_runtime/tmux_session.py`, `tide_runtime/cli.py` | Implemented tmux-backed `session new/attach` dry-run + guarded execution |
| Approval Queue | R5 | `tide_runtime/approval_queue.py` | Implemented and tested |
| Mode Gating | R3 | `config.py`, `cli.py`, `07-mode-and-safety.spec.md` | Implemented basic toggle; spec upgraded |
| Daemon | R9 | `tide_runtime/daemon.py`, `service.py`, `06-daemon-lifecycle.spec.md` | Implemented socket daemon + user-level service helper; lifecycle spec added |
| **Desktop Observer** | **R-ECF** | **`tide_runtime/desktop_observer.py`** | **Implemented (wmctrl + /proc fallback)** |
| **Scene Store** | **R-ECF** | **`tide_runtime/scene.py`** | **Implemented (activate/snapshot/resume)** |
| **Scene Launcher** | **R-ECF** | **`tide_runtime/scene.py`** | **Implemented (ACTIVE_CONTROLLER mode)** |
| Desktop UI | R6a | `05-ui-surface.spec.md` | Specified; implementation not started |
| Telegram Bridge | R6b | `09-telegram-bridge.spec.md` | Specified; implementation not started |
| Domain Relational Graph | R10 | `10-domain-relational-graph.spec.md` | Schema-compatible spec; implementation not started |
| Tmux Focus Tracking | R12 / #265 / #250 | `12-tmux-focus-tracking.spec.md` | Draft specified from live tmux/Claude resume warning; implementation not started |
| Threat Model | — | `08-threat-model.spec.md` | Added; review required before controller production use |
| Skill Manifest | R8 | `skills/navigator.skill.yml`, `04-skill-contract.spec.md` | Written; versioning/audit policy needs code follow-up |
| Example Config | — | `examples/domains.yml` | Written; relation fields + isolated demo config now exercised |
| Operator Awareness | #300 | `terminal_inventory.py`, `terminal_registry.py`, `terminal_checkpoint.py`, `operator_report.py` | Implemented: terminals, peek, attach, registry, drift, checkpoint |
| Steer Proposal + Guarded Send | #300 | `terminal_steer.py`, `terminal_send.py` | Implemented; `--run` passes the steer gate (live target, controller lease, TTY) |
| herdr Client | #265 | `herdr.py` | Implemented read + `send_line` / `read_pane` |
| Tide Studio | #407 / R14 | `tui/` | Explorer, presence rail, focus pane, controller-gated steer card |
| Zellij Bridge | R11 | `zellij_bridge.py`, `runtime/tide-runtime-plugin/` | Bridge and ingest script present; see spec 11 status |
| Snapshot Store | R2 | `context_engine.py` (`snapshots.sqlite3`) | Keeps 7 days (`TIDE_INDEX_KEEP_DAYS`), at least 200 rows; was 4.2 GiB on 2026-07-30 |
| Pane Agents | R15 / #691 | `pane_agents.py`, `context_engine.py` | Implemented: `agent` per terminal in every snapshot |
| Launchers + Resume Rules | R15 / #691 | `launchers.py` | Implemented: aliases; claude and hermes `--resume`, pi `--session` (c0f5a943) |
| Agent Restore | R15 / #691 | `agent_restore.py`, `tide agents restore` | Implemented; called by the tmux post-restore hook (jgwill/gaia#89) |
| TypeScript Client + Contract | R16 | `packages/tide/`, `packages/tide-contract/` | `@miadi/tide` 0.6.1, `@miadi/tide-contract` 0.3.2 |
| Web Cockpit | R16 / #381 | `app/tide/`, `app/api/tide/*` | Served on 3335: domains, peek, steer, annotate, phone sheet |
| Tests | — | `runtime/tide-runtime/tests/` | **342 tests pass (run 2026-09-29)**; earlier: **200 tests** covering ECF, follow-up hardening, isolated state roots, workspace-snapshot/context demo path, desktop-window context fusion, user-service helpers, release gate, domain detection, and named session CLI |
| Release Gate | #326 | `tide_runtime/release_gate.py`, `tide doctor` | Implemented package/tmux/daemon/service/context/CLI smoke report |

---

## Spec Status

| Spec | File | Status |
|------|------|--------|
| Master Spec | `rispecs/tide-runtime/00-tide-runtime-master.spec.md` | Upgraded to v1.1 completion contract |
| Domain Detection | `rispecs/tide-runtime/01-domain-detection.spec.md` | Upgraded with tmux-only v1 substrate and relation fields |
| Context Engine | `rispecs/tide-runtime/02-context-engine.spec.md` | Upgraded with event model and write-integrity requirements |
| Session Store | `rispecs/tide-runtime/03-session-store.spec.md` | Upgraded with partial unique index and same-host Telegram boundary |
| Skill Contract | `rispecs/tide-runtime/04-skill-contract.spec.md` | Upgraded with versioning, proposal freedom, and audit policy |
| UI Surface | `rispecs/tide-runtime/05-ui-surface.spec.md` | Draft; authoritative R6a desktop UI direction |
| Daemon Lifecycle | `rispecs/tide-runtime/06-daemon-lifecycle.spec.md` | New draft |
| Mode And Safety | `rispecs/tide-runtime/07-mode-and-safety.spec.md` | New draft |
| Threat Model | `rispecs/tide-runtime/08-threat-model.spec.md` | New draft |
| Telegram Bridge | `rispecs/tide-runtime/09-telegram-bridge.spec.md` | New draft |
| Domain Relational Graph | `rispecs/tide-runtime/10-domain-relational-graph.spec.md` | New draft |
| Tmux Focus Tracking | `rispecs/tide-runtime/12-tmux-focus-tracking.spec.md` | New draft |
| ECF Prototype | `rispecs/tide-runtime/11-ecf-prototype.spec.md` | Implemented |
| Zellij Augmentation | `rispecs/tide-runtime/11-zellij-augmentation.spec.md` | Spike validated; scaffold partial |
| QMD Coverage 0.7.0 | `rispecs/tide-runtime/12-ironsilk-qmd-coverage-326.spec.md` | History (hnavig era) |
| TmuxAI Observe/Act | `rispecs/tide-runtime/13-tmuxai-observe-act-harness.spec.md` | Draft |
| Presence-First Studio | `rispecs/tide-runtime/14-presence-first-studio.spec.md` | Level A live |
| Agent Continuity | `rispecs/tide-runtime/15-agent-continuity.spec.md` | New, implemented (2026-09-29) |
| Steering Clients And Cockpit | `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md` | New, implemented (2026-09-29) |

---

## Decision Log

### Original Question Reconciliation

| # | Original question | Decision | Status |
|---|-------------------|----------|--------|
| OQ1 | Fork base: OpenClaw or Hermes-agent? | **PR #267 is neither fork.** It is a greenfield `tide` package implementing a Hermes-style skill manifest. | Decided/documented |
| OQ2 | Domain-detection signal priority? | Env > tmux name > git remote > path prefix > heuristic. | Implemented |
| OQ3 | Persistence across reboot? | Local SQLite + files under `~/.miadi/navigator` for v1; Redis/graph later. | Implemented basic |
| OQ4 | Permission scaffolding? | Observer default; active-controller human-enabled; approval/audit required. | Spec upgraded; code follow-up |
| OQ5 | Browser context observer? | Deferred post-v1. | Decided |
| OQ6 | NCP relationship? | Tide Runtime is a sibling context layer with future NCP event export. | Decided/documented |
| OQ7 | Fourth domain learning from three? | Explicit relational graph; v1 schema-compatible, v2 queryable. | Decided/documented |

### Implementation Decisions

| # | Question | Decision | Status |
|---|----------|----------|--------|
| D1 | Single binary or daemon+CLI? | Daemon + thin CLI client. | Implemented basic |
| D2 | Domain config format? | Flat YAML at `~/.miadi/navigator/domains.yml`. | Implemented basic |
| D3 | Session storage backend? | SQLite v1 at `~/.miadi/navigator/sessions.db`, Redis option in v2. | Implemented |
| D4 | Observer vs active-controller mode? | Config flag stored in `~/.miadi/navigator/config.yml`, toggled by human. | Implemented basic |
| D5 | Desktop vs Telegram priority? | Desktop overlay is R6a primary; Telegram is R6b walking surface. | Specified |
| D6 | Browser context collection? | Deferred. | Decided |
| D7 | Confidence thresholds? | >=40 display, >=50 observer focus, >=70 active focus, >=80 auto-action. | Implemented constants |

---

## Phase Exit Criteria

### Phase 0 — Spec Completion

- [x] Fork-base pivot documented
- [x] R6 split into R6a desktop and R6b Telegram
- [x] Daemon lifecycle spec added
- [x] Mode/safety spec added
- [x] Threat model added
- [x] Telegram bridge spec added
- [x] Relational graph spec added
- [ ] Code/config follow-up generated by Copilot from these specs

### Phase 1 — Minimum Useful Slice

- [x] `pip install -e runtime/tide-runtime` succeeds on a clean checkout
- [x] isolated branch demo path exists via `examples/demo-miadi-workspace.sh`
- [x] `tide detect --cwd ~/src/Miadi` returns a domain match
- [x] `tide focus miadi` in OBSERVER mode prints a terminal list when tmux exists
- [x] `tide context` reads from `~/.miadi/navigator/context/latest.json` (or isolated `MIADI_HOME`) after a snapshot-producing run
- [ ] `tide focus miadi` in OBSERVER mode gives a graceful no-tmux/no-context message when tmux is absent
- [x] `~/.miadi/navigator/domains.yml` is the single config source
- [x] **`tide ecf observe` enumerates open windows (wmctrl + /proc fallback)**
- [x] **`tide focus miadi --desktop` indexes existing Terminator/Konsole windows by domain**
- [x] **`tide scene activate <path>` creates/updates a workspace scene**
- [x] **`tide scene snapshot` freezes the current scene**
- [x] **`tide scene resume <name>` restores a scene**

### Phase 2 — Safe Always-On Controller

- [x] Versioned daemon socket envelope implemented (`miadi.tide.daemon.v2`)
- [ ] Socket and `~/.miadi/navigator` data permissions checked
- [x] User-level daemon service install/start/stop/status command exists
- [x] Atomic `latest.json` write implemented and tested
- [x] Active-controller mode TTL/downgrade policy implemented
- [x] `~/.miadi/navigator/audit/actions.ndjson` implemented
- [x] Unknown action types fail closed (`unknown_action`)

### Phase 3 — Interfaces

- [x] Web cockpit `/tide` reads daemon context through `@miadi/tide` (#381)
- [ ] Desktop overlay prototype reads daemon context
- [ ] Desktop overlay shows approval cards with exact command bytes
- [ ] Telegram bridge supports allowlisted `/resume`, `/sessions`, `/context`, `/proposals`, `/reject`
- [ ] Telegram token storage is outside repo config
- [ ] Remote approval remains disabled until threat model review

### Phase 4 — Relational Domain/Workspace

- [x] `domains.yml` parser accepts optional `direction` and `relations`
- [ ] `relation.list(domain)` exposed through daemon/skill
- [ ] Fourth domain learning scenario documented in UI and CLI examples
- [ ] NCP export path prototyped for session/action events

---

## Recommendations For Next Copilot Session

1. Validate and land the user-level daemon service path in #290: the
   `miadi-tide` package, `tide service install --now` (it enables the packaged
   units), status, and context freshness.
2. Build the first real desktop overlay in #291; the docs UI is a mock/prototype,
   not the running interaction surface.
3. Improve desktop-window domain identity in #292 so captured windows become
   mapped windows across symlinks, alternate roots, and terminal-title paths.
4. Reduce always-on polling cost in #293 before keeping the service at high
   frequency on large workstations.
5. Add a declarative workspace registry/launcher path in #294 so Tide Runtime can
   launch or resume known project layouts, not only observe already-open windows.
6. Add daemon lifecycle hardening: versioned request envelope, socket permission
   checks, single-instance PID handling, and structured errors.
7. Add audit logging for mode transitions and approval lifecycle events before
   expanding active-controller behavior.
8. Align `03-session-store.spec.md` schema with the implemented partial unique
   index and add a `session show`/rehydration detail path.
9. Add skill manifest versioning semantics and parity tests for one non-Claude
   Hermes-class caller path, even if the second caller is a fixture.
10. Keep Telegram same-host and single-user for v1; do not add remote bridge
   networking in this PR.
11. Do not broaden beyond tmux until the current tmux contract is measured and
   stable. Treat WezTerm + custom Lua as a concrete `jgwill/Miadi#294` adapter
   candidate for programmable workspace restore, while tmuxp/Zellij remain
   adjacent future substrate adapters.
12. Address Perplexity's remaining original-spec findings now that the blockers
   are named: context snapshot indexing/retention, timestamped channel events,
   enum/literal typing for status fields, `action_expired` surfaces, and prompt
   parsing noise guards.

---

## Addendum — herdr as second multiplexer (2026-07-18)

Recommendation 11 ("do not broaden beyond tmux") is superseded for the client
boundary: jgwill/Miadi#486 shipped `@miadi/tide-contract` + `@miadi/tide`
0.2.x with a `multiplexer: "tmux" | "herdr"` discriminator (absent ⇒ tmux, so
pre-0.2.0 payloads stay valid) and a herdr CLI transport, **live-verified
inside herdr 0.7.4** by the EP137 herdr-smoke lane (2026-07-16). Live facts
now encoded in the covenant: herdr pane ids are `w<N>:p<M>`, session-scoped
and monotonic (no compaction/reuse; stale ids fail loudly with
`pane_not_found`); `pane rename` sets the `label` field that label→id
resolution matches; `wait agent-status` hits print an event envelope. The
tmux runtime contract itself is unchanged — the broadening lives entirely in
the client/contract packages. Finishing work and cockpit reachability:
jgwill/Miadi#494. The cockpit app layer now reaches herdr: `/api/tide/herdr`
serves the inventory snapshot (always 200; `available: false` when herdr is
not running), and `/api/tide/steer` + `/api/tide/peek` accept
`multiplexer`/`paneLabel`, with the `/tide` UI rendering herdr panes grouped
by workspace and steering by durable label when one exists.

---

## Addendum — presence-first Studio + Python herdr client (2026-07-21)

Branch `ironsilk` (current main consolidated). The Studio's terminal surface is
being reworked toward **presence over geometry** — organizing by herdr detected
agents + lifecycle status rather than tmux pane geometry. Full direction in
[`14-presence-first-studio.spec.md`](./14-presence-first-studio.spec.md); a
viewable mockup lives at `14-presence-first-studio-mockup.html`.

- **Keystone shipped:** `tide_runtime/herdr.py` — a read-only Python herdr client
  (the Python sibling of `packages/tide/src/herdr.ts`, previously TS-only):
  `list_agents` parses herdr 0.7.0's `agent list`, degrades to `(False, [])` when
  herdr is absent, and orders agents presence-first (`sort_agents_by_urgency`:
  blocked → done → working → idle). Test-first (`tests/test_herdr.py`); suite
  221 green.
- **Live host runs herdr 0.7.0**, not 0.7.4 — the `agent list` / `agent wait`
  seam, no `api snapshot`; `done` surfaces via poll+diff (agent-addressed `wait`
  will not emit it).
- **Lifecycle gated:** pane/workspace create/close blocked
  (`lifecycle_authorized: false`) until closure-receipts; the Studio observes +
  steers + approves only.
- **Multiplexer parity:** recommended `MuxBackend` seam, herdr default, tmux
  fallback (not removed) — pending William's confirmation.
- **Package floor aligned:** root `@miadi/tide` / `@miadi/tide-contract` declared
  `workspace:*`; `packages/miadi/js` `@miadi/tide` pin lifted `^0.2.1` → `^0.3.0`.
- **Build path (staircase):** A observer rail (keystone done) → B project
  lifecycle → C daemon PresenceEngine / mission-control.

### Addendum (2026-07-21, later same day) — Level A landed live

- **Observer Presence Rail implemented and live-verified** (`tide studio`,
  v0.9.31, commits `feat(...) Observer Presence Rail` + `fix(...) Studio defect
  ledger`): `tui/presence_engine.py` (poll+diff, done-as-unread episodes,
  looking-is-acknowledgement — Studio-local, herdr has no ack verb) +
  `tui/presence_rail.py` (Shore skin ◆●◓◦∅, urgency bands, blocked-only pulse)
  wired into `tui/app.py` (3s poll worker, 15s backoff when herdr absent,
  single-fire transition toasts, `g` = go-to-whoever-needs-me, chrome tally).
  Suite **256 green** (25 presence tests + 10 ledger pilot tests).
- **Studio defect ledger cleared the same session** (11/11, live-verified in a
  tmux lab with an independent tester lane): mount focus + visible focus +
  `e/f/w` jumps (directory descent was never broken — focus was invisible),
  StatusBar long-cwd collapse, `flat=True` button-label loss, scrollable help,
  keyboard resize, observer-mode session honesty (`recorded (observer — no
  terminal)`, never `active`; elevation path stays human-only).
- **Steering layer landed (Slice A, second half).** The Studio center now swaps
  from the file preview to a **Focus Pane** on agent selection: the focused
  agent's newest-first **events** ring, its live read-only pane **tail**, and a
  controller-gated **steer card** (`⏎` approve · `e` edit · `x` reject · `s`
  send… · `⌫` dismiss). Backed by an additive `herdr.py` write seam
  (`send_line` type-then-Enter, `read_pane` tail) that leaves the covenant
  fixtures untouched; observer mode is disabled-with-truth (human-only), and
  `dismiss` is a rail-local blocked-claim acknowledgement (glyph stays `◆`).
  Suite **306 green** (7 steering tests + focus-pane/event-log/dismiss substrate
  from the same wave).
- Textual renders frames to **stderr by design** (`linux_driver.py` →
  `sys.__stderr__`) — documented in the studio docstring; don't redirect stderr
  when driving the TUI.

---

## Addendum — cockpit, steer gate, annotate, agent continuity (2026-07-25 to 2026-09-29)

Each line names the commits it was read from.

- **Steer funnel.** `/api/tide/steer` requires the writer tier in every environment (route
  header, Ref #559). An authenticated person reaches the send as `humanConsentSteerGate`
  (6b907b96, 2026-08-02). A named person on the tailnet is admitted as a writer by the steer
  and annotate-deliver routes (`isTrustedTailnetRequest` in both).
- **Health.** The cockpit stopped reporting green over a dead daemon (dca857ad), and a
  terminals call killed at 8 s is no longer shown as gone (78b52c1f).
- **Snapshot index bounded.** It had reached 4.2 GiB (ea3a2971); `context_engine.py` now keeps
  7 days (`TIDE_INDEX_KEEP_DAYS`) and at least 200 rows.
- **Cockpit (#381).** Pane session/window titles (da933dea), find across unknown-domain panes
  (a335a179), the open pane in the URL (81a73e4e), a phone sheet that drags (0db099c7),
  multi-line steer messages flattened (82104407), a peek cut off by a server restart asked
  again (43439463).
- **Annotate.** The cockpit annotates an agent's last reply and delivers the review to its pane
  (2171cb93, jgwill/gaia#80); `@miadi/tide` 0.5.0 uses `@miadi/annotate-core` (f9face9e, #683);
  marks are read where `plannotator-tui` wrote them (2c53b3a4, #686). Per-person permissions
  `tide_annotate`, `tide_deliver`, `tide_submit` (`lib/tide-annotate-access.ts`; db7dafcb,
  182d0411, #647).
- **Agent continuity (#691).** ffdcfa90 (in tag v0.9.35): the daemon's pid check accepts only a
  process whose `Tgid` is its pid, each terminal carries its agent, and `tide agents
  list/restore` exist. c0f5a943 (0.9.36): per-kind resume for hermes and pi. Spec 15.
- **Publishing.** From gaia, build as mia and upload as jgi (`RELEASE.md`, 60a817cc).

### Recommendations status (2026-09-29)

- 1 (user service): `tide-runtime.service` is active on gaia and `Linger=yes` for mia (checked
  2026-09-29).
- 6 (daemon hardening): `daemon.py` has the `miadi.tide.daemon.v2` envelope, `unknown_action`
  errors, the stale-pid check, and sets the socket to 0600 and its folder to 0700.
- 7 (audit): `cli.py` and `daemon.py` call `audit.py` for mode transitions, `approval_queue.py`
  for the proposal lifecycle, `daemon.py` for daemon events.
- 11 (tmux only): superseded by herdr in the client and the Studio.

## Known Gaps / Future Work

- `@miadi/tide-contract` 0.3.2 declares `TerminalContext.agent`, `window_index`, `pane_index`
  (runtime 0.9.35+), published 2026-09-29. The cockpit does not show a pane's agent yet.

- Desktop overlay implementation not started.
- Telegram bridge implementation not started.
- Relation graph is specified but not implemented.
- NCP export adapter is future work.
- BrowserCollector intentionally deferred.
- EditorCollector API exists but implementation remains future work.
- Supervisor templates for systemd/launchd not yet written.
- Threat model needs review before active-controller is described as production-safe.
