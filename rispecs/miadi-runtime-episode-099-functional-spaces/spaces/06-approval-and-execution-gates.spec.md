# Space 06: Approval and Execution Gates

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime preserves two independent gates: plan approval and execution authorization.

## Current Reality

The Miette perspective names this as the core revision: the system must not assume that hearing "yes, this sounds right" means "go build it."

## Runtime Responsibility

- maintain an approved-plan ledger
- maintain a separate execution-authorization ledger
- reject execution requests without an authorization event
- scope authorized execution to an approved plan path
- produce audit records for gate transitions

## Inputs

- `miadi.plan.approved`
- `miadi.plan.execution.authorized`
- approved plan path
- authorization scope

## Outputs

- approved plan record
- execution authorization record
- rejected execution attempt record
- scoped execution task only after authorization

## Authority

This is the only space that can promote an approved plan into executable work, and only when `miadi.plan.execution.authorized` is valid.

## Acceptance Criteria

- Approval without authorization never creates an execution task.
- Authorization without approved plan path is rejected.
- Authorization without scope is rejected.
- Every gate transition is audit-visible.
