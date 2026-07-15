# `@miadi/plan-insight`

Capability-injected orchestration for interpreting a plan without pretending that interpretation infrastructure exists.

`@miadi/plan-insight` receives a plan plus provenance, requires real perspective, chart, trace, and memory capabilities, runs them in order, and returns deterministic artifact wrappers together with a validated `miadi.miette.perspective.ready` event.

## Install

```bash
npm install @miadi/plan-insight
```

## Boundary

This package owns:

- validating the minimum plan-insight request;
- deterministic run and artifact IDs;
- required-capability preflight;
- ordered perspective → chart → trace → memory orchestration;
- typed, stage-specific failures;
- hooks-core perspective discovery and ready-event composition.

The injected capabilities own all interpretation and side effects. The package does not generate Mia/Miette prose, create structural-tension charts, contact tracing services, write memory, call an LLM, scan arbitrary host paths, use SSH, or load credentials.

The existing Next.js route at `app/api/session/plan-insight` is a **future consumer**. It is not this package's transport or runtime boundary.

## Required capabilities

```ts
import { runPlanInsight } from "@miadi/plan-insight"

const result = await runPlanInsight(input, {
  perspective: perspectiveProvider,
  chart: chartProvider,
  trace: traceProvider,
  memory: memoryProvider,
})
```

All four capabilities must be own data properties. Missing capabilities fail before any capability runs. Accessor registries, malformed outputs, provider failures, and hooks-core contract failures produce `PlanInsightError` with an explicit `code` and `stage`.

Each capability receives the caller's plan/provenance context and deterministic IDs. Provider references remain available as `externalId`; provider provenance remains attached to its artifact.

## hooks-core reuse

The package consumes `@miadi/hooks-core@0.4.0` rather than redefining:

- `deriveIdempotencyKey`;
- `discoverPlanPerspectives`;
- `perspectiveReadyEventFromRecord`;
- `validatePlanReviewEvent`;
- `planReviewIdempotencyKey`;
- plan provenance, source, perspective record, and ready-event types.

Use `discoverPlanInsightPerspectives(root, options)` when a consumer needs existing session perspectives lifted into deterministic, validated ready events.

## Memory contract

The memory capability returns `EpisodicMemory` from `@miadi/episodic-memory-schema@0.2.0`. In this CommonJS release that package is consumed as a **type-only** dependency; no CommonJS runtime import of its ESM entrypoint is emitted.

Plan Insight does not consume or duplicate `EpisodeObservation`, and it does not perform Chronicle promotion.

## Provenance and determinism

The caller supplies timestamps and provenance. IDs derive from hooks-core's stable idempotency function over the plan, episode key, source, and provenance. The package does not call the clock or generate random IDs.

Capability artifacts receive deterministic package IDs while real provider/service IDs are preserved separately as `externalId`.

Each capability receives an isolated snapshot of the canonical request and prepared IDs. Provider mutation cannot rewrite the provenance or deterministic IDs used for later stages, events, or the final result.

## Non-goals for 0.1.0

- CLI
- HTTP routes or job storage
- provider implementations
- fake or deterministic substitute interpretations
- Passages or Forgewright integration
- episode registration/publication
- LLM, MCP, Langfuse, Medicine Wheel, or filesystem wiring

## Episode 128 next cycle

Episode 128 adds evidence for the package's outer lifecycle: two distinct agent sessions, a durable-worker need, independent producer/permission states, partial external outcomes, and the first live Salix-to-Chronicle contribution lane.

The focused `0.2.0` implementation-and-publication recommendation is in [`rispecs/episode-128-next-cycle.spec.md`](rispecs/episode-128-next-cycle.spec.md). It preserves this package as a pure provider-neutral contract; filesystem drops, Herdr, Telegram, R2, Chronicle commits, and credentials remain adapter/runtime responsibilities.

## Development

```bash
npm test
npm run type-check
npm run build
npm pack --dry-run
```

`TDD-EVIDENCE.md` records the red/green sequence used for each 0.1.0 behavior.
