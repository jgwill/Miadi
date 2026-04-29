# Ownership And Phase-1 Parity Decision Memo

## Decision

Keep `miadi-agent` as the service/product identity while keeping the technical runtime boundary at `runtime/hermes-agent` through phase 1. Treat the Hermes-agent fork as a replaceable runtime component, reached through a narrow launch and orchestration contract. Miadi should own the platform-facing adapter and policy layer, not the runtime internals. `miadi-orchestration-kit` should own reusable cross-provider orchestration assets, not the core runtime lifecycle.

## Miadi Platform Ownership

Miadi platform owns the product boundary around the runtime:

- Service entrypoints, routing, and operator-facing launch surfaces.
- Adapter selection, launch policy, configuration profile selection, and environment mapping.
- Issue/spec traceability, including links back to Miadi issues and rispecs.
- Workspace selection, persistence, user/session records, permissions, and product concerns.
- Translation from Miadi service state into the runtime launch envelope.
- Inspection of runtime outputs: statuses, logs, traces, artifacts, summaries, and continuation payloads.

Miadi platform should stay thin at the runtime boundary. It may validate, route, persist, and translate, but it should not become the hidden implementation of agent bootstrap, execution lifecycle, session continuity, provider dispatch, or artifact production.

## `runtime/hermes-agent` Ownership

`runtime/hermes-agent` owns the execution boundary that becomes Miadi-Agent:

- Runtime bootstrap and process/service startup behavior.
- Task execution lifecycle from accepted launch envelope to terminal or continuation result.
- Session/thread continuity, restart expectations, and continuation payload shape.
- Provider dispatch shim for supported coding-agent backends.
- Runtime-local config, capability dispatch, logs, traces, and artifact layout.
- Normalized lifecycle states: queued, running, needs-human, succeeded, failed, continued.

The runtime should be integrated as a submodule or pinned checkout for phase 1. Full import should wait until there is a deliberate fork-maintenance reason, because importing now would blur ownership and make drift harder to govern. Do not rename the boundary to `runtime/miadi-agent` until the launch contract and fork policy are stable.

## `miadi-orchestration-kit` Ownership

`miadi-orchestration-kit` owns reusable orchestration assets above the runtime contract:

- Provider-neutral recipes, plugins, and workflow composition.
- Parity rules for providers such as `claude-code`, `gemini`, `copilot`, and `ava-pi-coding-agent`.
- Contribution-quality chains and repeatable coding-agent session patterns.
- Cross-provider transcript/artifact expectations that can be reused outside one Miadi adapter.
- Maintenance workflows for evolving supported providers without hard-coding product policy into the runtime.

The kit should consume the runtime contract and extend orchestration behavior. It should not own Miadi product routing, persistence, or service policy, and it should not force provider-specific behavior into the runtime lifecycle.

## Recommended Must-Have Phase-1 Parity

Phase 1 should prove a narrow, inspectable parity baseline against Miadi-Code rather than attempting full feature parity:

1. Launch a coding-agent session against a selected workspace path.
2. Pass a prompt plus scoped context, including session/thread context and config profile.
3. Preserve enough prompt understanding to split or structure delegated work into executable units.
4. Perform workspace-aware execution with mapped local paths and inspectable file/artifact effects.
5. Support human-review pause and continue points through a `needs-human` or continuation result.
6. Produce stable logs, traces, transcripts, summaries, patches, and artifacts in a known layout.
7. Normalize success, failure, continuation, and escalation status across supported providers.
8. Expose a provider-neutral task envelope for `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`, and future providers.
9. Return results that Miadi can persist, inspect, and tie back to issues/specs.

Everything else from the broader Miadi-Code capability map can be staged after this baseline works through the runtime boundary.

## Questions for Guillaume

- Should phase 1 use a submodule or a pinned checkout for `runtime/hermes-agent`?
- Should the runtime be invoked first as a separate process, service container, or internal service module?
- What exact event should trigger renaming `runtime/hermes-agent` to `runtime/miadi-agent`?
- Which provider must be the first proving target for the parity contract?
