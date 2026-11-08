# Distributed Event Architecture Direction

> Created: 2026-06-06
> Package: `@miadi/hooks-core`
> Branch session provenance: `20260606_001803_e3bb18`
> Session plan:
> `/src/_sessiondata/115ca9f3-ed93-4a1d-a4b0-cbcee57fc646/plans/session_115ca9f3-ed93-4a1d-a4b0-cbcee57fc646_2606021501.md`

This note is a pickup artifact for the multi-agent hook migration. It answers
the immediate architecture questions without forcing the project to choose a
full event platform before the event contract exists.

## Current Reality

`@miadi/hooks-core` currently contains:

- **Canonical Event Taxonomy**: Unified event names across agents.
- **CLI entry point**: `miadi-hooks` CLI for hook integration.
- **Event Envelope**: Standardized `HookEventEnvelope` with idempotency.
- **Adapters**: Normalization for all 5 major agents.
- **Payload Normalization**: JSON validation and metadata stamping.
- **Sessiondata helpers**: Logic to resolve session directories and append JSONL.
- **Sink abstraction**: `HookSink` interface with `fileSink` implementation.
- **Git Validator**: TypeScript port of the git command safety rules.

It does not yet contain:

- full plan-insight integration (Phase 4)
- HTTP/Queue gateway implementation (Phase 6)

The important architectural constraint from the repository contract is that
Miadi platform code owns routing, persistence, product state, and launch policy,
while provider shims own provider-specific invocation details. `hooks-core`
should therefore become the stable ingestion contract and local adapter package,
not a hidden monolithic runtime.

The terminal-observation foundation now sits below this package:
`/src/Miadi/foundations/tide-runtime-tmuxai/`. That packet grounds
`tide-runtime` as the tmux terminal sensor/harness layer that observes panes,
scores risk, requests approval, executes in isolated panes, and recaptures
results. TmuxAI is a proof pattern for that harness, not a package dependency.

## What This Instance Can Do

Useful work for this area falls into five buckets:

1. Port the legacy hook behavior into `hooks-core`: payload reading, stamping,
   session ID resolution, JSONL writing, aliases, and trace appends.
2. Define the canonical event envelope and adapter contract so future sinks can
   be added without changing every hook.
3. Create a migration-safe CLI: `miadi-hooks <agent> <native-event>`, first with
   file output parity, later with optional HTTP/queue delivery.
4. Prepare the distributed architecture: event IDs, idempotency keys, retry
   semantics, sink contracts, queue boundaries, and replay expectations.
5. Ground the architecture academically by creating a dedicated foundations
   packet for event-driven architecture, webhook/event-destination standards,
   distributed systems, observability, and multi-agent coordination.

## Layer Model

The architecture has three intentionally separate layers:

| Layer | Role | Does not own |
|---|---|---|
| `tide-runtime` sensor/harness | tmux pane roles, terminal capture, observe->approve->exec->recapture loops, prepare/watch modes, squash/budget summaries, risk scoring, and terminal handoff anchors. | canonical cross-agent schema, gateway queues, partner delivery. |
| `@miadi/hooks-core` | canonical agent/terminal event envelope, provider and terminal adapter contracts, file and HTTP sinks, local-first sessiondata writes. | tmux capture mechanics, durable broker operation, partner subscription management. |
| `@miadi/hooks-gateway` | optional HTTP receiver, idempotency ledger, queue publishing, replay cursor, worker dispatch boundary. | terminal capture, provider hook invocation, Hookdeck replacement. |

Hookdeck or Outpost belongs outside these three layers as an optional perimeter
for public webhooks and partner-facing event delivery.

## First Thing To Do

Do not start by choosing containers or an external gateway.

The first concrete implementation step is to add an agent/terminal event
envelope and sink contract to `hooks-core`, then implement the file sink that
exactly preserves legacy JSONL behavior. That lets every later architecture
choice become an adapter behind a tested boundary.

Recommended first files:

