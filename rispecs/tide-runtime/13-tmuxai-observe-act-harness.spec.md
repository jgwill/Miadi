# R13 — TmuxAI-Informed Observe→Act Harness RISE Spec

<!-- Ref: jgwill/Miadi#404 jgwill/Miadi#265 jgwill/Miadi#250 jgwill/Miadi#401 -->

**Version:** 1.0
**Status:** Draft / next-wave proposal
**Issue:** [jgwill/Miadi#404](https://github.com/jgwill/Miadi/issues/404)
**Framework:** RISE (Reverse-engineer → Intent-extract → Specify → Export)
**Date:** 2026-06-05
**Runtime:** `runtime/tide-runtime` (formerly hermes-navigator)
**Reference fork:** TmuxAI — `github.com/alvinunreal/tmuxai` (Go), cloned for study
**Foundations packet:** `foundations/tide-runtime-tmuxai/`

---

## Core Creative Intent

tide-runtime already makes the multiverse *legible* (domain detection, context
engine, focus tracking, mode/safety, threat model). The next wave makes it
*interactive and observant*: tide-runtime should be able to **read live terminal
pane content**, **act in an isolated execution pane under approval**, and
**stay inside a token budget** — the proven primitives of TmuxAI — while keeping
tide-runtime's distinct universe/multiverse scope and feeding observations to
**miadi-agent**.

The intent is not to clone TmuxAI. It is to adopt its *harness pattern* under
tide-runtime's universe contract and hand the result to miadi-agent as a safe,
inspectable terminal-sensing input.

---

## Provenance

- TmuxAI README + source (`.tmuxai-ref/internal/`: `manager.go`, `exec_pane.go`,
  `squash.go`, `knowledge_base.go`, `skill_registry.go`, `risk_scorer.go`,
  `pane_details.go`, `mcp/`, `web_search.go`, `web_fetch.go`), live 2026-06-05.
- Repo-local *Survey of Terminal Session Management & AI-Enabled Agents (2026)*.
- Existing tide-runtime specs `07-mode-and-safety`, `08-threat-model`,
  `12-tmux-focus-tracking` (this spec composes with, does not replace, them).
- `foundations/tide-runtime-tmuxai/` (academic grounding).

---

## RISE Analysis

### R — Reverse-engineer Current Reality

**tide-runtime today:**
- Detects domains/universes, builds context, tracks tmux focus.
- Has a mode state machine (observer ↔ controller) and an approval lifecycle.
- Has a threat model and safety boundary.
- Does **not** read live pane *content*, does **not** execute in an isolated
  exec pane, has **no** context-budget/squash mechanism, and has **no**
  knowledge-base / skill injection at runtime.

**TmuxAI today (proven primitives):**
- **Pane roles**: one Chat pane, one Exec pane (auto-selected or `--exec-pane`),
  all other panes read-only context (`pane_details.go`, `manager.go`).
- **Observe mode**: capture visible content of all panes → send message +
  context + history → model may suggest a command → whitelist/blacklist check →
  risk indicator (`risk_scorer.go`) → confirm → run in Exec pane → re-capture.
- **Prepare mode**: instruments the shell prompt with markers to detect command
  completion + exit codes instead of fixed wait intervals.
- **Watch mode**: periodic capture against a stated watch goal (ambient
  assistance).
- **Squashing** (`squash.go`): summarize history when context ≥ 80% of
  `max_context_size`; `/info` shows utilization.
- **Knowledge bases** (`~/.config/tmuxai/kb/`) and **Skills**
  (`SKILL.md` + frontmatter, auto-match, lazy-load, budgets — `skill_registry.go`).
- **MCP server tools** (`internal/mcp/`), web search/fetch.
- **Single-window, one-instance-per-window** scope.

### I — Intent-extract — what we want to CREATE

1. **Live observation** — tide-runtime reads visible content of a universe's
   panes, not just window/pane metadata.
2. **Isolated, approval-gated action** — a dedicated exec pane per universe,
   never the user's working panes, gated by the existing approval lifecycle
   (`07-mode-and-safety`).
3. **Budgeted context** — a squash/compaction step so always-on observation
   does not blow the model context or cost.
4. **Injectable knowledge** — universe-scoped knowledge bases and skills loaded
   into context (reusing the repo's existing skill system where possible).
5. **Completion-aware execution** — prepare-mode-style command completion/exit
   detection instead of arbitrary waits.
6. **Multiverse scaling** — many windows across ≥3 universes, not TmuxAI's
   single window.
7. **miadi-agent handoff** — observations + approved-action results surface to
   miadi-agent as typed anchors, not as a second agent loop.

### S — Specify

#### S1 — Pane role model (universe-scoped)

Per active universe window:
```
universe/<id>/
  chat-pane      (optional; tide chat surface — may be the TUI, not a tmux pane)
  exec-pane      (tide-owned, isolated; created if absent; never a user pane)
  read-panes[]   (all other panes in scope — content captured read-only)
```
- Exec pane selection MUST be explicit and recorded in the audit trail
  (`07-mode-and-safety` proposal fields).
- A pane is never promoted to exec without an approved proposal.

#### S2 — Observe loop

```
capture(read-panes + focused window)            # content, not just titles
  -> assemble context (domain + shell + OS + pane content + history)
  -> squash if over budget (S4)
  -> model turn
  -> if command proposed: risk-score -> approval lifecycle (07) -> exec-pane run
  -> re-capture -> emit observation anchor to miadi-agent (S6)
```
- Capture cadence: on-demand (observer) and interval-based (watch).
- All proposals remain free; only execution requires controller mode + approval.

#### S3 — Completion detection (prepare-mode equivalent)

- Optional shell-prompt instrumentation (bash/zsh/fish) to mark command
  start/end + exit code, replacing fixed wait intervals.
- MUST be opt-in per universe and reversible (restore original prompt).
- Reconciles with `12-tmux-focus-tracking` (focus events feed capture scoping).

#### S4 — Context budget + squashing

- Track per-universe context size; expose a `tide info`-style utilization read.
- Auto-squash at a configurable threshold (default 80%); manual squash command.
- Squash summaries are chronicle artifacts (preserve `trace_id`); they are
  derived read-models, not authority (consistent with miadi-agent guardrails).

#### S5 — Knowledge + skills injection

- Universe-scoped knowledge packs and skills loaded into observe context.
- Prefer reuse of the repo skill system + `foundations/` packets over a new KB
  store; map TmuxAI `SKILL.md` frontmatter (name, description,
  `disable-model-invocation`) onto the existing skill contract
  (`04-skill-contract`).

#### S6 — miadi-agent handoff contract

- tide-runtime emits typed anchors: `observation`, `proposal`, `exec-result`,
  `squash-summary`, each carrying `universe_id`, `trace_id`, timestamp, and
  source pane refs.
- miadi-agent consumes these as inputs (per `#250` launch/orchestration
  contracts); tide-runtime does NOT run its own delegated coding loop.

### E — Export

- This spec: `rispecs/tide-runtime/13-tmuxai-observe-act-harness.spec.md`.
- Capability crosswalk + gaps: `foundations/tide-runtime-tmuxai/synthesis.md`.
- Implementation surfaces: `runtime/tide-runtime/tide_runtime/` (Python) and/or
  the Rust `runtime/tide-runtime-plugin/` for in-multiplexer capture.
- Handoff anchors align with miadi-agent contracts under
  `rispecs/miadi-code/miadi-agent/contracts/`.

---

## Structural Tension

| Desired | Current | Resolution |
|---|---|---|
| tide-runtime reads live pane content safely | only metadata/focus today | adopt TmuxAI capture model under universe scope (S1–S2) |
| Action without touching user panes | no exec pane concept | tide-owned isolated exec pane + approval (S1, `07`) |
| Always-on without cost blow-up | no budget mechanism | squash/compaction (S4) |
| One brain, not two agents | risk of a second agent loop | typed handoff to miadi-agent (S6) |

---

## Fork vs. Reimplement (decision surface)

- **TmuxAI is Go**; tide-runtime runtime is **Python** + a **Rust** multiplexer
  plugin. Direct vendoring is not drop-in.
- Options:
  1. **Reimplement the pattern** in `tide_runtime` (Python) — best continuity,
     reuses existing specs/skill system. *(recommended default)*
  2. **Port capture/exec to the Rust plugin** for low-latency in-multiplexer
     capture; keep orchestration in Python.
  3. **Wrap TmuxAI as an external exec-pane provider** behind a narrow contract
     (fastest to prove, heaviest runtime dependency; treat as spike only).
- The next wave should prove option 1 for the observe loop and evaluate option 2
  for capture latency at 120-terminal scale.

---

## Acceptance Criteria

- tide-runtime can capture live content of read-panes for a focused universe.
- A tide-owned exec pane runs an approved command and re-captures output, with a
  full audit-trail entry (reusing `07-mode-and-safety`).
- A context-budget read and an auto/manual squash exist and are chronicle-safe.
- At least one universe-scoped knowledge/skill pack loads into observe context.
- tide-runtime emits typed `observation`/`exec-result` anchors consumable by
  miadi-agent; tide-runtime runs no independent delegated coding loop.
- Multi-window scope is explicit (not limited to a single tmux window).

---

## Effect on miadi-agent

- miadi-agent gains a real terminal-sensing input: it can reason over what is
  actually on the user's screens per universe, and over approved action results.
- The launch/orchestration contracts (`#250`) get a concrete upstream producer
  (tide-runtime anchors), sharpening the responsibility split (tide-runtime =
  sensing + safe local action; miadi-agent = delegation, traceability, product).
- Keeps the boundary clean: no second agent runtime is born inside the terminal.

---

## Open Questions

- Capture transport at scale: tmux `capture-pane` polling vs. Rust plugin pump?
- Does the existing skill contract fully absorb TmuxAI skill semantics, or do we
  need an auto-match scorer (`skill_registry.go` analogue)?
- Where does squash summarization run — Python runtime, miaco-agent, or a shared
  service?
- Zellij path: `11-zellij-augmentation` vs. tmux capture — one harness or two?
