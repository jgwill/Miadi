# @miadi/hooks-gateway

Optional event gateway boundary for Miadi hook events.

`@miadi/hooks-core` is the local-first package: it normalizes agent hook events,
builds canonical envelopes, and records sessiondata. `@miadi/hooks-gateway` is
the optional service layer above it: it receives canonical hook events, records a
durable ledger, routes events to streams, and coordinates workers.

## Intent

Miadi remains local-first. Partners can use `hooks-core` without running a
gateway. Use `hooks-gateway` when events need durable replay, delivery status,
external subscribers, or cross-host coordination.

## Boundary

`hooks-gateway` owns:

- HTTP ingress for `HookEventEnvelope` events from `hooks-core`
- idempotency checks and durable event ledger
- queue/stream publishing to Redis or NATS JetStream
- worker dispatch for plan-insight, interpretation, export, and partner delivery
- delivery status and replay cursors

`hooks-gateway` does not own:

- provider-specific hook behavior
- local JSONL sessiondata writing
- agent runtime execution
- partner-specific business logic

## Infrastructure Shape

- Redis or NATS: event stream and consumer coordination.
- Postgres: durable ledger, idempotency keys, subscriptions, delivery attempts.
- Workers: consume events and perform side effects.
- Hookdeck: optional perimeter for external webhook delivery, retries,
  observability, and partner destination management.

## Hookdeck Position

Hookdeck is not required for local Miadi hooks. It is useful at the perimeter:

- Hookdeck CLI for development forwarding and inspection.
- Managed Hookdeck or Outpost for partner-facing delivery, retries, and
  destination management.

Short version: `hooks-core` defines and records local events; `hooks-gateway`
distributes them; Hookdeck supports external delivery.
