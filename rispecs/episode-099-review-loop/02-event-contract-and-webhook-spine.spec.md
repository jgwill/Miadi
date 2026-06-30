# Event Contract and Webhook Spine

Implementation issue: `jgwill/Miadi#456`

## Desired Outcome

Miadi exposes a stable event contract for Episode 099-style plan review. Any producer can emit the events, and Miadi can validate, store, route, and display them without knowing whether the source was a bash prototype, Claude Code, Hermes, Assembly Voice, Telegram, or a future `miadi-agent` worker.

## Current Reality

- Existing Miadi webhook routes show how GitHub, Notion, SMS, and session hooks can enter the platform.
- Existing Episode 099 sample events prove Lane A event names but do not validate a shared envelope.
- The revised Episode 099 plan specifies Lane B events but does not yet provide a JSON schema or route contract.

## Event Envelope

Every event uses the same top-level envelope:

```json
{
  "event_type": "miadi.plan.approved",
  "event_id": "evt_2606301514_approved_001",
  "occurred_at": "2026-06-30T15:14:15-04:00",
  "episode_key": "ep099b",
  "source": {
    "system": "hermes",
    "agent": "salix",
    "channel": "telegram"
  },
  "provenance": {
    "source_session_id": "9b575026-6bfc-41f9-8922-947ac8f8923b",
    "trace_id": "9b575026-6bfc-41f9-8922-947ac8f8923b",
    "plan_pane_id": "w3:p4",
    "plan_path": "/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/proposed/jerry-approved-this-plan-effervescent-reddy.md",
    "perspective_path": "/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/plans/miette_perspective.md",
    "source_cwd": "/home/gmusic",
    "repo_root": "/home/mia/workspace/repos/jgwill/Miadi"
  },
  "decision": {
    "approved_plan_path": "/src/_sessiondata/9b575026-6bfc-41f9-8922-947ac8f8923b/proposed/jerry-approved-this-plan-effervescent-reddy.md",
    "approved_at": "2026-06-30T15:14:15-04:00",
    "execution_authorized": false
  }
}
```

## Webhook Receiver Behavior

### Route

Recommended route:

`POST /api/miadi/events`

This route may be implemented in Miadi, OpenClaw, Hermes, or a dedicated event gateway. The contract is independent of the host.

### Behavior

1. Receive JSON event.
2. Validate against `schemas/episode099-review-loop-event.schema.json`.
3. Reject invalid approval events where `decision.execution_authorized` is not `false`.
4. Store the raw event and validation result.
5. Derive route targets:
   - composition events -> chronicle/event store
   - perspective-ready events -> review pack generator
   - audio-review events -> voice/Telegram delivery service
   - revision-requested events -> original plan session or operator queue
   - plan-approved events -> accepted plan ledger
   - execution-authorized events -> execution queue
6. Emit a platform-visible acknowledgment with `event_id`, `event_type`, `route_status`, and `next_action`.

### Storage Shape

The canonical event record contains:

- raw event
- normalized envelope
- validation status
- route status
- derived correlation keys
- audit timestamps
- idempotency key

Recommended idempotency key:

`{event_type}:{episode_key}:{source_session_id}:{plan_pane_id}:{event_id}`

## Event Type Semantics

### `miadi.miette.perspective.ready`

Signals that a Miette perspective exists and can be reviewed.

Required meaning:

- `perspective_path` points to the actual perspective artifact.
- `plan_path` points to the plan that perspective interprets.
- `source_session_id` and `plan_pane_id` identify the session that should receive later review decisions.

### `miadi.plan.audio_review.requested`

Requests a sectioned audio pack for a plan and perspective.

Required meaning:

- the review pack is for human listening, not execution
- `review_mode` should be `section_pack`
- `expected_user_reply` names the response vocabulary, such as `revise`, `approve`, or `authorize execution`

### `miadi.plan.revision.requested`

Returns human feedback to the plan session.

Required meaning:

- `requires_exit_plan_mode_rerun` is `true`
- `revision_summary` explains what should change
- the receiver is the original plan session or a durable queue watched by that session

### `miadi.plan.approved`

Records that the plan design is accepted for later use.

Required meaning:

- `decision.execution_authorized` is always `false`
- no runtime may start implementation from this event
- this event can update a plan ledger, not an execution queue

### `miadi.plan.execution.authorized`

Records explicit later permission to execute.

Required meaning:

- `authorization_scope` is bounded
- `approved_plan_path` points to the approved plan
- the event is generated only by an authorized human or explicit human-mediated channel

## Creative Advancement Scenario: Event returns home

**Desired Outcome**: a spoken review can find its way back to the plan that asked for it.  
**Current Reality**: the saved Miette perspective can be heard or read, but follow-up action depends on manual memory.  
**Natural Progression**: stable provenance fields travel with the event from perspective to audio pack to reply event.  
**Resolution**: Miadi can route the review result back to `source_session_id` and `plan_pane_id`.

## Acceptance Criteria

- Lane A events from the existing sample file remain valid or can be losslessly wrapped into the new envelope.
- Lane B events validate against the schema.
- `miadi.plan.approved` with `execution_authorized: true` fails validation.
- `miadi.plan.execution.authorized` cannot be accepted without `authorization_scope`.
- The route produces an inspectable ack for every received event.
