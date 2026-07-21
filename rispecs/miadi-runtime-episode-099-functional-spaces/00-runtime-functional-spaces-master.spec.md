# Episode 099 Runtime Functional Spaces

RISE version: 1.2  
Status: Proposed runtime architecture pack  
Implementation issue: `jgwill/Miadi#457`  
Builds on: `jgwill/Miadi#456`

## Desired Outcome

Miadi has a clear functional-space architecture for implementing Jerry's Episode 099 plan inside `miadi-agent` / `miadi-runtime`.

The desired state is not one monolithic webhook feature. It is a set of runtime spaces that can be implemented, tested, and replaced independently while preserving a single review-loop contract:

```text
composition event
  -> schema parity
  -> Miette perspective ready
  -> section-pack review
  -> voice/channel delivery
  -> Jerry reply
  -> revision or approval returns to source session
  -> separate execution authorization
```

## Current Reality

- `../episode-099-review-loop/` defines the event contract, schema, evidence ledger, and gate invariant.
- The revised Claude plan names phases, producers, subscribers, and acceptance proofs.
- `miadi-agent` specs define a Hermes-backed runtime boundary, but the Episode 099 functionality is not yet decomposed as implementation spaces.
- Without functional spaces, an implementation agent may collapse schema, voice, Telegram, session routing, and execution gates into one brittle service.

## Structural Tension

### Current Reality

The Episode 099 plan exists as a precise plan and review-loop pack, but its functional implementation areas are still implicit.

### Desired Outcome

Each implied area becomes a named RISE space with boundaries, inputs, outputs, authority level, and acceptance criteria.

### Natural Progression

The revised plan's phases become runtime spaces. The spaces align to existing Miadi runtime contracts and preserve the two-gate authority model.

## Runtime Spaces

### Space 01: Event Intake and Schema Parity

Accept `miadi.*` events, validate them, preserve raw payloads, and store route status. This is the boundary where external events become Miadi runtime facts.

### Space 02: Composition Eventgen

Read `composition.json` and emit deterministic Lane A events that match Episode 099 sample parity.

### Space 03: Perspective Review-Pack Worker

Treat `miette_perspective.md` as a typed review artifact and generate a section-pack request for human listening.

### Space 04: Voice and Channel Adapters

Connect review-pack requests to Assembly Voice, Redis Streams, Telegram, or future delivery channels without binding runtime logic to one service.

### Space 05: Human Reply Return Bridge

Interpret Jerry's reply and route `miadi.plan.revision.requested` or `miadi.plan.approved` back to the source plan session.

### Space 06: Approval and Execution Gates

Preserve plan approval as accepted design state and execution authorization as a separate later scope-bearing event.

### Space 07: Herdr Plan DX and Observability

Keep review state visible through files/events/ledgers, require fresh plan presentation after revision, and avoid hidden pane state.

## Relationship to Existing Miadi Architecture

| Existing spec | How this pack uses it |
|---|---|
| `../episode-099-review-loop/` | Event vocabulary, schema, evidence, review-loop invariant |
| `../miadi-code/miadi-agent/SPEC.md` | Runtime parity and Hermes-backed `miadi-agent` boundary |
| `../miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` | Runtime work unit shape and human review policy |
| `../miadi-code/miadi-agent/a2a/SPEC.md` | Delegation and source-session continuity |
| `../hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` | External runtime boundary and adapter pattern |
| `../plan-to-episode-pipeline/plan-to-episode-pipeline.spec.md` | Prior one-way plan-to-episode lineage |

## Creative Advancement Scenario

**Desired Outcome**: a future implementation agent can pick one functional space and build it without losing the whole Episode 099 intent.  
**Current Reality**: the plan is rich, but the implementation areas are interwoven.  
**Natural Progression**: name each runtime space, define its contract, and link it to the event pack.  
**Resolution**: Miadi can advance in small runtime slices while preserving review-loop parity.

## Global Acceptance Criteria

- Each space names what it creates, what it consumes, and what authority it has.
- No space except the execution gate can start implementation work.
- Approval and authorization remain separate across all specs.
- A future runtime implementation can map each space to a process, route, worker, or A2A handler.
- Every space can be tested from fixtures before live Assembly Voice, Telegram, or Herdr integration.
