# @miadi/hooks-gateway

An optional service that receives agent hook events, keeps them in a durable ledger, and hands
them to workers and subscribers.

In the Miadi stack, `@miadi/hooks-core` records each agent's hook events on the machine where
the agent runs, with no network. This package is the layer above it for when events need to go
further: replay after a failure, delivery status, subscribers on other hosts, or partners
outside. A duplicate event is recognized and never runs its side effects twice.

Works with:

- `@miadi/hooks-core`: produces the events, and sends them here through `httpSink(url)`.
- `@miadi/hooks-artifact-composer`: meant to subscribe through the gateway's stream seam and
  keep pages up to date from events.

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

## Implemented first slice (0.1.0)

The first slice is a durable boundary where the same event replayed is one run and a revised payload is a new run:

- `createGateway({ ledger, publishers })` — `POST /events` validating the `@miadi/hooks-core` envelope (`schema_version`, `id`, `idempotency_key`, `canonical_event`).
- `GatewayLedger` interface + `MemoryLedger` — duplicate `idempotency_key` returns the **original** event id with a counted attempt and re-runs no side effects; nothing is erased. The Postgres ledger from the SPEC lands behind this interface.
- `StreamPublisher` seam + `createLogWorker()` — the one worker of the slice: it logs received event IDs. Redis/NATS publishers land behind the same seam.
- `httpSink(url)` — an opt-in `@miadi/hooks-core` `HookSink` delivering envelopes to a gateway; receipts and failures surface through callbacks, never silently dropped. Local capture stays network-free.

Tested end to end: a real captured Codex hook line, processed by `hooks-core`'s `codexAdapter`, flows through `httpSink` into the ledger, and its exact replay answers `duplicate, attempts: 2`.

The server answers 422 to an envelope it cannot keep and 500 when the ledger or a publisher failed, and goes on. `httpSink` sends an `https` address over TLS.

Not in this slice, by design: Postgres, Redis/NATS, delivery-status workers, replay cursors, Hookdeck perimeter.

## Durable receiving on one host (0.2.0)

For an ingress that already runs inside a server (Miadi's `/api/factory/review-events` receives the review
service's facts this way):

- `receiveEnvelope(value, { ledger, publishers })` — the same validate, record, dispatch as `POST /events`, in
  process. A fact is recorded before it is dispatched. A redelivery of a fact whose dispatch did not finish
  dispatches it then, once; a redelivery of a dispatched fact runs nothing.
- `JsonlLedger(dir)` — `GatewayLedger` for several processes on one host. `keys/<idempotency key>` is the
  fact: the whole first envelope, written to a temporary file and hard-linked to its name, so two writers
  never both accept it and a key never exists without its fact. `ledger.jsonl` is the append-only history of
  acceptances, duplicate deliveries and dispatches; a torn last line from a crash is skipped. A fact with no
  dispatch in its history is dispatched by its next delivery.
- `inboxPublisher(root, subscriptions)` — one folder per subscriber, one file per event named by its
  idempotency key, created whole in one atomic step. `.handed/<key>` remembers what was handed, so a fact is
  not handed again after the subscriber took its file. A broker publisher replaces it later behind the same
  seam.

## Seats that choose what they hear (0.2.2)

A long-running agent session, a seat, says itself which facts it wants. `seatPublisher(root)` reads the seats'
subscriptions at each event and hands the fact to the inbox of each seat that asked for it:

```
<root>/subscriptions/<seat>.json     what the seat hears; the seat writes it
<root>/inbox/<seat>/<key>.json       a fact not heard yet; the seat moves it away
```

- A line of a subscription names its `ceremony` (the conversation it is for), `events`, `about` (subjects) and
  `accounts` (who may wake it). All must match, without regard to case. A line with no account hears nothing.
- A fact is handed when its envelope carries `payload.heard` with `audience: "public"`. A `restricted` one is handed only
  by a caller that passes `mayRead(seat, envelope, folder)` (0.2.3), and only to the seats for which it answers true.
- A line hears from its `since` to its `ended_at`. A seat that did not renew its file for 30 days (`SEAT_LEASE_DAYS`)
  gets nothing more. What it already has stays.
- The seat makes its own folders. With no `inbox/<seat>/` nothing is written for it.
- A subscription that cannot be read is named to `onProblem` and stops no other seat. A fact that could not be handed to
  one seat is handed to the others, then the publisher throws, so that the next delivery tries again.
  A seat whose subscriptions cannot be opened, or are cut, counts as one (0.2.4): it may have asked for this fact.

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
