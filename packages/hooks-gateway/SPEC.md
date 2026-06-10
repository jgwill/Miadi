# @miadi/hooks-gateway SPEC

## Desired Outcome

Create an optional gateway service that receives canonical events from
`@miadi/hooks-core` and makes them durable, replayable, and deliverable to local
workers or external partners.

## Current Reality

`@miadi/hooks-core` already defines the event envelope, adapters, runtime, CLI,
and pluggable sinks. Local JSONL capture works without a gateway.

## Minimal Contract

Input:

```text
POST /events
Content-Type: application/json
Body: HookEventEnvelope
```

Required behavior:

1. Validate the envelope schema version.
2. Reject duplicate `idempotency_key` values without re-running side effects.
3. Store the event in Postgres.
4. Publish the event to Redis or NATS.
5. Let workers acknowledge, fail, retry, or mark delivery status.

## Components

| Component | Role |
|---|---|
| HTTP receiver | Accepts canonical events from `hooks-core` sinks. |
| Postgres ledger | Stores events, idempotency keys, subscriptions, delivery attempts, replay cursors. |
| Redis or NATS stream | Provides consumer coordination and replayable work queues. |
| Worker process | Runs plan-insight, observer/interpreter, export, and partner delivery jobs. |
| Hookdeck perimeter | Optional external delivery layer for partner destinations and webhook observability. |

## Non-Goals

- Replacing `hooks-core`
- Requiring network access for local hook capture
- Embedding provider-specific agent logic
- Choosing one broker forever
- Running partner business logic inside the gateway core

## First Implementation Slice

Implement only:

- `POST /events`
- Postgres idempotency table
- one stream publisher, Redis or NATS
- one worker that logs received event IDs
- a `hooks-core` HTTP sink integration test
