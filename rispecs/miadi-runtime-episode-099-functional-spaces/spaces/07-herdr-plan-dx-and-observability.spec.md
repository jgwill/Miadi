# Space 07: Herdr Plan DX and Observability

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime keeps the plan review loop observable through files, events, ledgers, and route statuses so the Herdr/tmux pane is useful but not the hidden source of truth.

## Current Reality

The revised plan names pane `ep099-plan` and pane ID `w3:p4`, but also requires the workflow to remain observable through files/events rather than hidden pane state.

## Runtime Responsibility

- store a plan-session ledger keyed by `source_session_id` and `plan_pane_id`
- record review pack, reply, revision, approval, and authorization state
- require a fresh plan presentation after revision
- preserve paths to revised plan and updated Miette perspective
- expose enough state for operator tools to resume the loop

## Inputs

- source session ID
- plan pane ID
- plan path
- perspective path
- decision events
- route acknowledgments

## Outputs

- review-loop ledger
- plan-session resume manifest
- operator-visible status
- handoff manifest for future agents

## Authority

This space records and displays state. It cannot approve or execute.

## Acceptance Criteria

- A future agent can resume from ledger state without live tmux scrollback.
- Revisions require a new plan artifact and updated perspective reference.
- Pane IDs are treated as routing metadata, not as hidden truth.
- No execution command is launched during review rehearsal.
