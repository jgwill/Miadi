# Tide Stack Inventory — what we have, end to end

**Date:** 2026-05-30 · **Status:** current snapshot · **Supersedes the "Tide reality" of the 2026-04-29 review**

> The original `01`–`06` files in this folder are a **2026-04-29 recommendation set** for the
> `.mia/multiverse-context-spec.md` draft (terminology, schemas, A2A/IA2A reconciliation, parity
> matrix). They remain valid as *spec-evolution proposals* but predate the entire `@miadi/tide`
> package, the daemon Unix-socket transport, and the `/api/tide/*` route family landed 2026‑05‑29.
> **This file is the authoritative inventory of the Tide stack as it actually exists today.**

---

## 0. One sentence

**Tide** is the operator cockpit for working across many terminals and repos: a Python runtime
(`ironsilk`, CLI `tide`) that detects which *domain* each tmux pane belongs to and serves a live
context snapshot, fronted by a typed TypeScript client (`@miadi/tide`) that Miadi's web layer
talks to through `/api/tide/*` routes and a live page.

---

## 1. Naming — read this first (it is the #1 source of confusion)

One thing, many names, mid-migration:

| Name | What it is | Status |
| --- | --- | --- |
| **`tide`** | The canonical **CLI entry point** | Current contract |
| **`ironsilk`** | The **PyPI package codename** during refactor | Transitional |
| **`hermes-navigator`** | The **original runtime name** (deprecated on PyPI) | Legacy |
| **`hermes_navigator`** | The **Python import/module path** | Migration debt (unchanged on purpose) |
| **`hnavig`** | Old CLI alias | Deleted (not published as a console alias) |
| **`@miadi/tide`** | The **TypeScript client package** | Current |
| **`~/.hermes`** | Default **state root** | Migration debt → likely `~/.miadi`/`~/.ironsilk` |
| **`.miadi/tide.yaml`** | **Workspace/project config** filename | Current contract |

Two unsettled decisions are genuinely the owner's (not the code's): the durable **product/package
name** and the durable **state-root**. Everything else in the stack is determined.

---

## 2. Layer map (the whole stack)

```
┌─ Python runtime  ironsilk 0.9.14 · CLI `tide` · /usr/local/src/ironsilk/runtime/tide-runtime
│    domain_detector(R1) · context_engine(R2) · focus(R4) · approval_queue(R5)
│    session_store(R7) · daemon · service · scene/workspace · telegram_bridge(R9)
│    zellij_bridge · tmux_session · terminal_{registry,checkpoint,steer,send,inventory}
│    desktop_{observer,focus} · operator_report · audit · doctor/release_gate
│         │
│         ├── CLI  `tide … --format json`   (one-shot, stable plumbing contract)
│         └── Daemon  Unix socket  hermes.navigator.daemon.v1  (get_context | ping | detect)
│                                                              │
├─ TypeScript client  @miadi/tide · packages/tide ────────────┘
│    transport-aware boundary: socket (auto) → CLI fallback
│    verbs: getContext · peek · steerProposal · send
│    diagnostics: pingDaemon · describeTransport
│    errors: TideError · TideDaemonError   · types: ContextSnapshot, TerminalContext (conf 0–100 int)
│         │
├─ Next.js API routes  app/api/tide/* ────────────────────────┘
│    GET  /api/tide/context   → getContext()
│    GET  /api/tide/peek      → peek(pane, lines)
│    POST /api/tide/steer     → steerProposal() | send()  (execute flag = guarded send)
│    GET  /api/tide/health    → describeTransport() + pingDaemon()  (selected vs effective transport)
│         │
└─ Web UI  app/docs/miadi-agent/* ────────────────────────────┘
     tide-live   — LIVE data: panes grouped by domain, peek scrollback, steer w/ proposal→confirm gate
     navigator   — STRUCTURED mock (Medicine-Wheel domain map, sessions, approval cards) fed by _data.ts
     (convergence target: render LIVE tide data through the navigator structure)
```

---

## 3. Python runtime — `ironsilk` / `tide`

**Location:** `/usr/local/src/ironsilk/runtime/tide-runtime/` · **Version:** `ironsilk 0.9.14` ·
**Import path:** `hermes_navigator` (27 modules) · **Issue:** jgwill/Miadi#265

### Capabilities (RISE-spec requirement IDs)

