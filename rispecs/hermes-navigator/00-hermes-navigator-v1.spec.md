# Multiverse Context Management — Structured Spec

**Codename:** TBD (working: *Hermes Navigator* / *Multiverse Context Layer*)
**Author:** William (Guillaume D-Isabelle)
**Status:** Draft v0.1
**Date:** 2026-04-29

---

## 1. Problem

William develops in parallel across multiple "universes" — distinct repositories/projects/platforms that share common functionality and are designed to evolve from one another through parity work and relational discovery. At the time of writing:

- 3 active universes, planning a 4th that should learn from the prior three
- ~120 terminals open with embedded agents (claude-code, etc.)
- 50–60 windows that already hold rich context, organized into split panes per universe

The cost is cognitive: manually navigating these windows to reconstruct context for any given task breaks concentration and attention. The intelligence is already in the environment — it's just not legible or addressable.

## 2. Goal

Build an **environment-wide observable context layer** that:

- Spans dev shell, editor, and browser
- Continuously detects which universe each terminal/window belongs to
- Lets William talk to a side agent (Hermes-class) that surfaces, focuses, and prepares context across universes — by conversation, not by navigation
- Is reachable both at the desk (overlay/app) and while walking (Telegram with named, resumable sessions)

## 3. Non-Goals (for v1)

- No replacement of existing terminal multiplexers, editors, or browser
- No new agent runtime built from scratch — fork or extend OpenClaw / Hermes
- No automatic execution without an approval path (in active-controller mode)

## 4. Core Requirements

### R1 — Universe auto-detection
Every terminal advertises its universe identity. Detection signals (priority TBD):
- Working directory / path prefix
- Git remote
- Environment variables
- Tmux session / window names

Universe membership is computed continuously, not at spawn time only.

### R2 — Always-on context building
Context capture runs regardless of mode. It includes:
- Open terminals grouped by universe
- Recent commands and agent outputs
- Open editor buffers and active branches
- Browser tab context (where relevant)

### R3 — Dual mode (user-toggled)
- **Observer:** read-only; agent reports and suggests, William acts.
- **Active controller:** agent can focus terminal groups and send commands, gated by approval UI.

Switching modes does **not** lose context (R7).

### R4 — Universe-scoped terminal focus
The agent must always be able to activate (focus) the group of terminals belonging to a named universe — even in observer mode. This is the minimum useful primitive.

### R5 — Approval-based action UI
Active controller actions surface as proposals like:

> *"Activate terminal #4 in universe `aureon` and send follow-up: `re-run with --trace` to claude-code agent."*

William approves, edits, or rejects. Approved actions execute against the targeted terminal(s).

### R6 — Two interface modes

**Desktop (at-keyboard):**
- Tiny floating overlay (~40×15 px) or separate app window
- Hotkey or click to focus an input that pipes to the running Hermes session
- Hermes runtime is always-on (daemon)

**Walking (away-from-keyboard):**
- Telegram channel as remote front-end
- Named sessions: `/resume <session-name>` rehydrates context regardless of which device the prior turn happened on
- Outcome on arrival home: a fully prepared set of terminals — either:
  1. activated to existing terminals, or
  2. activated + follow-up prompt sent, or
  3. newly created with context pre-loaded (e.g. `cd /workspace/myrepo && claude --mcp-config …`)

### R7 — Cross-channel session continuity
Same named session reachable from desktop overlay, Telegram, or other front-ends. Closing the desktop session does not lose context; resuming via Telegram picks up where the model left off.

### R8 — Skill-based packaging
The system materializes (at least in part) as a Hermes skill — leveraging Hermes's existing skill ecosystem rather than reinventing it.

## 5. Architecture Sketch

```
┌─────────────────────────────────────────────────────────────┐
│                  Hermes Runtime (daemon)                    │
│  ┌──────────────────┐    ┌───────────────────────────────┐  │
│  │  Session Store   │◄──►│  Multiverse Context Engine    │  │
│  │  (named, persist)│    │  - universe detector          │  │
│  └──────────────────┘    │  - terminal/editor/browser    │  │
│                          │    state observers            │  │
│                          │  - relational graph (3+1)     │  │
│                          └───────────────┬───────────────┘  │
│                                          │                  │
│  ┌──────────────────────────────────────▼───────────────┐  │
│  │             Action Layer (gated)                      │  │
│  │  - focus(universe), send(terminal, prompt),           │  │
│  │    spawn(terminal, ctx), approve/reject queue         │  │
│  └──────────────────────────────────────┬───────────────┘  │
└─────────────────────────────────────────┼──────────────────┘
                                          │
   ┌──────────────────────────────────────┼──────────────────┐
   │                                      │                  │
   ▼                                      ▼                  ▼
Desktop Overlay/App              Telegram Channel       (future: voice)
(hotkey, approval UI)            (/resume <name>)
```

## 6. Open Questions

| # | Question | Why it matters |
|---|---|---|
| Q1 | Fork base: **OpenClaw** or **Hermes-agent**? | Determines runtime, skill format, telemetry model |
| Q2 | Universe-detection signal priority order | Avoids ambiguity when signals conflict |
| Q3 | Where does context **persist** across reboots — flat files, SQLite, Redis, Miadi? | Affects recovery, replayability, and integration with existing infra |
| Q4 | Permission scaffolding for active-controller mode (per-universe? per-action-type? blanket?) | Trust model; prevents footguns at 120-terminal scale |
| Q5 | Browser context observer — extension, MCP, or out-of-scope for v1? | Largest implementation surface; could be deferred |
| Q6 | How does this relate to **Narrative Context Protocol (NCP 9.1)**? Is this a concrete realization of NCP, or a sibling system that consumes NCP context? | Ensures coherence with existing framework stack |
| Q7 | Is the "fourth universe learning from three" a *queryable* relation (graph) or an emergent property of shared context surfacing? | Determines whether we model relations explicitly |

## 7. Suggested Next Steps

1. Decide Q1 (fork base) — likely a short eval doc comparing OpenClaw vs Hermes on: skill ecosystem, daemon model, Telegram bridge support, modification cost.
2. Prototype R1 + R4 only (universe detection + group focus) as the minimum useful slice.
3. Layer R5 (approval UI) once the primitive works.
4. Bring the Telegram bridge online last — it's the highest-leverage but depends on R7 (session persistence) being solid.
