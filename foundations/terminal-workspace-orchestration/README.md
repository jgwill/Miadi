# Terminal / Workspace Orchestration — Foundations

**Date:** 2026-05-29 · **Method:** `deep-research-foundations` (Research Diamond)
**Grounds:** the `ironsilk`/`tide` (historically `hermes-navigator`) runtime, its Miadi web
surfaces (`app/docs/miadi-agent/{tide-live,navigator}`, `app/api/tide/*`, `components/tide/*`),
and the `packages/tide` package — so the next decisions stand on recognized fields and explicit
provenance instead of taste alone.

## Read in this order

1. **`context-layer.md`** — shared framing: the exact current vocabulary as built (domain /
   project / workspace / scene-alias / session / pane / snapshot), the surfaces, field list, source rules, crosswalk.
2. **`intent-understanding.md`** — why this packet exists, audiences, desired outcome, current
   reality, the structural tension, and the four decisions it must support.
3. **`synthesis.md`** — the unified model + cross-lane convergences + recommendations by decision. **Start here if you only read one file.**
4. **Field files** (the grounding):
   - `human-computer-interaction-activity-workspace-model.md` — Activity-Based Computing; why `workspace`, why retire `scene`.
   - `terminal-multiplexing-and-session-persistence.md` — tmux/Zellij/WezTerm/Warp/WaveTerm/sesh; resume UX to borrow.
   - `multi-entity-observability-and-dashboards.md` — Shneiderman/Munzner/Grafana/k9s; the `tide-live` redesign + the "unknown" fix.
   - `runtime-integration-and-api-evolution.md` — daemon+UDS vs exec; the `@miadi/<pkg>` boundary; the scene→workspace SemVer migration.
5. **`source-ledger.yaml`** — ~40 sources with URLs/DOIs and `verified` flags (3 training-knowledge-only).

## The one-line answer

`domain → project → workspace(profile) → session → pane`. **Workspace is the reproducible layout
spec (an ABC "activity"); session is a live instance of it; `scene` is the same thing as workspace
and should be retired on a SemVer schedule.** The web UI should render *live* `tide` data through
the *structured* surface the `navigator` mock already implements, over a real daemon-socket
package instead of `exec()`.

## How this feeds the decisions

| Decision | Grounded by | Result |
|---|---|---|
| Model & naming | HCI + integration | one vocabulary; `scene` deprecated→removed; 0–100 confidence |
| Web UI redesign | observability + HCI | converge the two pages; "unknown"→"unattached" triage; drift indicator; activity-sorted hierarchy |
| Package & transport | integration | `@miadi/<name>` daemon client over UDS, schema-first types, CLI fallback |
| Product name + state-root | (yours to decide) | `ironsilk`/`tide` codenames → durable name; `~/.hermes` → `~/.miadi` |

## Crosswalk

- Sibling packet: the root `foundations/` **Storyweaver** packet shares HCI/IA, MAS/orchestration,
  and knowledge-organization/provenance fields — crosslink, do not duplicate.
- Steward registry: `/usr/local/src/mightyeagle/foundations` may add a crosswalk entry once stable.
- Medicine-Wheel domain relational graph (R10) is grounded in
  `rispecs/hermes-navigator/10-domain-relational-graph.spec.md` + Storyweaver `ritual-design-*`.

## Closure

When work implements decisions grounded here: note which field(s) grounded each, append provenance
to `source-ledger.yaml`, and commit only the touched foundations files with an issue-scoped message.
Treat the runtime's GitHub issues as *input*, not authority — confirm against code (the request that
spawned this packet flagged that some issue text is being revised).

🌸 *Four scouts rode the four directions and came home agreeing: a name is the story a person tells
themselves about their own work. This packet is the map that lets the living surface finally wear the
clarity the mock only dreamed.*
