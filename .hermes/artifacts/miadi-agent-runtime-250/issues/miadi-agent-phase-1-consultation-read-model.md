# GitHub Issue Body — Miadi-agent phase-1 consultation read model and lineage guardrails

## Title
Stabilize Miadi-agent phase-1 lineage guardrails and consultation peek read model

## Problem
Miadi-agent coordination now has multiple active lanes: launch/orchestration authority, chronicle/PDE/provenance, and observable consultation surfaces. Without a single issue tying the work together, the implementation risks becoming visible locally but weakly traceable in GitHub.

The boundary decisions are settled enough to track as an implementation issue:
- chronicle records what happened
- aspiration register records desired states, tensions, hypotheses, and future-facing intent
- chronicle and aspiration remain separate durable artifacts joined by `trace_id`
- PDE remains first-class inside chronicle lineage
- inbox authority begins append-and-adjudicate only
- peek/canvas surfaces are read models, not authority-bearing stores

## Desired outcome
Create and preserve a phase-1 coordination slice that is both visible and authority-safe:
- canonical Miadi-agent specs/contracts carry the guardrails
- a local `/consultation-peek` page renders consultation lane state
- durable starter packets and handoff artifacts give future agents a clean entry point
- the work remains tied to the Miadi-agent runtime boundary instead of drifting into ad hoc UI or agent notes

## Scope
- update Miadi-agent spec/status/contract docs with phase-1 guardrails
- add a read-only consultation peek route backed by fixture data
- add helper/model code and tests for consultation lifecycle state
- preserve v0 starter packet, lane packets, issue drafts, and SMDF handoff artifacts under `.hermes/artifacts/miadi-agent-runtime-250/`
- merge the Gaia host branch into the canonical runtime branch before push

## Acceptance criteria
- `/consultation-peek` exists and renders the three active collaboration lanes
- each lane shows lifecycle state, next transition, `trace_id`, issue anchors, and artifact references
- the page is clearly a read model only; it performs no semantic or execution transitions
- `SPEC.md`, `STATUS.md`, and contracts `01..03` state the phase-1 guardrails
- tests pass for the consultation peek model
- scoped TypeScript check passes for the new implementation slice
- the canonical branch includes the latest `feat/miadi-agent-runtime-250-gaia` work

## Related anchors
- jgwill/Miadi#250 — Hermes Agent runtime boundary
- jgwill/Miadi#252 — Miadi-Agent rispec thread
- jgwill/Miadi#254 — A2A runtime contract / fork policy / promotion path
- jgwill/Miadi#261 — cross-instance collaboration / MiaClaw direction
- jgwill/Miadi#239 — milestone-aware chart routing and PDE chain orchestration
