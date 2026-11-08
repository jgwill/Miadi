# Langfuse Producer Adapter — RISE Extension

**Status:** #637 IMPLEMENTED / #638 ENVISIONED, NOT IMPLEMENTED

**Version:** 0.2.0

**Updated:** 2026-09-02

**Tracking:** [jgwill/Miadi#637](https://github.com/jgwill/Miadi/issues/637), [jgwill/Miadi#638](https://github.com/jgwill/Miadi/issues/638)

**Master contract:**
[`rispecs/events/00-miadi-event-spine.rispec.md`](../events/00-miadi-event-spine.rispec.md)

This document specifies one external producer adapter. Langfuse does not define
Miadi's event vocabulary, envelope, gateway, broker, consumers, or Event Inbox.
Miadi-native compositions and workflows, agent hooks, GitHub, Notion, callbacks,
Chronicle practices, and future providers may enter the same spine through their
own adapters.

## Desired result

The Langfuse adapter can preserve a person-selected context now and, later,
discover new resources on a modest schedule. It maps those facts into the
provider-neutral Miadi event contract without hiding provider logic in an API
route, copying sensitive content by default, or turning every observation into
a Chronicle episode.

## R — Reverse engineering

### What Langfuse actually publishes

Langfuse Web Callouts are manual actions. A project member invokes a configured
action from a trace, observation, or session; Langfuse then sends a synchronous
v1 identifier envelope. Creating a trace or observation does not invoke the
callout. Delivery must receive a 2xx response within five seconds, is not
retried, and has no Langfuse delivery log.

Other automation surfaces are narrower:

- prompt webhooks publish prompt-version `created`, `updated`, and `deleted`
  actions;
- alert webhooks publish `monitor-alert` events;
- neither is a general stream of observations, traces, datasets, or dataset
  items.

The current Langfuse versions are surface-specific, not one "API v5":

- JavaScript/TypeScript SDK v5;
- Observations API v2;
- Scores API v3;
- Langfuse v4 data model and OpenTelemetry ingestion version 4.

### What Miadi and CoAIA have now

`POST /api/workflow/langfuse/webhook` implements #637. It authenticates with
the Miadi writer bearer token, validates the Web Callout v1 payload, stores a
privacy-bounded `langfuse.web-callout` record in Redis, appends its key to a
bounded queue, and responds only after preservation succeeds.

`coaiajs@0.4.2` is the current global CLI on Gaia and uses the Langfuse JS SDK
v5. Measured against the Ceremony project:

- `fuse traces list` supports `--from`, `--to`, `--cursor`, and `--limit` and
  returns a cursor;
- `fuse prompts list` exposes prompt names, version numbers, and last-update
  timestamps, but its JSON shape differs from the other list commands;
- `fuse datasets list` is pageable;
- no observation-list command or dataset-item list command is exported.

Miadi has an older transitive `coaiajs@0.1.2` through `mia-co`. That nested copy
is not a reason to add or upgrade a dependency while only drafting the
boundary. Provider-read requirements belong first in `jgwill/coaiajs`.

An older Live Story Monitor spec mentions Langfuse polling, but its integration
is explicitly a placeholder. It uses an obsolete trace-oriented sketch and
defines no checkpoint, overlap window, pagination completion, privacy floor, or
idempotency rule. It is an ancestor, not an implementation contract.

### Structural tension

- **Current reality:** Miadi can receive a deliberate callout, while most
  Langfuse resources change silently from Miadi's perspective.
- **Desired state:** one bounded discovery cycle exposes new resource identities
  as replay-safe events every fifteen minutes.
- **Natural progression:** preserve manual selection -> make provider reads
  complete in CoAIA -> run one baseline-only discovery cycle -> prove replay
  safety -> schedule that same command.

## I — Intent

The automatic mechanism will be a **discovery loop**, not a synthetic webhook.
It may truthfully say when Miadi first observed a provider resource; it must not
claim to know the exact moment Langfuse created it.

The first implementation optimizes for recoverability and legibility:

- one Langfuse project;
- one executable discovery command;
- one fifteen-minute cron entry containing no domain logic;
- one atomic checkpoint;
- one normalized publisher port with a replaceable transport adapter;
- metadata and relations by default, content only by later explicit retrieval.

## S — Specification

### 1. Manual callout boundary (#637)

The route remains small. It does not fetch Langfuse objects, run interpreters,
spawn shell hooks, poll, or schedule work inside the five-second request path.
Its stored identifier envelope is the later enrichment seam.

### 2. Discovery cycle (#638)

One future command performs exactly one cycle:

1. acquire a single-flight lock;
2. read the last acknowledged checkpoint;
3. establish one immutable cycle end time;
4. query each resource through `coaia fuse ... --json`, using bounded time
   windows and pagination where available;
5. normalize and sort candidates deterministically;
6. discard identities already acknowledged;
7. send one event batch to the configured sink;
8. atomically advance the checkpoint only after the sink acknowledges it;
9. print a receipt containing counts, cursors, window, checkpoint, and status.

The scheduler invokes this command every fifteen minutes. It contains no API
calls, parsing, event naming, or checkpoint mutation of its own.

### 3. Baseline, overlap, and replay

- The first run records a baseline and emits no historical flood unless an
  operator explicitly selects `--backfill`.
- Later cycles include a bounded overlap behind the checkpoint so provider
  processing delay and one missed cron run do not create gaps.
- An event identity is deterministic from Langfuse project ID, resource kind,
  provider resource ID, and version where the provider versions the resource.
- Re-reading the same resource is a no-op at the sink.
- Every page must be exhausted before the related checkpoint advances.
- A partial failure leaves the prior checkpoint authoritative and exits
  non-zero; the next cycle safely retries the same window.

### 4. Adapter event vocabulary

The first closed vocabulary is:

| Event                                | Provider identity                                                 |
| ------------------------------------ | ----------------------------------------------------------------- |
| `langfuse.prompt.discovered`         | project + prompt name                                             |
| `langfuse.prompt-version.discovered` | project + prompt name + version                                   |
| `langfuse.observation.discovered`    | project + observation ID                                          |
| `langfuse.trace.discovered`          | project + trace ID, derived when a logical root is first observed |
| `langfuse.dataset.discovered`        | project + dataset ID                                              |
| `langfuse.dataset-item.discovered`   | project + dataset-item ID                                         |

Every event is mapped into the master `MiadiEventEnvelope` and carries the
provider identity, parent/relation IDs when present, provider timestamps,
`observed_at`, project ID, schema version, and idempotency key. The adapter
payload excludes prompt bodies, observation input and output, metadata blobs,
and dataset-item content. A consumer that needs content retrieves it later
under its own authority and retention contract.

### 5. Ownership

| Owner                      | Owns                                                                       | Does not own                                  |
| -------------------------- | -------------------------------------------------------------------------- | --------------------------------------------- |
| `jgwill/coaiajs`           | Langfuse SDK/API selection, bounded reads, pagination, stable machine JSON | cron, Miadi checkpoints, Chronicle projection |
| Miadi discovery command    | cadence contract, overlap, checkpoint, normalization, receipts             | provider SDK details, interpretation          |
| `@miadi/hooks-core`        | canonical hook facts and candidate provider-neutral base envelope           | polling and provider clients                  |
| `@miadi/hooks-gateway`     | optional idempotency ledger, queue, replay, worker dispatch                | Langfuse queries                              |
| `@miadi/hooks-interpreter` | optional interpretation after events exist                                 | discovery truth                               |
| `passages`                 | optional projection of selected events into an existing episode            | polling or automatic episode birth            |

`HookEventSource` currently permits only `agent` and `terminal`. Integration
must either generalize it into the master envelope or adapt it at the gateway;
it must not disguise Langfuse as an agent. Any temporary narrow sink remains an
adapter implementation detail, not a second event architecture.

### 6. Event transport is an adapter, not the architecture

The Upstash Redis record and list used by #637 are a durable mailbox for the
manual callout. They are not the future streaming substrate and do not define
the discovery event contract.

The discovery command publishes through one narrow port:

```ts
interface EventPublisher {
  publish(batch: DiscoveryEventBatch): Promise<PublishReceipt>;
}
```

The batch carries stable event IDs, idempotency keys, schema version, subject,
project/resource routing keys, and privacy-bounded payloads. The receipt names
which events the adapter durably acknowledged. Only that acknowledgement lets
the discovery checkpoint advance.

Candidate Miadi-Stack adapters include:

| Hosted application          | Useful posture                                                | Difference the adapter must preserve                    |
| --------------------------- | ------------------------------------------------------------- | ------------------------------------------------------- |
| NATS JetStream              | lightweight subjects, durable streams, pull consumers, replay | stream/subject naming, durable consumer acknowledgement |
| Kafka or Redpanda           | partitioned, retained event log with broad ecosystem support  | partition key, offsets, consumer groups, retention      |
| RabbitMQ                    | exchanges, queues, routing keys, explicit acknowledgements    | exchange/queue binding and redelivery semantics         |
| Redis Streams               | transitional Redis-native stream with consumer groups         | stream IDs, trimming, pending-entry recovery            |
| Upstash Redis records/lists | simple serverless persistence for #637                        | no claim of broker-grade streaming or replay            |

The master event-spine spec owns the provider-neutral envelope contract.
`@miadi/hooks-core` may implement its types/builders and
`@miadi/hooks-gateway` is the natural host for broker connections, idempotency,
replay, and worker dispatch. Langfuse polling must know neither broker
credentials nor broker-specific APIs.

The contract guarantees durable acknowledgement, deterministic identity,
privacy bounds, and observable failure. It does **not** pretend that NATS,
Kafka, RabbitMQ, and Redis provide identical ordering or delivery semantics.
Those capabilities remain explicit in each adapter and its deployment receipt.

### 7. Requirements for `jgwill/coaiajs`

Before Miadi writes provider-specific workarounds, CoAIA should expose:

- `fuse observations list` over Observations API v2 with `fromStartTime`,
  `toStartTime`, cursor, limit, and field-group selection;
- `fuse dataset-items list` with dataset filter and complete pagination;
- one stable `{ data, meta }` JSON list shape across prompts, datasets,
  observations, and dataset items;
- prompt version identities and update timestamps sufficient for snapshot
  comparison;
- non-zero, categorized exits for configuration, network, and HTTP failures.

These requirements should become linked `jgwill/coaiajs` issues when #638
enters implementation. No Miadi dependency change is required by this spec.

## E — Exportation

### Small delivery sequence

1. **Delivered now:** #637 manual callout preservation and tests as the first
   external producer adapter.
2. **Spine proof first:** adapt one Miadi-native event and the Callout event to
   the same master envelope and Event Inbox.
3. **Provider contract next:** open the exact CoAIA capability issues from
   section 7.
4. **First discovery executable:** run one baseline-only discovery cycle by hand and
   inspect its receipt.
5. **Replay proof:** rerun the same cycle and observe zero new events.
6. **Adapter proof:** publish the same fixture through the local default and one
   broker adapter without changing discovery logic.
7. **Schedule last:** install a fifteen-minute cron entry that invokes the same
   proven command.

No UI, event broker, automatic interpretation, content replication, or episode
creation belongs in the first discovery slice.

### Acceptance

- #637 remains responsive within the Langfuse timeout and stores before ack.
- A discovery cycle can be run manually without cron.
- First-run baseline and explicit backfill are distinguishable.
- Repeated and overlapping windows produce no duplicate event.
- Failed or incomplete pagination never advances the checkpoint.
- Default events contain no prompt, trace, or dataset-item content.
- The scheduler is replaceable because all behavior lives in the command.
- Replacing the event transport changes an adapter and deployment config, not
  Langfuse discovery or event identity.
- Generic spine, gateway, and Inbox code does not import Langfuse event names.
- No Langfuse event creates or selects a Chronicle episode automatically.

## Provenance and kinship

- [Langfuse Web Callouts](https://langfuse.com/docs/observability/features/web-callouts)
- [Langfuse Observations API v2](https://langfuse.com/docs/api-and-data-platform/features/observations-api)
- [Langfuse Public API](https://langfuse.com/docs/api-and-data-platform/features/public-api)
- [Langfuse Query via SDKs](https://langfuse.com/docs/api-and-data-platform/features/query-via-sdk)
- [`miadi-chronicle:060`](miadi-chronicle:060) — observe-before-submit and resumable agent lanes
- [`miadi-chronicle:078`](miadi-chronicle:078) — CoAIA Fuse as a readable witness layer
- `rispecs/events/00-miadi-event-spine.rispec.md` — governing multi-producer contract
- `rispecs/live-story-monitor/05-integration-points.spec.md` — prior placeholder
- `packages/hooks-core/docs/distributed-event-architecture.md` — envelope/sink/gateway ownership