```text
packages/hooks-core/src/events.ts
packages/hooks-core/src/envelope.ts
packages/hooks-core/src/payload.ts
packages/hooks-core/src/sessiondata.ts
packages/hooks-core/src/sinks/types.ts
packages/hooks-core/src/sinks/fileSink.ts
packages/hooks-core/src/adapters/types.ts
packages/hooks-core/src/cli.ts
```

Minimum event envelope fields:

```ts
type HookEventEnvelope = {
  id: string;
  schema_version: "miadi.hooks.v1";
  source:
    | { kind: "agent"; agent: "claude" | "codex" | "gemini" | "hermes" | "copilot" }
    | {
        kind: "terminal";
        runtime: "tide-runtime";
        domain_id?: string; // universe_id is still read for records written before jgwill/Miadi#676
        pane_id?: string;
        pane_role?: "chat" | "exec" | "read_only" | "unknown";
      };
  native_event?: string;
  canonical_event: string;
  session_id?: string;
  branch_session_id?: string;
  trace_id?: string;
  captured_at: string;
  captured_by: string;
  payload: unknown;
  idempotency_key: string;
};
```

The `idempotency_key` should be deterministic from session ID, source agent,
native event, and payload hash. That is the key that will make dual-run,
replay, queue retries, and Hookdeck-style delivery safe.

## Package Direction

Keep `@miadi/hooks-core` responsible for:

- canonical event taxonomy
- provider and terminal adapter interfaces
- payload normalization
- safety validators
- file/sessiondata sink
- HTTP sink interface
- CLI dispatch
- plan-insight service-level trigger contract

Do not put these responsibilities in `hooks-core`:

- tmux pane capture mechanics
- terminal approval UX implementation
- durable queue operation
- container orchestration
- multi-tenant event delivery UI
- full observability backend
- LLM interpretation workers
- Miadi product persistence routes

Likely follow-on packages, when the core contract proves stable:

| Package | Purpose |
|---|---|
| `@miadi/hooks-interpreter` | Consume canonical hook streams and emit RISE aspects, Medicine-Wheel entries, and human steering summaries. |
| `@miadi/hooks-gateway` | Optional standalone ingress/egress service for HTTP delivery, queue publishing, retries, and replay. |
| `@miadi/hooks-contracts` | Only if event schemas grow large enough to deserve separation from `hooks-core`. Start inside `hooks-core`. |

Existing packages to cross-check before creating anything new:

- `packages/a2a-contracts`
- `packages/episodic-memory-schema`
- `packages/tide-contract`
- `packages/miadi`
- `foundations/tide-runtime-tmuxai`

If those already expose reusable event, memory, or runtime contracts, reuse them
rather than creating a parallel set of schemas.

## Distributed Topology

### Phase A: Local Parity, No New Containers

Use only:

- existing agent hook processes
- optional `tide-runtime` terminal observations, written as canonical terminal
  events after capture/risk/approval decisions are made
- `miadi-hooks` CLI
- local `/src/_sessiondata/<session_id>/` JSONL files
- existing Miadi app route for plan-insight when needed

This is the correct phase until legacy parity is proven.

### Phase B: Local Event Lab, Three To Four Containers

When queue/fan-out testing becomes real, use a small local lab:

| Component | Role |
|---|---|
| Miadi app or small hooks gateway | HTTP ingress and plan-insight route. |
| Redis or NATS JetStream | local stream/queue, consumer groups, replay pilot. |
| Postgres | durable event ledger and idempotency table. |
| Worker container | interpreter, plan-insight, terminal-summary, handoff, or export consumers. |

This is enough to test distributed behavior without committing to a hosted
gateway.

### Phase C: External Event Gateway Boundary

Use Hookdeck or a similar gateway when events cross trust, host, or uptime
boundaries:

- GitHub/webhook ingress into Miadi
- workstation-to-cloud delivery
- public callback destinations
- retryable delivery to external services
- delivery observability for non-local consumers

Do not require an external gateway for local hook capture. Local hooks should
still work offline and should still write sessiondata directly.

## Hookdeck Fit

Current public references:

