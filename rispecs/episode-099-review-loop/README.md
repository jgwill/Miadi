# Episode 099 Review Loop RISE Pack

Implementation anchor: `jgwill/Miadi#456`  
Workspace parent: `miadisabelle/workspace#56`  
RISE source method: reverse-engineer -> intent-extract -> specify -> export.

This pack upgrades the existing Miadi plan-to-episode lineage into an event-driven review loop for `miadi-agent`.

## What This Pack Enables

Miadi can receive a plan perspective as a typed event, ask Jerry for section-by-section audio review, turn Jerry's response into a structured revision or approval event, and return that decision to the same plan session without authorizing execution by accident.

The pack preserves one hard invariant:

`miadi.plan.approved` means the plan design is accepted. It does not mean implementation may begin. Only `miadi.plan.execution.authorized` carries execution authority.

## Navigation

| File | Purpose |
|---|---|
| `00-episode-099-review-loop-master.spec.md` | Full RISE master spec and creative advancement scenarios |
| `01-sessiondata-evidence-ledger.md` | Evidence map across `ep099.md`, sessiondata, composition files, and QMD hits |
| `02-event-contract-and-webhook-spine.spec.md` | Event lane, webhook receiver, and schema behavior |
| `03-miadi-agent-autonomous-loop-upgrade.spec.md` | Runtime/autonomy contract for Hermes-backed `miadi-agent` |
| `04-parity-and-implementation-plan.spec.md` | Parity matrix, first implementation slice, and validation commands |
| `schemas/episode099-review-loop-event.schema.json` | JSON schema for the event envelope and gate invariants |
| `fixtures/episode099-event-catalog.json` | Event catalog derived from the observed Episode 099 plan |
| `prompts/section-pack-review.prompt.md` | Prompt template for review-pack generation |

## Existing Miadi Specs This Pack Upgrades

- `../plan-to-episode-pipeline/plan-to-episode-pipeline.spec.md`
- `../plan-to-episode-pipeline/episode-registration.spec.md`
- `../miadi-code/miadi-agent/SPEC.md`
- `../miadi-code/miadi-agent/a2a/SPEC.md`
- `../hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
- `../github-hooks/MIGRATION.md`

## Runtime Functional Space Companion

The implementation-facing decomposition lives in `../miadi-runtime-episode-099-functional-spaces/` under issue `jgwill/Miadi#457`.

Use this pack for the event contract and guardrails. Use the runtime functional-space pack to choose which worker, route, adapter, or ledger to implement first.

## Source Acknowledgment

This RISE pack applies the workspace RISE framework to Episode 099 materials prepared by William and Jerry, including the Salix context note and the Claude plan/Miette perspective trace. Exact local paths are listed in `01-sessiondata-evidence-ledger.md`.