| Req | Capability | Module |
| --- | --- | --- |
| R1 | **Domain detection** — which domain a pane belongs to, via a priority signal chain (env var → tmux name → git remote → path prefix → heuristic) with a confidence score | `domain_detector.py` |
| R2 | **Context engine** — always-on collector building a queryable snapshot of all terminal activity, domain-scoped | `context_engine.py` |
| R4 | **Terminal focus** — list / switch tmux focus to a domain's terminal group (+ desktop window focus) | `focus.py`, `desktop_focus.py` |
| R5 | **Approval queue** — proposed terminal actions flow through review before execution | `approval_queue.py` |
| R7 | **Session store** — named, persistent, resumable sessions (SQLite) | `session_store.py`, `tmux_session.py` |
| R8 | **Skill interface** — packaged as a Hermes skill, callable by any Hermes-class agent | `skills/` |
| R9 | **Telegram bridge** — session continuity / walking-resume (proposed surface) | `telegram_bridge.py` |
| — | **Operator cockpit** — peek / attach / registry / checkpoint / steer-proposal / guarded send | `terminal_*.py`, `operator_report.py` |
| — | **Scene/Workspace** — named resumable layout spec (`scene` retiring → `workspace`) | `scene.py` |
| — | **Daemon + user service**, **doctor/release gate**, **audit log**, **mode** (observer/controller) | `daemon.py`, `service.py`, `release_gate.py`, `audit.py` |

### CLI surface (`tide`)

`tide detect` · `tide focus <domain> [--desktop] [--activate]` · `tide context [--domain] [--since] [--format json]`
· `tide operator {terminals,peek,attach,registry,checkpoint,steer-proposal,send}` ·
`tide session {new,attach,create,resume,list,archive}` · `tide daemon` · `tide service {install,status,restart,stop,uninstall}`
· `tide doctor [--release-target] [--strict] [--require-daemon]` · `tide mode {observer,controller}` · `tide scene activate`.

**Safety model:** `observer` (default, read-only) vs `controller`. `focus`/`prepare`/`peek`/`steer-proposal`
are safe; `attach --run` / `send --run` require controller mode + an interactive local TTY. Action classes:
`observe` / `focus` / `prepare` (observer-allowed) vs `execute` (controller-only, approval-gated).

### Daemon protocol — `hermes.navigator.daemon.v1`

Newline-delimited JSON over a Unix domain socket. Request
`{contract_version, request_id, action, payload}` → `{contract_version, request_id, ok, data}` or
`{ok:false, error:{code,message,retryable}}`. **Socket actions: `get_context`, `ping`, `detect` only**
(the operator mutation verbs are *not* on the socket — they stay CLI). Backward-compatible with the old
minimal `{"action": "..."}` shape. Single-instance PID guard; 64 KiB request cap.

---

## 4. TypeScript client — `@miadi/tide`

**Location:** `packages/tide/` · **Version:** `0.1.0` (private, source-entry) · **Issue:** jgwill/Miadi#372

The **single place Miadi talks to `tide`** — it replaced the per-route
`exec("/home/jgi/anaconda3/bin/tide …")` calls.

- **`src/types.ts`** — `ContextSnapshot`, `TerminalContext` (⚠ `domain_confidence` is a **0–100 int**, not a
  0–1 float; thresholds 40 display / 50 observer-focus / 70 controller-focus / 80 auto-action),
  `WindowEvent`, `TidePeekResult`, `TideSteerResult`, `TideSendResult`.
- **`src/client.ts`** — `resolveTideBin` (`TIDE_BIN` → `which tide` → legacy `/home/jgi/anaconda3/bin/tide`),
  `runTideJson` (`execFile` arg-arrays, **no shell** → no injection surface), verbs
  `getContext` / `peek` / `steerProposal` / `send`, diagnostics `pingDaemon` / `describeTransport`, `TideError`.
- **`src/socket.ts`** — daemon transport: `resolveSocketPath` (`TIDE_SOCKET` →
  `${HNAVIG_HOME|HERMES_HOME|~/.miadi/navigator}/daemon.sock`), `isSocketAvailable`, `daemonRequest`,
  `TideDaemonError`.
- **Transport selection:** `getContext()` is `auto` — daemon socket when up, CLI fallback on absence **or**
  daemon error; `socket` (daemon-only, throws) / `cli` (forced) modes available. `peek`/`steerProposal`/`send`
  are **CLI-only** (no daemon action). Verb signatures are the stable surface; only the transport beneath moves.