- Hookdeck Event Destinations: <https://github.com/hookdeck/event-destinations>
- Hookdeck CLI: <https://github.com/hookdeck/hookdeck-cli>
- Hookdeck Outpost: <https://github.com/hookdeck/outpost>
- Hookdeck docs: <https://hookdeck.com/docs>

Recommended reading of those tools:

- `event-destinations` is a standards/spec reference. Use its vocabulary and
  interoperability ideas when designing Miadi event destination contracts.
- `hookdeck-cli` is useful for development, local forwarding, inspection, and
  managing Hookdeck connections. It is not the core runtime for local hooks.
- `outpost` is the stronger candidate if Miadi needs self-hosted outbound event
  delivery with subscriptions, retries, and destination management. Treat it as
  a Phase C boundary service, not as the first migration step.

For the current `hooks-core` migration, prefer this order:

1. file sink parity
2. terminal event envelope compatibility with `tide-runtime` observations
3. HTTP sink contract
4. local Redis/NATS/Postgres lab
5. Hookdeck CLI pilot for external delivery
6. Outpost or managed Hookdeck only when external subscribers become first-class

## Academic Foundations Packet

There is no obvious dedicated event-driven architecture foundation packet under
`/src/Miadi/foundations` yet.

Use `/src/Miadi/skills/deep-research-foundations` to create:

```text
/src/Miadi/foundations/event-driven-architecture-and-event-destinations/
  README.md
  source-ledger.yaml
  context-layer.md
  intent-understanding.md
  synthesis.md
  event-driven-architecture.md
  distributed-messaging-and-streaming.md
  webhook-and-event-destination-standards.md
  observability-provenance-and-replay.md
  multi-agent-event-coordination.md
```

MECE field lanes:

- event-driven architecture and event sourcing
- distributed messaging, streams, queues, and delivery guarantees
- webhook/event destination standards such as CloudEvents, AsyncAPI, and
  Standard Webhooks
- observability, provenance, replay, and audit trails
- multi-agent coordination and blackboard/orchestrator-worker patterns
- relational governance for session memory and ceremony records

Local deep-research artifacts to mine first:

- `/src/Miadi/foundations/tide-runtime-tmuxai/`
- `/a/src/IAIP/prototypes/artefacts/251221-eda-event-driven-architecture-mlX3e2tyRc6p5.ovxrWpow/EDA-creative-hub.md`
- `/a/src/IAIP/prototypes/artefacts/survey--miadi-event-gateway--hookdeckAsWebHookManagementAndQueueingInfrastructure--pde-2605171440--aa83ed59-b786-463b-8846-da3c2a4c8417/`

## Pickup Checklist

An incoming instance should start here:

1. Read this document, `MIGRATION_PLAN.md`, `docs/event-taxonomy.md`, and
   `docs/observer-interpreter-role.md`, then read
   `/src/Miadi/foundations/tide-runtime-tmuxai/`.
2. Inspect the legacy helper differences in `/a/src/scripts/*_hooks/lib.sh`
   plus Claude's inline hook behavior.
3. Add `envelope.ts`, sink types, and `fileSink.ts`, keeping the envelope able
   to represent both agent hook events and terminal observation events.
4. When an endeavor must intentionally wait on another result, use
   `episode.dependency.awaiting` and `src/dependencies.ts` rather than leaving the
   dependency only in transcript memory.
5. Implement `payload.ts` and `sessiondata.ts` with tests that compare emitted
   JSONL shape against legacy fixtures.
6. Add terminal event fixtures for `terminal.pane.observed`,
   `terminal.exec.proposed`, and `terminal.exec.completed`; do not implement
   tmux capture in `hooks-core`.
7. Add `cli.ts` but route only one adapter first, preferably Codex or Gemini
   because they already share the `lib.sh` pattern.
8. Run `pnpm --filter @miadi/hooks-core test` or `npm test` from this package.
9. Only after file parity passes, add an HTTP sink and plan the event lab.

The handoff principle: every implemented phase should leave a runnable test, a
short README/doc update, and a note naming the next file to touch.
