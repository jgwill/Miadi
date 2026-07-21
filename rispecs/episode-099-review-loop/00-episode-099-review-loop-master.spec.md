# Episode 099 Review Loop

RISE version: 1.2  
Status: Proposed implementation pack  
Implementation issue: `jgwill/Miadi#456`  
Workspace parent: `miadisabelle/workspace#56`

Episode 099 turns Miadi's plan-to-episode practice into a returnable review loop. A plan is not only transformed into Miette's perspective and audio. It becomes a typed event sequence where Jerry can hear the plan, reply from the field, and have that reply return to the same plan session as a revision or approval decision.

## Desired Outcome

Miadi creates a reliable review loop for agent plans:

1. Composition and plan artifacts become normalized `miadi.*` events.
2. `miette_perspective.md` becomes a typed review artifact with provenance.
3. Hermes or `miadi-agent` creates a section-by-section audio review pack for Jerry.
4. Jerry replies through the chosen review channel.
5. The reply becomes either `miadi.plan.revision.requested` or `miadi.plan.approved`.
6. The event returns to the original plan session and pane.
7. Implementation remains blocked until a later `miadi.plan.execution.authorized` event appears.

The outcome is achieved when a developer can replay the Episode 099 artifacts into a local webhook receiver and see the same event lane, provenance fields, two-gate decision model, and revision loop without reading the original transcript.

## Current Reality

- Miadi already specifies a plan-to-episode pipeline where plan-presentation events become Miette perspectives and listenable episodes.
- Miadi already has webhook history, narrative processing history, A2A specs, and a Hermes-backed `miadi-agent` runtime boundary.
- Episode 099 produced a concrete composition, a sample event file, a Claude plan session, and a revised Miette perspective.
- The revised Miette perspective names the missing structural feature: after audio review, Jerry's reply must return home to the same plan session instead of becoming an unstructured memory.
- Current sample events cover Lane A, the one-way path from composition and plan to perspective/audio request.
- Lane B, the review-return lane, is specified in the revised plan but not yet implemented in Miadi.

## Structural Tension

### Tension 1: Voice exists vs reply returns

Current reality: a plan can produce Miette's perspective and an audio notification request.  
Desired outcome: the reply to that audio returns as a typed event to the original plan session.

### Tension 2: Plan approval vs execution authority

Current reality: human approval language can be ambiguous when agents are eager to proceed.  
Desired outcome: approval and execution authorization are separate event types with separate required fields.

### Tension 3: Sessiondata evidence vs runtime contract

Current reality: evidence lives across `/home/gmusic/.miadi/sessions`, `/src/_sessiondata`, chronicle compositions, and G.Music sample events.  
Desired outcome: a future runtime can implement from this pack alone while still preserving source traceability.

### Tension 4: Prototype script vs productized runtime

Current reality: `miette_claude_plan_perspective_claude.sh` proves the beloved document format but remains a prototype.  
Desired outcome: Miadi treats the perspective as a typed review artifact that can be produced by a script, runtime worker, hook, or future package without changing the event contract.

## Reverse-Engineered Creative Intent

Episode 099 is developer experience infrastructure for field-based development. William and Jerry are shaping a loop where a developer can walk, listen, answer, and steer a plan without sitting at the terminal.

The creative intent is not "send audio." The creative intent is to create a relational development loop:

- the plan session asks for review
- Miette makes the plan understandable and felt
- Assembly Voice or another voice service makes it listenable
- Jerry responds in the channel that fits the field context
- Hermes or `miadi-agent` returns the response to the exact session that asked
- the system pauses at approval until execution is explicitly authorized

## Event Lanes

### Lane A: Composition to review artifact

Lane A preserves the existing Episode 099 sample-event shape:

1. `miadi.composition.manifest.observed`
2. `miadi.composition.clip.added`
3. `miadi.composition.transcription.added`
4. `miadi.composition.image.added`
5. `miadi.plan.ready_for_review`
6. `miadi.miette.perspective.ready`
7. `miadi.assembly.audio_notification.requested`

Lane A is the source and publication lane. It proves that a composition, plan, and perspective can be represented as inspectable events.

### Lane B: Review decision return

Lane B is the Episode 099 upgrade:

1. `miadi.plan.audio_review.requested`
2. `miadi.plan.revision.requested`
3. `miadi.plan.approved`
4. `miadi.plan.execution.authorized`

Lane B is the return lane. It carries Jerry's review result back to the plan session.

## Data Concepts

### Review provenance

Each review-bearing event carries:

- `source_session_id`
- `trace_id`
- `plan_pane_id`
- `plan_path`
- `perspective_path`
- `source_cwd`
- `repo_root`
- `review_mode`
- `target_agent` or `recipient`
- `expected_followup`

### Decision payload

`miadi.plan.revision.requested` carries:

- `revision_summary`
- `user_feedback_ref`
- `requires_exit_plan_mode_rerun: true`

`miadi.plan.approved` carries:

- `approved_plan_path`
- `approved_at`
- `execution_authorized: false`

`miadi.plan.execution.authorized` carries:

- `approved_plan_path`
- `approver`
- `authorization_scope`
- `authorized_at`

## Creative Advancement Scenarios

### Scenario 1: Jerry hears and revises the plan

**Desired Outcome**: Jerry can hear a sectioned review pack and request changes without opening the terminal.  
**Current Reality**: Miette's perspective can be written, but the response path is not encoded.  
**Natural Progression**: Miadi emits `miadi.plan.audio_review.requested`; Hermes delivers sections; Jerry replies; Hermes emits `miadi.plan.revision.requested` with the source session and pane.  
**Resolution**: the original plan session receives a revision event and reruns plan presentation.

### Scenario 2: Jerry approves the plan but not execution

**Desired Outcome**: Jerry can accept a plan design while preserving a later execution gate.  
**Current Reality**: "approved" can be heard by an agent as "go build."  
**Natural Progression**: Hermes emits `miadi.plan.approved` with `execution_authorized: false`; Miadi stores it as accepted design state only.  
**Resolution**: the plan is approved, implementation is still blocked, and the next action is waiting for explicit authorization.

### Scenario 3: Miadi-agent receives webhook work as a chain

**Desired Outcome**: `miadi-agent` can process webhook-triggered work as an intelligent chain while keeping authority visible.  
**Current Reality**: Miadi has webhook routes and A2A contracts, but Episode 099 review decisions are not a runtime workload yet.  
**Natural Progression**: the webhook receiver stores the event, routes it through A2A or a runtime adapter, and `miadi-agent` handles review-pack generation, delivery coordination, or plan-session routing.  
**Resolution**: the runtime becomes an autonomous participant in the loop without owning the human authorization decision.

## Supporting Structures

- JSON schema: `schemas/episode099-review-loop-event.schema.json`
- Event catalog: `fixtures/episode099-event-catalog.json`
- Review prompt: `prompts/section-pack-review.prompt.md`
- Evidence ledger: `01-sessiondata-evidence-ledger.md`
- Implementation plan: `04-parity-and-implementation-plan.spec.md`

## Black-Box Test

An agent can implement this feature without the original sessions when it can:

1. Read this folder.
2. Generate Lane A events from an Episode 099-style composition.
3. Validate Lane B decision events against the schema.
4. Prove `miadi.plan.approved` cannot authorize execution.
5. Route a revision or approval event back to a known `source_session_id` and `plan_pane_id`.
