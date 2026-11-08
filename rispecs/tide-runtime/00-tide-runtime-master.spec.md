# Tide Runtime v1 — Master RISE Spec
<!-- Ref: jgwill/Miadi#265; jgwill/Miadi#401; PR: jgwill/Miadi#267 -->

**Version:** 1.2
**Last Updated:** 2026-09-29 (naming, state root, specs 15-16; sources cited inline)
**Status:** Draft / completion contract
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Framework:** RISE (Reverse-engineer → Intent-extract → Specify → Export)
**Date:** 2026-04-29

---

## Naming And State-Root Notice

`Tide Runtime` is the current runtime/spec label for this surface. Earlier Hermes-derived naming is migration history only.
The repository runtime path is `runtime/tide-runtime/`. The package is
published on PyPI as `ironsilk` (https://pypi.org/project/ironsilk/). Its
command is `tide` and its import path is `tide_runtime` (`pyproject.toml`).
The naming decision is tracked in jgwill/Miadi#359 (open). Commit b05050b9
(2026-05-26) changed the distribution name in `pyproject.toml` from
`hermes-navigator` 0.9.1 to `ironsilk` 0.9.4.

| Identifier | Classification | Decision Surface |
| --- | --- | --- |
| `runtime/tide-runtime` | Current contract | repository path/package layout |
| `ironsilk` | Current release name | PyPI distribution name |
| `hermes-navigator` | Previous name | distribution name in `pyproject.toml` before b05050b9 |
| `tide` CLI | Current contract | canonical console entry point |
| `hnavig` CLI | Removed | `pyproject.toml` declares only `tide` |
| `runtime/hermes-navigator` | Migrated legacy name | historical repository path |
| `tide_runtime` | Migration debt | Python import path; the durable product name will replace it |
| `MIADI_HOME` | Current contract | state-root override |
| `~/.miadi/navigator` | Current contract | default state root |
| `.miadi/tide.yaml` | Current contract | workspace/project config filename |
| `tide-runtime.service` | Current contract | systemd user unit name |
| `@miadi/tide`, `@miadi/tide-contract` | Current contract | TypeScript client and shared schema (spec 16) |

The organizing taxonomy is now:

```text
domain -> workspace/project -> session -> terminal/window/pane
```

`Domain` is the general context bucket. `Project` or `workspace` is a concrete
repo/path/config inside a domain. Historical `universe` terminology is reserved
for narrative-domain frameworks outside this Tide Runtime surface and must not be
used for Tide Runtime organization, flags, examples, or new JSON contracts.

The state root is `MIADI_HOME` when set, else `~/.miadi/navigator` (`tide_runtime/paths.py`,
added in commit dbdfa462, 2026-06-05, jgwill/Miadi#401). `paths.py` reads no other variable.

---

## Core Creative Intent

Tide Runtime enables William to **create a legible, navigable domain/workspace** — transforming 120 terminals across 3 active development domains from an environment where intelligence is buried into one where context surfaces instantly, enabling him to move between creative spaces with the same ease as walking between rooms.

The system exists not to fix fragmentation, but to **create the experience of cohesion**: every terminal, editor buffer, and session becomes a knowable node in a visible landscape.

The deeper completion target is relational: the fourth domain should be able
to learn from the prior three. Tide Runtime therefore treats domains as
relation-bearing entities, not only as independent terminal buckets.

---

## Provenance For This Upgrade

This version incorporates:

- `runtime/tide-runtime/` implementation in PR
  [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
- `.mia/domain/workspace-context-spec.md` original structured prompt
- `.mia/domain/workspace-context--deep-search--report--perplexity--2604291402--28ec34ab-0855-4d51-b381-011b6e34253e.md`
- `.mia/260429191911.claude-pr-267-review-01.txt`
- `.mia/jgwill-Miadi-267-PR--Survey-on_Terminal_Management_Solutions.md`
- `.mia/2604291951--miadi-pr-267_rispecs_hermes-navigator_______Produc.perplexity.md`
- `llms/llms-rise-framework.txt`

---

## RISE Analysis

### R — Reverse-engineer Current Reality

**Factual baseline:**
- 3 active development domains (Miadi, Aureon, Medicine Wheel)
- ~120 active terminals across ~50-60 tmux windows
- Context reconstruction overhead: 5-15 minutes per context switch between domains
- Current tools: tmux, git, manual naming conventions (partially followed)
- Surveyed building blocks: tmux/tmuxp/Tmuxinator, WezTerm workspaces, Kitty
  sessions, Tabby profiles, iTerm2/tmux integration, and terminal-native agents
  such as Aider, OpenCode, Goose, ShellGPT, and Open Interpreter
- Mobile continuity: Telegram is available but currently disconnected from desktop state
- No systematic cross-terminal domain tagging exists

**Intelligence that exists but is not legible:**
- tmux pane working directories carry domain identity
- git remote URLs encode domain ownership
- Shell env vars can encode context when set
- tmux session/window names carry partial context when conventions hold

**Cost of current reality:**
- Re-reading open terminals to reconstruct "where am I" per domain
- Losing mobile-to-desktop continuity: walk-away breaks context thread
- No way to ask "what was happening in the Miadi domain 30 minutes ago"

### I — Intent-extract

**What William wants to CREATE, not solve:**

1. **Instant orientation** — ability to say "Hermes, show me the Miadi domain" and get a legible map of current state
2. **Continuous context** — background process that knows where everything is, so William never reconstructs from scratch
3. **Session continuity across channels** — start a thought on desktop, pick it up via Telegram while walking, return to desktop seamlessly
4. **Minimal footprint active control** — propose, review, approve terminal actions without leaving the conversation
5. **Skill-composable architecture** — Tide Runtime as a reusable skill in the broader Hermes ecosystem
6. **Relational domain/workspace learning** — a fourth domain can query what it should inherit, mirror, diverge from, or review across the first three

### S — Specify

See sections below.

### E — Export

All specs exportable as:
- Skill manifests (YAML) at `skills/navigator.skill.yml`
- Python utility at `runtime/tide-runtime/`
- RISE spec files at `rispecs/tide-runtime/`
- NCP-aligned event exports in a future relation/story layer; NCP is a sibling
  narrative protocol, not a dependency for core terminal functions

---

## Structural Tension Analysis

| # | Current Reality | Desired Outcome | Natural Progression |
|---|-----------------|-----------------|---------------------|
| T1 | 120 terminals with no systematic domain labeling | Every terminal has a known domain identity with confidence score | Domain detection runs continuously; confidence degrades gracefully to heuristics |
| T2 | Context reconstruction costs 5-15 min per context switch | Domain context surfaces in under 5 seconds on demand | Always-on collector maintains rolling context; query, don't reconstruct |
| T3 | Desktop and Telegram are disconnected channels | Same named session reachable from desk overlay and Telegram with `/resume` | Session store persists cross-channel state; continuation_payload is channel-neutral |
| T4 | Active control requires leaving the agent conversation | Proposed actions appear in an approval UI; one approval keystroke executes | ApprovalQueue bridges agent intent and terminal execution safely |
| T5 | Domains are currently modeled as silos | Domain relations are queryable and can seed parity work | `domains.yml` records optional relations; later graph queries surface lessons |
| T6 | Runtime substrate choice drifted from original question | PR #267 is an honest greenfield Tide Runtime package, not a Hermes/OpenClaw fork | Fork-base decision is documented; skill/runtime integration remains explicit |

---

## Desired Outcome Definition

By the end of Phase 3, William can:

1. Open any terminal and within 5 seconds know which domain it belongs to (confidence ≥ 70%)
2. Ask Hermes (desktop or Telegram) for the current state of any domain and receive a structured, time-stamped context snapshot
3. Switch desktop focus to a domain's terminal group with a single command
4. Propose a terminal action, review it in a minimal UI, and approve it without leaving the agent conversation
5. Start a session named "aureon-refactor-2025", step away from the desk, and `/resume aureon-refactor-2025` in Telegram to continue exactly where they left off
6. Install `tide` and have the above working with a single `domains.yml` config file
7. Define a fourth domain in `domains.yml` with `learns_from` relations and ask Tide Runtime which prior sessions/specs should seed it

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                     HERMES NAVIGATOR v1                             │
│                    Domain/Workspace Context Layer                         │
└─────────────────────────────────────────────────────────────────────┘

  Environment Sources
  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
  │  HERMES_ │ │  tmux    │ │  git     │ │  path    │
  │  DOMAIN  │ │  panes   │ │  remotes │ │  prefix  │
  │  env var │ │  names   │ │  URLs    │ │  match   │
  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘
       └─────────────┴─────────────┴─────────────┘
                           │
                    ┌──────▼──────┐
                    │  Domain   │◄── domains.yml
                    │  Detector   │     (R1)
                    └──────┬──────┘
                           │ DomainMatch[]
                    ┌──────▼──────┐
                    │  Context    │◄── tmux pane polling
                    │  Engine     │     (R2)
                    └──────┬──────┘
                           │ ContextSnapshot
              ┌────────────┼────────────┐
              │            │            │
       ┌──────▼──────┐ ┌───▼──────┐ ┌──▼──────────┐
       │  Session    │ │ Approval │ │  Domain   │
       │  Store      │ │ Queue    │ │  Focus      │
       │  (R7/SQLite)│ │  (R5)    │ │  (R4/libt.) │
       └──────┬──────┘ └───┬──────┘ └──────┬──────┘
              │            │               │
       ┌──────▼────────────▼───────────────▼──────┐
       │              Action Layer                 │
       │         (skill dispatch / routing)        │
       └──────────────┬────────────┬──────────────┘
                      │            │
              ┌───────▼───┐  ┌─────▼──────┐
              │  Desktop  │  │  Telegram  │
              │  Overlay  │  │  Channel   │
              │  (R6a)    │  │  (R6b)     │
              └───────────┘  └────────────┘
```

R6a and R6b are separate surfaces. Telegram is not a substitute for the
at-keyboard desktop overlay.

Tide Runtime also owns an optional relational plane:

```text
domains.yml relations -> Domain Relational Graph (R10)
                         -> parity/learning queries
                         -> optional NCP event export
```

This plane is schema-compatible in v1 and queryable in v2.

---

## Implementation Phases

### Phase 0 — Spec Completion For Merge
**Goal:** The implemented slice has a complete, honest contract.

| Requirement | Component | File |
|-------------|-----------|------|
| R6a | Desktop UI surface | `05-ui-surface.spec.md` |
| R9 | Daemon lifecycle | `06-daemon-lifecycle.spec.md` |
| R3/R5 | Mode and safety | `07-mode-and-safety.spec.md` |
| — | Threat model | `08-threat-model.spec.md` |
| R6b | Telegram bridge | `09-telegram-bridge.spec.md` |
| R10 | Domain relational graph | `10-domain-relational-graph.spec.md` |

**Exit criteria:**
- Fork-base pivot is documented as greenfield `tide` package + Hermes skill manifest
- Desktop overlay and Telegram are split into R6a/R6b
- Active-controller mode has state-machine, audit, and threat-model coverage
- The relational graph is named and schema-compatible for v1

### Phase 1 — Minimum Useful Slice (R1 + R4)
**Goal:** William can run `tide detect` and `tide focus <domain>` today.

| Requirement | Component | File |
|-------------|-----------|------|
| R1 | Domain Detector | `domain_detector.py` |
| R4 | Domain Focus | `focus.py` |
| — | CLI | `cli.py` |
| — | Models | `models.py` |
| — | Config | `config.py` |

**Exit criteria:**
- `tide detect --cwd ~/src/Miadi` returns `miadi (confidence: PATH_PREFIX/70)`
- `tide focus miadi` in OBSERVER mode prints terminal list
- `domains.yml` is the single config source

### Phase 2 — Context Engine + Approval UI (R2 + R5)
**Goal:** Always-on context; proposed actions flow through approval.

| Requirement | Component | File |
|-------------|-----------|------|
| R2 | Context Engine (TerminalCollector) | `context_engine.py` |
| R5 | Approval Queue | `approval_queue.py` |
| R3 | Mode gating (observer/controller) | `config.py`, `cli.py` |
| — | Daemon | `daemon.py` |
| R9 | Daemon lifecycle contract | `06-daemon-lifecycle.spec.md` |
| — | Threat model | `08-threat-model.spec.md` |

**Exit criteria:**
- `tide daemon` runs and writes `~/.hermes/context/latest.json`
- `tide context --domain miadi` returns terminal list with recent commands
- `tide mode controller` activates action gating
- A proposed action appears in approval queue before executing

### Phase 3 — Telegram + Session Continuity (R6 + R7)
**Goal:** `/resume <name>` works from Telegram, while desktop overlay remains
the primary at-keyboard interface.

| Requirement | Component | File |
|-------------|-----------|------|
| R7 | Session Store | `session_store.py` |
| R6a | Desktop overlay | Tauri/Electron/HTML shell over daemon socket |
| R6b | Telegram interface | `telegram_bridge.py` (Phase 3) |
| — | Cross-channel session continuity | Session Store + launch-contract |

**Exit criteria:**
- `tide session create aureon-refactor` creates a named session
- `tide session resume aureon-refactor` reloads context
- Telegram `/resume aureon-refactor` reaches the same session store
- Desktop overlay can show the same session and approval queue through daemon socket

### Phase 4 — Relational Domain/Workspace (R10)
**Goal:** Domain 4 can learn from domains 1-3 through configured relations
and later queryable graph memory.

| Requirement | Component | File |
|-------------|-----------|------|
| R10 | Domain relation schema | `10-domain-relational-graph.spec.md` |
| — | NCP export adapter | Future |

**Exit criteria:**
- `domains.yml` accepts `direction` and `relations`
- `relation.list(domain)` returns configured relations
- NCP export maps approved actions, rejected proposals, and session milestones
  to narrative events without becoming a dependency for core terminal commands

---

## Decision Log

### Original Question Reconciliation

| # | Original question | Decision | Rationale |
|---|-------------------|----------|-----------|
| OQ1 | Fork OpenClaw or Hermes-agent? | **Neither in PR #267.** Ship a greenfield Python `tide` package that implements a Hermes-style skill manifest and can later be consumed by Hermes/OpenClaw-class runtimes. | The minimum useful slice is environment context, not a runtime fork. This preserves the Miadi runtime boundary at `runtime/hermes-agent` and keeps Tide Runtime replaceable. |
| OQ2 | Detection signal priority? | Explicit env, tmux name, git remote, path prefix, heuristic. | Highest-authority signal wins; graceful degradation remains useful. |
| OQ3 | Persistence backend? | SQLite + files under `~/.hermes` for v1; Redis/graph storage later. | Zero infrastructure for local host; additive multi-host path. |
| OQ4 | Permission scaffolding? | Observer by default; active-controller human-enabled; per-action approval and audit. | Prevents agents from silently converting context into execution. |
| OQ5 | Browser observer? | Deferred. | Terminal/tmux context provides the highest first return; browser integration is fragile. |
| OQ6 | NCP 9.1 relationship? | Tide Runtime is a sibling operating-level context layer that may export NCP-aligned events. | NCP should enrich narrative memory without blocking terminal primitives. |
| OQ7 | Fourth domain learning from three? | Explicit relational graph, schema-compatible in v1 and queryable in v2. | The creative intent requires queryable relations, not only emergent proximity. |

### Implementation Decisions

| # | Question | Decision | Rationale |
|---|----------|----------|-----------|
| D1 | Single binary or daemon+CLI? | Daemon + thin CLI client | CLI alone can't maintain rolling context; daemon enables always-on |
| D2 | Domain config format? | Flat YAML at `~/.hermes/domains.yml` | Minimal friction; human-editable; version-controllable |
| D3 | Session storage backend? | SQLite v1, Redis option for v2 | SQLite requires zero infra; Redis upgrade is additive |
| D4 | Observer vs active-controller mode? | Human-enabled config flag + CLI/overlay toggle | Mode must survive enough to be useful but can expire/downgrade for safety |
| D5 | Desktop vs Telegram timing? | Desktop overlay is R6a primary; Telegram is R6b Phase 3 | Walking continuity depends on session store; at-keyboard control needs desktop UI |
| D6 | Browser context collection? | Deferred (v1 scope: terminals only) | Browser automation is fragile; terminal data is high-value and reliable |
| D7 | Confidence threshold for action? | ≥40 for display, ≥50 observer focus report, ≥70 active focus, ≥80 auto-action | Actions on wrong domain are disruptive; display can tolerate lower confidence |

---

## Creative Advancement Scenarios

### Scenario 1 — Morning Orientation

William sits down at 09:00. He types `tide context`. The navigator daemon (running since yesterday) returns a structured snapshot: 3 domains, 23 terminals detected, last Miadi activity 14 hours ago in `~/src/Miadi/rispecs/`. He types `tide focus miadi` and his tmux layout switches to the Miadi pane group. Context reconstruction time: under 10 seconds.

### Scenario 2 — Walking with Continuity

At 14:30, William names his current Miadi work session: `tide session create miadi-spec-sprint`. He walks away from the desk. From Telegram he sends `/resume miadi-spec-sprint`. The bot returns the session context: last domain, last 10 commands, last editor buffer path. He can continue the conversation thread from his phone. When he returns, `tide session resume miadi-spec-sprint` at the desk reloads the same state into his terminal session.

### Scenario 3 — Safe Active Control

William asks Hermes: "close all Aureon test terminals". Hermes proposes: `kill tmux-pane %42`, `kill tmux-pane %43`, `kill tmux-pane %44`. The approval queue shows 3 pending actions. William reviews them with `tide approve list`, approves all, and the panes close. He never dropped into a shell script.

---

## Related Specs

| Spec | Path | Relationship |
|------|------|--------------|
| Launch Contract | `rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` | Session continuation_payload format |
| Orchestration Contract | `rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` | Provider dispatch, action routing |
| Responsibility Table | `rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md` | Ownership boundary |
| Hermes Runtime Master | `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` | Parent runtime spec |
| NCP / Story Layer | `stories/domain/workspace_3act_2512012121/` and NCP-aligned specs | Optional narrative export target; not required for core functions |
| Domain Detection | `rispecs/tide-runtime/01-domain-detection.spec.md` | R1 detail |
| Context Engine | `rispecs/tide-runtime/02-context-engine.spec.md` | R2 detail, including reserved `EditorCollector` API |
| Session Store | `rispecs/tide-runtime/03-session-store.spec.md` | R7 detail |
| Skill Contract | `rispecs/tide-runtime/04-skill-contract.spec.md` | R8 detail |
| UI Surface | `rispecs/tide-runtime/05-ui-surface.spec.md` | R6a desktop overlay and visual vocabulary |
| Daemon Lifecycle | `rispecs/tide-runtime/06-daemon-lifecycle.spec.md` | R9 daemon/socket/supervisor contract |
| Mode And Safety | `rispecs/tide-runtime/07-mode-and-safety.spec.md` | R3/R5 state machine and approval safety |
| Threat Model | `rispecs/tide-runtime/08-threat-model.spec.md` | Safety review input |
| Telegram Bridge | `rispecs/tide-runtime/09-telegram-bridge.spec.md` | R6b walking continuity |
| Domain Relational Graph | `rispecs/tide-runtime/10-domain-relational-graph.spec.md` | R10 learning/parity relation layer |
| ECF Prototype | `rispecs/tide-runtime/11-ecf-prototype.spec.md` | desktop windows and workspaces |
| Zellij Augmentation | `rispecs/tide-runtime/11-zellij-augmentation.spec.md` | Zellij plugin and ingest bridge |
| Tmux Focus Tracking | `rispecs/tide-runtime/12-tmux-focus-tracking.spec.md` | focus history per pane |
| TmuxAI Observe/Act | `rispecs/tide-runtime/13-tmuxai-observe-act-harness.spec.md` | observe/act harness informed by TmuxAI |
| Presence-First Studio | `rispecs/tide-runtime/14-presence-first-studio.spec.md` | `tide studio` presence rail and steering |
| Agent Continuity | `rispecs/tide-runtime/15-agent-continuity.spec.md` | the agent in each pane, restored after a tmux restore |
| Steering Clients And Cockpit | `rispecs/tide-runtime/16-steering-clients-and-cockpit.spec.md` | `@miadi/tide`, `@miadi/tide-contract`, `/tide`, `/api/tide/*` |
| Foundations | `foundations/terminal-workspace-orchestration/`, `foundations/tide-runtime-tmuxai/`, `foundations/ai-native-terminal-multiplexer-integration-layer/` | academic grounding for the multiplexing and workspace model |

---

## Implementation Sequence

```
Phase 1 (now):
  models.py → config.py → domain_detector.py → focus.py → cli.py

Phase 2 (next):
  context_engine.py → approval_queue.py → daemon.py → cli.py (extend)

Phase 3 (future):
  desktop overlay → session_store.py → telegram_bridge.py → cli.py (extend)

Phase 4 (future):
  domains.yml relations → relation.list → parity/NCP exports
```

---

*This spec is implementation-facing but substrate-aware: v1 is a Python
`tide` package over tmux and local files, designed so a fresh agent with these
specs can re-implement the contract without depending on hidden repository
prose.*
