# Space 01: Event Intake and Schema Parity

Issue: `jgwill/Miadi#457`

## Desired Outcome

Miadi-runtime receives Episode 099 `miadi.*` events, validates them against the review-loop schema, stores raw and normalized records, and exposes route status without triggering downstream execution accidentally.

## Current Reality

Miadi has webhook history and the Episode 099 event schema exists in `../episode-099-review-loop/schemas/episode099-review-loop-event.schema.json`. The runtime still needs a named intake space that owns validation and parity.

## Runtime Responsibility

- receive events from local fixture runs, webhooks, A2A, Redis Streams, or adapter processes
- validate event envelope and gate invariants
- store raw event, normalized event, validation status, and route status
- reject bad approval events where `execution_authorized` is true
- produce deterministic acknowledgments

## Inputs

- Lane A sample events from `/home/gmusic/miadi-chronicle/episode-099b/sample-events.json`
- Lane B review events from workers or synthetic fixtures
- schema from `../episode-099-review-loop/schemas/episode099-review-loop-event.schema.json`

## Outputs

- normalized event ledger
- validation errors
- route acknowledgments
- idempotency keys

## Authority

This space can accept, reject, store, and route. It cannot approve plans and cannot authorize execution.

## Acceptance Criteria

- All 22 observed Lane A sample events can be wrapped or represented.
- Review-loop Lane B events validate against the schema.
- `miadi.plan.approved` with `execution_authorized: true` is rejected.
- Intake can run fully from local fixtures.