- **App wiring:** consumed as **source** via the `tsconfig.json` path alias `"@miadi/tide" →
  "./packages/tide/src/index.ts"` (same pattern as `@miadi/a2a-contracts`) — no `pnpm install`, no lockfile churn.
- **Tests:** `test/socket-transport.test.ts` — 8 tests, fake Unix-socket daemon + fake `tide` binary
  (no live daemon, no live `tide` required); per-user `mktemp` outDir so the suite is cross-user-safe.

---

## 5. Next.js API routes — `app/api/tide/*`

| Route | Method | Verb | Notes |
| --- | --- | --- | --- |
| `/api/tide/context` | GET | `getContext()` | full live snapshot (socket→CLI auto) |
| `/api/tide/peek` | GET `?pane=&lines=` | `peek()` | numeric pane only; `lines` clamped 1–200 |
| `/api/tide/steer` | POST `{pane,message,execute?}` | `steerProposal()` / `send()` | proposal by default; `execute:true` = guarded send; message ≤2000 chars |
| `/api/tide/health` | GET | `describeTransport()` + `pingDaemon()` | `force-dynamic`; reports **selected vs effective** transport, socket path/availability, daemon ping ok/error, cli fallback posture |

`/api/tide/health` is the cockpit's "before you act" surface: a Hermes/Ava/Miadi session sees *which
transport is live and whether the daemon answers* before it reads context or proposes a steer — the `auto`
fallback becomes observable, not silent.

---

## 6. Web UI — `app/docs/miadi-agent/*`

- **`tide-live/`** — the **live** surface: real-time pane listing grouped by domain, peek scrollback,
  steer-agent with a proposal-then-confirm gate. Components in `components/tide/`
  (`DomainBadge`, `PaneCard`/`DomainGroup`, `PaneInspector`).
- **`navigator/`** — the **structured mock**: Medicine-Wheel domain map, session sidebar, approval cards,
  hierarchical tree — currently fed by hardcoded `_data.ts`.
- **Convergence target (Decision B):** render the **live** `tide` data *through* the `navigator`
  structure. Highest-impact move first: drift / "what changed" (▲ new / ~ moved / fade-out), then the
  "Unknown → Unattached terminals" triage queue with a "Detect / assign domain" write-back action.

---

## 7. Foundations & specs (the grounding)

- **`foundations/terminal-workspace-orchestration/`** — research packet (2026-05-29, Research Diamond,
  4 lanes: HCI · terminal-persistence · observability · integration). Resolves the vocabulary and sets
  three decisions:
  - **Decision A — Model & naming.** Canonical hierarchy
    `domain → project → workspace(profile) → session → pane`; `snapshot` is a *view*, not an entity.
    Retire `scene` → `workspace` on a SemVer schedule (alias now dual-emits `scene_id`+`workspace_id`).
    Confidence scale is **0–100 int**.
  - **Decision B — Web UI.** Converge `tide-live` (live data) with `navigator` (structure).
  - **Decision C — Package & transport.** `@miadi/tide` with daemon UDS → CLI fallback; schema-first
    contract as the next layer.
  - **`branch-1-operator-cockpit.plan.md`** — the executed plan (Slice 1 typed client ✅, Slice 2 daemon
    socket ✅, Slice 3 `/api/tide/health` ✅).
- **`rispecs/tide-runtime/00-tide-runtime-master.spec.md`** — v1 multi-domain focus contract (this repo).
- Full RISE spec family (`01`–`10`: domain detection, context engine, session store, skill contract,
  UI surface, daemon lifecycle, mode & safety, threat model, telegram bridge, domain relational graph)
  lives in the **runtime** repo under its own `rispecs/tide-runtime/`.

---

## 8. Related issues — the maturation tree

The Tide work is now planned as an **issue tree** on `jgwill/Miadi`: one Epic, seven Feature issues,
three Phase-delegation issues (agent-pickup units). Each issue's `## Related` section points back to
*this* inventory and the spec area it advances — the relationship is bidirectional.

**Prior threads (the foundation that already landed):**

