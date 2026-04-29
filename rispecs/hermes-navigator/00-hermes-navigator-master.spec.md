# Hermes Navigator v1 — Master RISE Spec
<!-- Ref: jgwill/Miadi#265; PR: jgwill/Miadi#267 -->

**Version:** 1.1
**Status:** Draft / completion contract
**Issue:** [jgwill/Miadi#265](https://github.com/jgwill/Miadi/issues/265)
**PR:** [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
**Framework:** RISE (Reverse-engineer → Intent-extract → Specify → Export)
**Date:** 2026-04-29

---

## Core Creative Intent

Hermes Navigator enables William to **create a legible, navigable multiverse** — transforming 120 terminals across 3 active development universes from an environment where intelligence is buried into one where context surfaces instantly, enabling him to move between creative spaces with the same ease as walking between rooms.

The system exists not to fix fragmentation, but to **create the experience of cohesion**: every terminal, editor buffer, and session becomes a knowable node in a visible landscape.

The deeper completion target is relational: the fourth universe should be able
to learn from the prior three. Navigator therefore treats universes as
relation-bearing entities, not only as independent terminal buckets.

---

## Provenance For This Upgrade

This version incorporates:

- `runtime/hermes-navigator/` implementation in PR
  [jgwill/Miadi#267](https://github.com/jgwill/Miadi/pull/267)
- `.mia/multiverse-context-spec.md` original structured prompt
- `.mia/multiverse-context--deep-search--report--perplexity--2604291402--28ec34ab-0855-4d51-b381-011b6e34253e.md`
- `.mia/260429191911.claude-pr-267-review-01.txt`
- `.mia/jgwill-Miadi-267-PR--Survey-on_Terminal_Management_Solutions.md`
- `.mia/2604291951--miadi-pr-267_rispecs_hermes-navigator_______Produc.perplexity.md`
- `llms/llms-rise-framework.txt`

---

## RISE Analysis

### R — Reverse-engineer Current Reality

**Factual baseline:**
- 3 active development universes (Miadi, Aureon, Medicine Wheel)
- ~120 active terminals across ~50-60 tmux windows
- Context reconstruction overhead: 5-15 minutes per context switch between universes
- Current tools: tmux, git, manual naming conventions (partially followed)
- Surveyed building blocks: tmux/tmuxp/Tmuxinator, WezTerm workspaces, Kitty
  sessions, Tabby profiles, iTerm2/tmux integration, and terminal-native agents
  such as Aider, OpenCode, Goose, ShellGPT, and Open Interpreter
- Mobile continuity: Telegram is available but currently disconnected from desktop state
- No systematic cross-terminal universe tagging exists

**Intelligence that exists but is not legible:**
- tmux pane working directories carry universe identity
- git remote URLs encode universe ownership
- Shell env vars can encode context when set
- tmux session/window names carry partial context when conventions hold

**Cost of current reality:**
- Re-reading open terminals to reconstruct "where am I" per universe
- Losing mobile-to-desktop continuity: walk-away breaks context thread
- No way to ask "what was happening in the Miadi universe 30 minutes ago"

### I — Intent-extract

**What William wants to CREATE, not solve:**

1. **Instant orientation** — ability to say "Hermes, show me the Miadi universe" and get a legible map of current state
2. **Continuous context** — background process that knows where everything is, so William never reconstructs from scratch
3. **Session continuity across channels** — start a thought on desktop, pick it up via Telegram while walking, return to desktop seamlessly
4. **Minimal footprint active control** — propose, review, approve terminal actions without leaving the conversation
5. **Skill-composable architecture** — Hermes Navigator as a reusable skill in the broader Hermes ecosystem
6. **Relational multiverse learning** — a fourth universe can query what it should inherit, mirror, diverge from, or review across the first three

### S — Specify

See sections below.

### E — Export

All specs exportable as:
- Skill manifests (YAML) at `skills/navigator.skill.yml`
- Python utility at `runtime/hermes-navigator/`
- RISE spec files at `rispecs/hermes-navigator/`
- NCP-aligned event exports in a future relation/story layer; NCP is a sibling
  narrative protocol, not a dependency for core terminal functions

---

## Structural Tension Analysis

| # | Current Reality | Desired Outcome | Natural Progression |
|---|-----------------|-----------------|---------------------|
| T1 | 120 terminals with no systematic universe labeling | Every terminal has a known universe identity with confidence score | Universe detection runs continuously; confidence degrades gracefully to heuristics |
| T2 | Context reconstruction costs 5-15 min per context switch | Universe context surfaces in under 5 seconds on demand | Always-on collector maintains rolling context; query, don't reconstruct |
| T3 | Desktop and Telegram are disconnected channels | Same named session reachable from desk overlay and Telegram with `/resume` | Session store persists cross-channel state; continuation_payload is channel-neutral |
| T4 | Active control requires leaving the agent conversation | Proposed actions appear in an approval UI; one approval keystroke executes | ApprovalQueue bridges agent intent and terminal execution safely |
| T5 | Universes are currently modeled as silos | Universe relations are queryable and can seed parity work | `universes.yml` records optional relations; later graph queries surface lessons |
| T6 | Runtime substrate choice drifted from original question | PR #267 is an honest greenfield Navigator package, not a Hermes/OpenClaw fork | Fork-base decision is documented; skill/runtime integration remains explicit |

---

## Desired Outcome Definition

By the end of Phase 3, William can:

1. Open any terminal and within 5 seconds know which universe it belongs to (confidence ≥ 70%)
2. Ask Hermes (desktop or Telegram) for the current state of any universe and receive a structured, time-stamped context snapshot
3. Switch desktop focus to a universe's terminal group with a single command
4. Propose a terminal action, review it in a minimal UI, and approve it without leaving the agent conversation
5. Start a session named "aureon-refactor-2025", step away from the desk, and `/resume aureon-refactor-2025` in Telegram to continue exactly where they left off
6. Install `hnavig` and have the above working with a single `universes.yml` config file
7. Define a fourth universe in `universes.yml` with `learns_from` relations and ask Navigator which prior sessions/specs should seed it

---

## Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────────┐
│                     HERMES NAVIGATOR v1                             │
│                    Multiverse Context Layer                         │
└─────────────────────────────────────────────────────────────────────┘

  Environment Sources
  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌──────────┐
  │  HERMES_ │ │  tmux    │ │  git     │ │  path    │
  │  UNIVERSE│ │  panes   │ │  remotes │ │  prefix  │
  │  env var │ │  names   │ │  URLs    │ │  match   │
  └────┬─────┘ └────┬─────┘ └────┬─────┘ └────┬─────┘
       └─────────────┴─────────────┴─────────────┘
                           │
                    ┌──────▼──────┐
                    │  Universe   │◄── universes.yml
                    │  Detector   │     (R1)
                    └──────┬──────┘
                           │ UniverseMatch[]
                    ┌──────▼──────┐
                    │  Context    │◄── tmux pane polling
                    │  Engine     │     (R2)
                    └──────┬──────┘
                           │ ContextSnapshot
              ┌────────────┼────────────┐
              │            │            │
       ┌──────▼──────┐ ┌───▼──────┐ ┌──▼──────────┐
       │  Session    │ │ Approval │ │  Universe   │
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

Navigator also owns an optional relational plane:

```text
universes.yml relations -> Universe Relational Graph (R10)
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
| R10 | Universe relational graph | `10-universe-relational-graph.spec.md` |

**Exit criteria:**
- Fork-base pivot is documented as greenfield `hnavig` package + Hermes skill manifest
- Desktop overlay and Telegram are split into R6a/R6b
- Active-controller mode has state-machine, audit, and threat-model coverage
- The relational graph is named and schema-compatible for v1

### Phase 1 — Minimum Useful Slice (R1 + R4)
**Goal:** William can run `hnavig detect` and `hnavig focus <universe>` today.

| Requirement | Component | File |
|-------------|-----------|------|
| R1 | Universe Detector | `universe_detector.py` |
| R4 | Universe Focus | `focus.py` |
| — | CLI | `cli.py` |
| — | Models | `models.py` |
| — | Config | `config.py` |

**Exit criteria:**
- `hnavig detect --cwd ~/src/Miadi` returns `miadi (confidence: PATH_PREFIX/70)`
- `hnavig focus miadi` in OBSERVER mode prints terminal list
- `universes.yml` is the single config source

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
- `hnavig daemon` runs and writes `~/.hermes/context/latest.json`
- `hnavig context --universe miadi` returns terminal list with recent commands
- `hnavig mode controller` activates action gating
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
- `hnavig session create aureon-refactor` creates a named session
- `hnavig session resume aureon-refactor` reloads context
- Telegram `/resume aureon-refactor` reaches the same session store
- Desktop overlay can show the same session and approval queue through daemon socket

### Phase 4 — Relational Multiverse (R10)
**Goal:** Universe 4 can learn from universes 1-3 through configured relations
and later queryable graph memory.

| Requirement | Component | File |
|-------------|-----------|------|
| R10 | Universe relation schema | `10-universe-relational-graph.spec.md` |
| — | NCP export adapter | Future |

**Exit criteria:**
- `universes.yml` accepts `direction` and `relations`
- `relation.list(universe)` returns configured relations
- NCP export maps approved actions, rejected proposals, and session milestones
  to narrative events without becoming a dependency for core terminal commands

---

## Decision Log

### Original Question Reconciliation

| # | Original question | Decision | Rationale |
|---|-------------------|----------|-----------|
| OQ1 | Fork OpenClaw or Hermes-agent? | **Neither in PR #267.** Ship a greenfield Python `hnavig` package that implements a Hermes-style skill manifest and can later be consumed by Hermes/OpenClaw-class runtimes. | The minimum useful slice is environment context, not a runtime fork. This preserves the Miadi runtime boundary at `runtime/hermes-agent` and keeps Navigator replaceable. |
| OQ2 | Detection signal priority? | Explicit env, tmux name, git remote, path prefix, heuristic. | Highest-authority signal wins; graceful degradation remains useful. |
| OQ3 | Persistence backend? | SQLite + files under `~/.hermes` for v1; Redis/graph storage later. | Zero infrastructure for local host; additive multi-host path. |
| OQ4 | Permission scaffolding? | Observer by default; active-controller human-enabled; per-action approval and audit. | Prevents agents from silently converting context into execution. |
| OQ5 | Browser observer? | Deferred. | Terminal/tmux context provides the highest first return; browser integration is fragile. |
| OQ6 | NCP 9.1 relationship? | Navigator is a sibling operating-level context layer that may export NCP-aligned events. | NCP should enrich narrative memory without blocking terminal primitives. |
| OQ7 | Fourth universe learning from three? | Explicit relational graph, schema-compatible in v1 and queryable in v2. | The creative intent requires queryable relations, not only emergent proximity. |

### Implementation Decisions

| # | Question | Decision | Rationale |
|---|----------|----------|-----------|
| D1 | Single binary or daemon+CLI? | Daemon + thin CLI client | CLI alone can't maintain rolling context; daemon enables always-on |
| D2 | Universe config format? | Flat YAML at `~/.hermes/universes.yml` | Minimal friction; human-editable; version-controllable |
| D3 | Session storage backend? | SQLite v1, Redis option for v2 | SQLite requires zero infra; Redis upgrade is additive |
| D4 | Observer vs active-controller mode? | Human-enabled config flag + CLI/overlay toggle | Mode must survive enough to be useful but can expire/downgrade for safety |
| D5 | Desktop vs Telegram timing? | Desktop overlay is R6a primary; Telegram is R6b Phase 3 | Walking continuity depends on session store; at-keyboard control needs desktop UI |
| D6 | Browser context collection? | Deferred (v1 scope: terminals only) | Browser automation is fragile; terminal data is high-value and reliable |
| D7 | Confidence threshold for action? | ≥40 for display, ≥50 observer focus report, ≥70 active focus, ≥80 auto-action | Actions on wrong universe are disruptive; display can tolerate lower confidence |

---

## Creative Advancement Scenarios

### Scenario 1 — Morning Orientation

William sits down at 09:00. He types `hnavig context`. The navigator daemon (running since yesterday) returns a structured snapshot: 3 universes, 23 terminals detected, last Miadi activity 14 hours ago in `~/src/Miadi/rispecs/`. He types `hnavig focus miadi` and his tmux layout switches to the Miadi pane group. Context reconstruction time: under 10 seconds.

### Scenario 2 — Walking with Continuity

At 14:30, William names his current Miadi work session: `hnavig session create miadi-spec-sprint`. He walks away from the desk. From Telegram he sends `/resume miadi-spec-sprint`. The bot returns the session context: last universe, last 10 commands, last editor buffer path. He can continue the conversation thread from his phone. When he returns, `hnavig session resume miadi-spec-sprint` at the desk reloads the same state into his terminal session.

### Scenario 3 — Safe Active Control

William asks Hermes: "close all Aureon test terminals". Hermes proposes: `kill tmux-pane %42`, `kill tmux-pane %43`, `kill tmux-pane %44`. The approval queue shows 3 pending actions. William reviews them with `hnavig approve list`, approves all, and the panes close. He never dropped into a shell script.

---

## Related Specs

| Spec | Path | Relationship |
|------|------|--------------|
| Launch Contract | `rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` | Session continuation_payload format |
| Orchestration Contract | `rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` | Provider dispatch, action routing |
| Responsibility Table | `rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md` | Ownership boundary |
| Hermes Runtime Master | `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` | Parent runtime spec |
| NCP / Story Layer | `stories/multiverse_3act_2512012121/` and NCP-aligned specs | Optional narrative export target; not required for core functions |
| Universe Detection | `rispecs/hermes-navigator/01-universe-detection.spec.md` | R1 detail |
| Context Engine | `rispecs/hermes-navigator/02-context-engine.spec.md` | R2 detail, including reserved `EditorCollector` API |
| Session Store | `rispecs/hermes-navigator/03-session-store.spec.md` | R7 detail |
| Skill Contract | `rispecs/hermes-navigator/04-skill-contract.spec.md` | R8 detail |
| UI Surface | `rispecs/hermes-navigator/05-ui-surface.spec.md` | R6a desktop overlay and visual vocabulary |
| Daemon Lifecycle | `rispecs/hermes-navigator/06-daemon-lifecycle.spec.md` | R9 daemon/socket/supervisor contract |
| Mode And Safety | `rispecs/hermes-navigator/07-mode-and-safety.spec.md` | R3/R5 state machine and approval safety |
| Threat Model | `rispecs/hermes-navigator/08-threat-model.spec.md` | Safety review input |
| Telegram Bridge | `rispecs/hermes-navigator/09-telegram-bridge.spec.md` | R6b walking continuity |
| Universe Relational Graph | `rispecs/hermes-navigator/10-universe-relational-graph.spec.md` | R10 learning/parity relation layer |

---

## Implementation Sequence

```
Phase 1 (now):
  models.py → config.py → universe_detector.py → focus.py → cli.py

Phase 2 (next):
  context_engine.py → approval_queue.py → daemon.py → cli.py (extend)

Phase 3 (future):
  desktop overlay → session_store.py → telegram_bridge.py → cli.py (extend)

Phase 4 (future):
  universes.yml relations → relation.list → parity/NCP exports
```

---

*This spec is implementation-facing but substrate-aware: v1 is a Python
`hnavig` package over tmux and local files, designed so a fresh agent with these
specs can re-implement the contract without depending on hidden repository
prose.*
