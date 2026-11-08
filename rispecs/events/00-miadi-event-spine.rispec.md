# Miadi Event Spine — RISE Master Specification

**Status:** ENVISIONED; first producer adapter delivered by #637

**Version:** 0.1.0

**Updated:** 2026-09-02

**Tracking:** [jgwill/Miadi#420](https://github.com/jgwill/Miadi/issues/420), [jgwill/Miadi#607](https://github.com/jgwill/Miadi/issues/607)

## Desired result

Miadi has one provider-neutral event spine through which its own activity and
activity observed from other systems become durable, replay-safe events. A
small Event Inbox can show what entered the spine without making any producer,
broker, interpreter, viewer, or Chronicle episode the owner of the whole flow.

Langfuse is one external producer adapter. It does not define the spine.

## R — Reverse engineering

### Event-producing relations already exist

Miadi already receives or creates several families of activity:

| Producer family | Examples | How Miadi learns of it |
| --- | --- | --- |
| Miadi-native | composition created or advanced, workflow transition, review requested, passage staged, Chronicle attention changed | application code emits at the committed state boundary |
| Agent/runtime | session, prompt, tool, approval, handoff, terminal pane | agent hooks and runtime adapters |
| External push | GitHub, Notion, SMS callback, Langfuse Callout, future webhooks | authenticated HTTP adapters |
| External discovery | new prompt version, trace, dataset item, or another provider resource without a webhook | checkpointed scheduled adapters |
| Derived | interpretation, projection, correlation, completion assessment | consumers emit a new event linked to its causes |

These producers do not share one payload shape, delivery mechanism, or
retention contract. Existing API routes and shell hooks preserve useful local
truth, but the relations between their events are not consistently durable,
queryable, or replayable.

### Existing package truth

- `@miadi/hooks-core` owns the current agent/terminal `HookEventEnvelope` and
  canonical hook taxonomy. It does not yet represent Miadi-native or arbitrary
  external sources.
- `@miadi/hooks-gateway` already names the optional durable boundary, but its
  runtime still accepts the hook-specific envelope and its ledger is not a
  production event store.
- `@miadi/hooks-interpreter` reads heterogeneous captured material and derives
  meaning. It is a consumer, not the authority for whether an event occurred.
- `@miadi/passages` and Chronicle practices may project selected relations, but
  receiving an event must never create or select an episode automatically.
- Asterion has an Events view and can become a useful read model. Its database
  and UI are not the spine, first-witness ledger, or broker.

### Structural tension

- **Current reality:** many useful events exist, but each integration tends to
  name its own storage and flow.
- **Desired state:** Miadi-native and external events enter one understandable
  circulation while keeping their distinct origins and privacy contracts.
- **Natural progression:** name the common envelope -> adapt two unlike
  producers -> preserve them idempotently -> project one inbox -> add broker
  adapters only when delivery needs them.

## I — Intent

Create a small integration spine, not a universal platform rewrite.

The first concrete feature is a **Miadi Event Inbox**: a human can see a
Miadi-native event beside an external event, inspect their source and subject,
and follow correlation/causation links. The Inbox reads a projection; producers
never write its view model directly.

The spine holds these boundaries:

1. a producer adapter reports what happened in its own domain;
2. a canonical envelope gives the report stable identity and relations;
3. the gateway durably witnesses and deduplicates it before acknowledging;
4. transport adapters deliver it to independent consumers;
5. consumers project or derive new events without rewriting the original.

## S — Specification

### 1. Canonical envelope

The future `MiadiEventEnvelope` is a provider-neutral base contract. It may be
implemented by generalizing `HookEventEnvelope` or by adapting hook envelopes
at the gateway; the migration must preserve current hook behavior.

Minimum fields:

```ts
type MiadiEventEnvelope = {
  id: string;                 // stable identity for this occurrence
  schema_version: string;
  event_type: string;         // namespaced fact, e.g. miadi.composition.created
  source: {
    kind: "miadi" | "agent" | "terminal" | "external" | "derived";
    system: string;
    instance?: string;
  };
  subject: { kind: string; id: string };
  occurred_at?: string;       // producer time, absent when unknowable
  observed_at: string;        // when Miadi first witnessed it
  actor?: { kind: string; id?: string };
  correlation_id?: string;
  causation_id?: string;
  idempotency_key: string;
  privacy: { classification: string; content_included: boolean };
  payload: unknown;
  routing?: Record<string, string>;
};
```

Rules:

- `occurred_at` and `observed_at` remain distinct; polling cannot invent a
  provider occurrence time.
- Replay of one delivery retains the same idempotency key. Two intentional
  human actions remain two occurrences even when they select the same subject.
- Correlation groups related work. Causation names the event that directly led
  to a derived event.
- Payloads carry the smallest useful metadata. Sensitive content requires an
  explicit producer/consumer authority and retention contract.
- Event type namespaces identify the source domain; they do not create a
  separate transport architecture for each provider.

### 2. First producer set

The first end-to-end proof uses two genuinely different producers:

- one Miadi-native event, initially `miadi.composition.created` or the nearest
  existing committed composition transition;
- one external event, initially `langfuse.web-callout` from #637.

Both are adapted to the base envelope and accepted by the same gateway
contract. The proof is incomplete if generic code imports Langfuse vocabulary
or if Miadi-native code writes directly to the Inbox.

Later adapters may add GitHub, Notion, callbacks, agent hooks, Chronicle
attention, scheduled discovery, and additional Miadi application transitions
without changing the envelope's ownership.

### 3. First-witness and delivery flow

```text
producer -> source adapter -> canonical envelope -> hooks-gateway ledger
                                                   |
                                                   +-> broker adapter
                                                       |-> Event Inbox / Asterion projector
                                                       |-> hooks-interpreter
                                                       |-> passages / bounded Chronicle projection
                                                       +-> other consumers
```

- The gateway returns acknowledgement only after durable, idempotent
  preservation.
- A projector can be rebuilt by replay; it is not the only copy of an event.
- `hooks-interpreter` emits derived events with causation links and never
  overwrites source truth.
- Asterion may host the first Events projection, but producers do not know its
  database schema or URL.
- No event automatically becomes a Chronicle episode. A human or later
  ceremony selects what deserves that relation.

### 4. Event broker/streaming platform adapters

The spine exposes a small publisher/consumer boundary. Deployment can begin
with the simplest durable local path and later add NATS JetStream, Kafka or
Redpanda, RabbitMQ, or Redis Streams without renaming the domain events.

Each adapter declares its actual guarantees: acknowledgement point, ordering
scope, retention, replay, redelivery, dead-letter behavior, and consumer
position. The contract does not flatten those platforms into a fictional
lowest common denominator. Upstash records/lists remain a narrow mailbox, not
the definition of streaming.

### 5. Ownership

| Boundary | Owns | Does not own |
| --- | --- | --- |
| producer adapter | source authentication, source schema, truthful mapping | durable global log, views |
| `@miadi/hooks-core` | canonical hook facts; candidate base envelope/builders | brokers, provider APIs |
| `@miadi/hooks-gateway` | first witness, idempotency, replay, transport ports | domain interpretation, UI |
| broker adapter | platform-specific publish/consume semantics and receipts | event meaning |
| `@miadi/hooks-interpreter` | derived meaning linked by causation | ingestion truth |
| Event Inbox / Asterion | queryable projection and human inspection | source authority, broker behavior |
| `@miadi/passages` / Chronicle | selected, privacy-bounded narrative relations | automatic episode birth |

### 6. Minimal delivery slices

1. Finalize the base envelope as a contract and fixtures, without changing live
   producers.
2. Adapt one Miadi composition transition and the existing Langfuse Callout.
3. Preserve both through one durable idempotency boundary.
4. Project both into a minimal Event Inbox, potentially through Asterion's
   existing Events surface.
5. Prove replay by resubmitting a stored delivery and rebuilding the projection.
6. Add one broker adapter only when a second independent consumer needs fanout.
7. Add scheduled provider discovery as another producer, not as spine logic.

## E — Exportation

### Acceptance

- The Inbox shows at least one Miadi-native event and one external event using
  the same base contract while retaining their distinct sources.
- Replaying the same delivery creates no duplicate ledger fact or projection.
- Two intentional selections of the same external subject remain distinguishable.
- A derived interpretation links to, but cannot mutate, its cause.
- Removing or rebuilding the Inbox does not destroy the durable event history.
- Switching broker adapters changes configuration and adapter code, not
  producer event names or domain payloads.
- No event creates a Chronicle episode without a separate human-governed act.

### Issue and episode relations

- [jgwill/Miadi#420](https://github.com/jgwill/Miadi/issues/420) — gateway and
  transport boundary.
- [jgwill/Miadi#607](https://github.com/jgwill/Miadi/issues/607) — event/pane
  identity, durable log, interpreter, and overseer path.
- [jgwill/Miadi#637](https://github.com/jgwill/Miadi/issues/637) — first
  external manual producer adapter.
- [jgwill/Miadi#638](https://github.com/jgwill/Miadi/issues/638) — scheduled
  Langfuse discovery producer.
- [miadisabelle/asterion#1](https://github.com/miadisabelle/asterion/issues/1)
  — Asterion package integration and Events projection seam.
- `miadi-chronicle:090` — event-spine design witness.
- `miadi-chronicle:311` — relational software factory context.
- `miadi-chronicle:060` and `miadi-chronicle:078` — older Asterion/CoAIA Fuse
  lineage to reassess, not governing runtime contracts.
