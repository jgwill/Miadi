# Space 05: Human Reply Return Bridge

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime can receive Jerry's review reply, classify it, and return a structured decision event to the source plan session or session inbox.

## Current Reality

The revised plan says Jerry's reply must not become a loose note. It must become `miadi.plan.revision.requested` or `miadi.plan.approved`, tied to the original session and pane.

## Runtime Responsibility

- receive reply references from Telegram or another review channel
- classify reply as revision, approval, execution authorization, or unclear
- emit the correct `miadi.plan.*` decision event
- route revision or approval to the source plan session queue
- require clarification for ambiguous replies

## Inputs

- human reply text or audio transcript
- review pack manifest
- source session provenance
- expected reply vocabulary

## Outputs

- `miadi.plan.revision.requested`
- `miadi.plan.approved`
- clarification-needed event or status
- source-session route record

## Authority

This space can classify approval and revision. It cannot convert ordinary approval into execution authorization.

## Acceptance Criteria

- "approve plan" emits `miadi.plan.approved` with `execution_authorized: false`.
- "revise" emits `miadi.plan.revision.requested` with `requires_exit_plan_mode_rerun: true`.
- ambiguous "yes" becomes approval only or clarification-needed, not execution.
- route output includes `source_session_id`, `trace_id`, and `plan_pane_id`.