| Issue | Title |
| --- | --- |
| jgwill/Miadi#265 | Specify Tide Runtime v1: Multiverse Focus Contract |
| jgwill/Miadi#344 | hnavig 0.9.0 user experience expectations |
| jgwill/Miadi#359 | Ironsilk Python Package naming and CLI |
| jgwill/Miadi#371 | Branch 1 — consolidate tide routes to typed boundary |
| jgwill/Miadi#372 | typed client package for hermes-navigator boundary |
| jgwill/Miadi#373 | foundations: operator cockpit — Branch 1 design + intent |
| jgwill/Miadi#374 | daemon Unix-socket transport with CLI fallback (Slice 2) |
| jgwill/Miadi#376 | refresh deep-dive inventory + wire health + fn_tide.sh + ironsilk docs |

**The maturation tree (Epic → Features → Phases):**

| Issue | Title | Advances (spec / foundation area) |
| --- | --- | --- |
| **#377** | **Epic — Tide operator-cockpit maturation** | this inventory (07) · `foundations/terminal-workspace-orchestration/synthesis.md` |
| #378 | F1 — `@miadi/tide-contract`: schema-first contract | Decision C · 07 §9.1 · `runtime-integration-and-api-evolution.md` |
| #379 | F2 — Daemon parity for operator verbs | Decision C · 07 §3 (daemon protocol) · 07 §9.2 |
| #380 | F3 — `@miadi/tide` as workspace dep + dist build | Decision C · 07 §9.3 |
| #381 | F4 — Tide cockpit page: promote, stabilize, enrich | Decision B · `05-ui-surface.spec` · 07 §6 |
| #382 | F5 — Manual terminal → domain assignment | R1 domain detection · Decision B (unattached triage) · 07 §6 |
| #383 | F6 — State-root `~/.miadi` finish | `paths.py:get_config_dir` · naming table (07 §1) |
| #384 | F7 — Expand `/api/tide` surface + `@miadi/tide` + `fn_tide.sh` | 07 §5 (routes) · 07 §9 · `named-sessions-first-class-surface.proposal.md` |
| #385 | P1 — Foundation & Surface (advances F6, F7, F1) | unblocks the tree |
| #386 | P2 — Runtime & Build parity (advances F2, F3) | blockedBy P1 |
| #387 | P3 — Operator Experience (advances F4, F5) | blockedBy P1 |

---

## 9. What's done vs next

**Done:** typed client boundary · daemon UDS transport with CLI fallback · `/api/tide/health` ·
cross-user-safe tests · live `tide-live` page · foundations packet + executed branch-1 plan.

**Scaffolded (first-part landing, the maturation tree's starter beads):**
- `packages/tide-contract/` (`@miadi/tide-contract` v0.1.0 — `schema/tide-api.schema.json` + `src/index.ts`) → **F1 #378**
- `app/api/tide/terminals` + `app/api/tide/detect` read routes · `fn_tide.sh` wrappers → **F7 #384**
- cockpit promoted to `app/tide/page.tsx` with drift (▲ new / ~ moved / fade-out) + `TransportBadge`;
  doc page at `app/docs/miadi-agent/tide` → **F4 #381**

**Next (the open work, mapped to the tree):**
1. **Schema-first codegen** — `tide-api.schema.json` → generated `types.ts`; CI fails on drift → **F1 #378**.
2. **Daemon actions for operator verbs** — expose `peek`/`steer`/`send` on the socket behind the
   unchanged verb signatures → **F2 #379**.
3. **Workspace dep + dist build** — replace the tsconfig alias with `@miadi/tide: workspace:*` → **F3 #380**.
4. **Manual domain assignment** — `domains.yml`/registry write-back + UI "Detect / assign" → **F5 #382**.
5. **State-root finish** — retire `~/.hermes` docs + `HERMES_HOME`/`HNAVIG_HOME` debt to `MIADI_*`-first → **F6 #383**.
6. **Widen the surface** — `sessions`/`mode`/`checkpoint`/`registry` routes + wrappers → **F7 #384**.

## Update 2026-11-25

The tide paths this file names for the binary (jgi's anaconda, a private venv) are gone. Tide is
installed only by the `miadi-tide` package (jgwill/miadi-orchestration-kit, `packages/miadi/deb`):
`/usr/bin/tide` over its own venv, with the daemon and store-prune units it ships, turned on by
`tide service install --now`. `@miadi/tide` resolves `TIDE_BIN`, then `/usr/bin/tide`, then the
PATH. A new ironsilk reaches a host only through a new `miadi-tide`. The record is thread PT1 of
`miadi-chronicle:1000` and jgwill/Miadi#1081.
