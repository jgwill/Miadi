# Parity and Implementation Plan

Implementation issue: `jgwill/Miadi#456`

## Desired Outcome

Episode 099 can be implemented without losing parity with existing Miadi work. The first slice should prove event parity and gate semantics before integrating live voice, Telegram, or execution.

## Parity Matrix

| Existing surface | Current capability | Episode 099 upgrade |
|---|---|---|
| `plan-to-episode-pipeline` | Plan presentation becomes Miette perspective and episode/audio path | Adds returnable review decision path |
| `episode-registration` | Episode folders and source ledgers preserve relationships | Adds review-loop source ledger fields and plan-session provenance |
| `miadi-agent/SPEC.md` | Hermes-backed runtime boundary and capability parity target | Adds webhook-driven review chain as concrete runtime workload |
| `miadi-agent/a2a/SPEC.md` | Delegation, session inheritance, trace continuity | Adds review decision routing to source plan session |
| `hermes-agent-runtime` | Runtime boundary for externalized execution | Adds review worker and gatekeeper responsibilities |
| `github-hooks/MIGRATION.md` | Names `miette_perspective.md` as not fully productized | Productizes it as a typed review artifact |
| Episode 099 sample events | Lane A event names and counts | Preserves Lane A and adds Lane B decision events |

## First Implementation Slice

Implement only the local, reversible proof:

1. Wrap the existing `sample-events.json` events into the new envelope.
2. Validate the wrapped events against `schemas/episode099-review-loop-event.schema.json`.
3. Generate a synthetic `miadi.plan.audio_review.requested` event from the observed `miadi.miette.perspective.ready`.
4. Generate one synthetic `miadi.plan.revision.requested` event and one synthetic `miadi.plan.approved` event.
5. Prove `miadi.plan.approved` with `execution_authorized: true` fails validation.
6. Store outputs under a local fixture/output directory, not a live queue.

This proves the contract without touching live Assembly Voice, Telegram, Hermes, or the plan pane.

## Suggested File Layout for Implementation

```text
eventgen/
  parse_composition.ts
  wrap_sample_events.ts
  validate_episode099_events.ts
  synthesize_review_lane.ts
  fixtures/
  out/
```

The exact language is not important. The contract is important.

## Validation Commands

These are intended commands for the eventual implementation:

```bash
node eventgen/wrap_sample_events.ts \
  --input /home/gmusic/miadi-chronicle/episode-099b/sample-events.json \
  --out eventgen/out/lane-a-wrapped.json

node eventgen/synthesize_review_lane.ts \
  --perspective /src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/plans/miette_perspective.md \
  --plan /src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/proposed/jerry-approved-this-plan-effervescent-reddy.md \
  --out eventgen/out/lane-b-synthetic.json

node eventgen/validate_episode099_events.ts eventgen/out/*.json
```

## Acceptance Tests

| Test | Expected result |
|---|---|
| Lane A sample events can be wrapped | All 22 observed sample events remain represented |
| Perspective-ready event creates audio-review request | Output includes `review_mode: section_pack` and source session provenance |
| Revision request validates | Output includes `requires_exit_plan_mode_rerun: true` |
| Plan approval validates | Output includes `execution_authorized: false` |
| Bad approval fails | `execution_authorized: true` is rejected for `miadi.plan.approved` |
| Execution authorization validates only with scope | Missing `authorization_scope` is rejected |

## Upgrade Path

### Phase 0: Local contract proof

Validate fixtures and gate invariants. No live services.

### Phase 1: Miadi event receiver

Add `POST /api/miadi/events` or equivalent route. Store raw events and validation results.

### Phase 2: Review-pack worker

Add a worker that consumes perspective-ready events and emits audio-review requests.

### Phase 3: Channel integration

Integrate Assembly Voice, Telegram, or another channel as replaceable delivery adapters.

### Phase 4: Source-session return

Route revision/approval events back to the source plan session or durable session inbox.

### Phase 5: Execution authorization

Only after the review loop is proven, add scoped execution handling for `miadi.plan.execution.authorized`.

## Risks and Guardrails

| Risk | Guardrail |
|---|---|
| Approval is mistaken for execution | Schema requires `execution_authorized: false` on approval |
| Reply loses source context | Provenance fields are required for review-return events |
| Runtime overreaches | `miadi-agent` can prepare and route, but execution needs separate authorization |
| Prototype format becomes brittle dependency | Treat `miette_perspective.md` as current artifact, not the only possible future format |
| Live services complicate early proof | Phase 0 uses local fixtures only |

## Export for Next Agent

Begin with Phase 0. Do not wire live services first. When Phase 0 passes, update this pack with the actual command outputs and link the commit to `jgwill/Miadi#456`.
