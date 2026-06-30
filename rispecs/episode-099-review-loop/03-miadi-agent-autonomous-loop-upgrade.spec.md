# Miadi-Agent Autonomous Loop Upgrade

Implementation issue: `jgwill/Miadi#456`

## Desired Outcome

`miadi-agent` becomes the runtime participant that can process Episode 099 webhook events as an intelligent chain while preserving human authority. It can observe, analyze, plan, and prepare actions, but it executes only inside the scope authorized by a separate `miadi.plan.execution.authorized` event.

## Current Reality

- `rispecs/miadi-code/miadi-agent/SPEC.md` defines `miadi-agent` as a Hermes-backed runtime boundary.
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md` defines A2A as the coordination surface between Miadi and runtime execution.
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` identifies `runtime/hermes-agent` as the isolated execution envelope.
- Episode 099 supplies the first concrete webhook-driven chain that needs this boundary: plan perspective -> audio review -> human decision -> return-to-plan -> later execution authorization.

## Runtime Role Split

### Miadi platform owns

- event receiver and validation
- event ledger and route status
- policy over which event types can update state
- human authority model
- UI/API visibility into review state

### `miadi-agent` owns

- review-pack preparation
- channel-specific delivery requests
- parsing human review replies into candidate decision events
- routing revision/approval events back to the source session or queue
- generating follow-up work proposals after execution authorization

### Human owns

- plan approval
- execution authorization
- revision intent
- scope boundaries for action

## MAPE-K Interpretation

Episode 099 maps directly to the existing MAPE-K runtime model:

| MAPE-K part | Episode 099 responsibility |
|---|---|
| Monitor | Observe `miadi.*` webhook events, sessiondata paths, and review channel replies |
| Analyze | Classify whether a reply requests revision, approves the plan, or authorizes execution |
| Plan | Prepare next event and route target without collapsing gates |
| Execute | Deliver review packs, post route events, or act only after execution authorization |
| Knowledge | Store provenance, source session, plan pane, approved plan path, and decision ledger |

## Chain Model

The chain is intentionally narrow:

```text
composition/plan event
  -> perspective ready
  -> review pack requested
  -> voice/channel delivery
  -> human reply observed
  -> revision requested OR plan approved
  -> source plan session updated
  -> later execution authorized
  -> scoped implementation task
```

The chain can be implemented with A2A, a persistent Hermes worker, a webhook transform, or an operator-attached tmux session. The event contract stays the same.

## Required Runtime Behaviors

### 1. Review-pack generator

**Behavior:** Given a `miadi.miette.perspective.ready` event, read the plan and perspective references, split the perspective into reviewable sections, and produce a `miadi.plan.audio_review.requested` event.

**Output:** event plus section list.  
**Authority:** no execution authority.

### 2. Channel coordinator

**Behavior:** Given an audio-review request, ask the configured voice or messaging service to deliver a section pack to Jerry.

**Output:** delivery ack and user reply reference.  
**Authority:** no execution authority.

### 3. Reply interpreter

**Behavior:** Given Jerry's reply, classify it into:

- revise plan
- approve plan
- authorize execution
- ambiguous, needs human clarification

**Output:** a candidate decision event.  
**Authority:** the interpreter cannot infer execution authorization from approval language.

### 4. Plan-session router

**Behavior:** Given a revision or approval event, route it to the source plan session or durable source-session queue identified by `source_session_id` and `plan_pane_id`.

**Output:** route status and visible ack.  
**Authority:** revision and approval only.

### 5. Execution gatekeeper

**Behavior:** Given an authorization event, verify scope, approver, approved plan path, and policy before any implementation task is started.

**Output:** scoped execution task or rejection.  
**Authority:** only this component can convert an approved plan into executable work.

## Creative Advancement Scenario: Autonomous but accountable

**Desired Outcome**: Miadi-agent can run the loop without a human manually carrying files between panes.  
**Current Reality**: the human can see the plan and Miette perspective, but the review loop is manual.  
**Natural Progression**: webhook events carry exact provenance; the runtime performs mechanical routing and interpretation while preserving explicit human gates.  
**Resolution**: autonomy increases because the loop is encoded, and accountability increases because authority is visible as data.

## Non-Goals

- Do not auto-execute from `miadi.plan.approved`.
- Do not make Telegram, Assembly Voice, or Claude Code mandatory dependencies.
- Do not require a live tmux pane for correctness.
- Do not make `miette_perspective.md` format the only possible perspective format; preserve it as the current beloved artifact.

## Acceptance Criteria

- `miadi-agent` can consume a perspective-ready event and produce an audio-review request.
- `miadi-agent` can classify a reply into revision, approval, authorization, or clarification-needed.
- Approval events cannot enter the execution queue.
- Authorization events include scope and are auditable.
- A2A or equivalent runtime routing preserves `trace_id`, `source_session_id`, and `plan_pane_id`.
