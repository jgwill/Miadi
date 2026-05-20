# Issue Draft — Chronicle / Aspiration / PDE Lineage Contract

## Title
Stabilize chronicle, aspiration register, and PDE lineage boundaries for Miadi-agent phase 1

## Problem
The current Miadi-agent contract lane already uses `trace_id`, transcripts, handoff summaries, and PDE-oriented work artifacts, but the boundary between chronicle and future-facing intent is still too loose. Without a clear split, lineage risks collapsing into one mixed record, PDE risks becoming just another note blob, and future coordination surfaces lose the ability to tell what happened versus what is being aimed at.

## Desired outcome
Phase 1 has a clear lineage contract where:
- chronicle records what happened
- aspiration register stores desired states, tensions, hypotheses, and future-facing intent
- both remain separate durable artifacts
- both cross-link through `trace_id`
- PDE remains first-class as a typed family inside chronicle lineage

## Scope
- tighten phase-1 spec language for chronicle / aspiration separation
- make `trace_id` the explicit join key across those surfaces
- preserve PDE as first-class lineage rather than flattening it into generic notes
- define the minimum artifact expectations for launch/orchestration surfaces

## Acceptance criteria
- `rispecs/miadi-code/miadi-agent/SPEC.md` states the chronicle vs aspiration split plainly
- `contracts/01-launch-contract.spec.md` states that launch artifacts can link to both surfaces without collapsing them
- `contracts/02-orchestration-contract.spec.md` states the lineage guardrails explicitly
- `contracts/03-responsibility-table.spec.md` assigns ownership of separate stores and `trace_id` routing to the Miadi platform row
- PDE is still described as first-class in chronicle lineage

## Notes
Related anchors:
- `jgwill/Miadi#250`
- `jgwill/Miadi#261`
- `jgwill/Miadi#239`
