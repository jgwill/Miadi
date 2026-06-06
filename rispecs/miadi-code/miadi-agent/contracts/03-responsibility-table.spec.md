# Miadi-Agent Phase 1 Responsibility Table

**Document ID**: `miadi-agent-responsibility-table-v1`
**Status**: Draft / implementation-facing

---

## Purpose

Make the ownership split concrete enough that phase-1 implementation can start without adapter bloat, hidden runtime logic, or recipe logic leaking into the runtime.

Phase-1 invariant:
- product identity stays `miadi-agent`
- technical boundary stays `runtime/hermes-agent`
- Miadi-owned code remains thin: launch, config, routing, persistence, traceability

---

## Responsibility Table

| Layer | Owns | Must Not Own | Likely Touchpoints | First Small Implementation Move |
|---|---|---|---|---|
| Miadi platform | Product entrypoints, workspace selection, issue/spec traceability, user/session records, human approval surfaces, canonical `.miadi/sessions/<session_id>/` pack | Runtime bootstrap, provider CLI quirks, provider-native resume internals, runtime lifecycle logic, artifact scraping from stdout | `CLAUDE.md`, Miadi service routes, `.miadi/sessions/<session_id>/...`, `rispecs/miadi-code/miadi-agent/SPEC.md` | Add one launch-facing service/route that resolves workspace + session + issue context and persists normalized results only |
| Miadi launch adapter | Request/result schema validation, launch request materialization, runtime process invocation, profile/env translation, result ingestion | Provider-specific planning, transcript parsing as product logic, runtime continuation internals, orchestration recipes | future `lib/miadi-agent/contracts.ts`, future `lib/miadi-agent/launch-adapter.ts`, `runs/<run_id>/launch.json`, `runs/<run_id>/result.json` | Implement dry-run adapter that writes `launch.json`, attempts runtime invocation, and records structured failure if runtime is absent |
| `runtime/hermes-agent` core | Launcher entrypoint, contract validation, lifecycle state machine, continuation payloads, transcript/log/trace writing, artifact manifest creation, provider dispatch API | Miadi product routing, issue ownership, UI, persistence model, reusable orchestration recipes | future `runtime/hermes-agent/bin/miadi-agent`, future `runtime/hermes-agent/src/contracts/*`, future `runtime/hermes-agent/src/runtime/*` | Scaffold launcher that reads contract JSON, writes manifest/log/result skeleton, and exits with normalized failure/success |
| Provider adapter shim | Provider invocation, CLI arg/env mapping, raw provider log capture, provider session id capture, capability declaration, event normalization | Miadi persistence, canonical product state, orchestration policy, session-pack ownership | future `runtime/hermes-agent/src/providers/*`, `miadi-code/src/engines/runner.ts`, `miadi-code/src/engines/features.ts`, `miadi-code/src/types.ts` | Start with one real provider shim using existing Miadi-Code engine runner behavior as reference |
| `miadi-orchestration-kit` | Reusable recipes, parity rules, compatibility checks, handoff templates, higher-level workflow composition | Miadi routing, runtime lifecycle, provider CLI wrapper details, canonical session storage | external issue `jgwill/miadi-orchestration-kit#3`, future recipe/profile docs | Write the first provider compatibility checklist on top of accepted launch/orchestration contracts |

---

## Row-Level Ownership Decisions

| Concern | Miadi platform | Miadi launch adapter | `runtime/hermes-agent` | Provider shim | `miadi-orchestration-kit` |
|---|---|---|---|---|---|
| Launch policy | owns | translates | no | no | no |
| Config/profile selection | owns profile choice | translates to launch envelope | consumes | consumes provider-specific subset | may define reusable profile conventions |
| Workspace resolution | owns | passes through | consumes explicit path | runs inside provided path | no |
| Provider selection | owns policy preference | passes request | may choose among allowed providers | owns provider-specific behavior | owns reusable parity rules |
| Lifecycle normalization | observes/persists | maps launcher/process outcome | owns normalized launch states | emits provider events for normalization | may build workflow states above runtime |
| Session continuity | stores stable Miadi ids and continuation refs | passes them through | owns resume mechanics and transcript continuity | may expose provider-native resume when supported | may define handoff conventions |
| Chronicle vs aspiration register | owns separate durable stores plus `trace_id` routing between them | passes refs and storage roots through contracts | emits chronicle-eligible outputs and trace refs without collapsing storage models | contributes raw evidence only | may define reusable handoff/summary conventions across both surfaces |
| Inbox authority transitions | owns whitelist policy, approval scope, and adjudication rules | passes allowed authority scope into launch/orchestration envelopes | must not infer broad authority from transcript prose alone | no ownership beyond raw event capture | may later define reusable policy patterns but does not own approval |
| Peek / canvas read models | owns operator-visible projections and consultation surfaces | passes artifact refs only | provides canonical artifacts from which views are derived | no ownership beyond raw evidence outputs | may define recommended projection inputs/templates |
| Transcript/log production | indexes refs | points to refs | owns canonical runtime outputs | owns raw provider output | may define review/handoff expectations |
| Artifact manifest | indexes refs | expects it | owns creation | contributes provider-specific outputs | may define recipe-required artifact shapes |
| Human review / pause | owns approval surface | passes response back | owns `needs-human` payloads | surfaces provider pause signals | may define reusable escalation patterns |
| A2A reuse | historical / optional later | no direct dependency | optional later bridge | none in phase 1 | may consume later once revalidated |
| Parity rules | no | no | no | declares capabilities | owns cross-provider compatibility guidance |

---

## Implementation-Ready Boundaries

### Miadi platform should stay thin

Allowed in Miadi-owned code:
- resolve workspace and session context
- choose provider/profile policy
- create `.miadi/sessions/<session_id>/runs/<run_id>/`
- call the runtime launcher
- persist normalized result and artifact refs

Not allowed in Miadi-owned code:
- parsing provider stdout to infer task state
- embedding provider-specific CLI flows in route handlers
- implementing resume logic that depends on provider-private state
- reproducing runtime transcript or artifact semantics in app code

### Runtime should stay real

Allowed in `runtime/hermes-agent`:
- validate contracts
- own the lifecycle state machine
- write transcript/log/trace/artifact outputs
- normalize provider outcomes into one result schema
- decide whether resume is possible

Not allowed in `runtime/hermes-agent`:
- product persistence semantics
- issue/spec routing policy
- user-facing workflow ownership
- reusable orchestration recipe policy

### Provider shim should stay narrow

Allowed in provider shims:
- invoke the provider
- map CLI/API specifics
- report capabilities
- normalize raw events and artifact outputs

Not allowed in provider shims:
- ownership of the runtime result schema
- Miadi issue/session semantics
- cross-provider parity policy

---

## Repo-Grounded Mapping Notes

- `miadi-code/src/chart-paths.ts` shows an existing `.miadi/sessions/<session_id>/...` convention; the new runtime artifacts should align with that root rather than invent a conflicting top-level run layout.
- `miadi-code/src/types.ts` separates Miadi session metadata from engine/provider result details; phase 1 should preserve that split by keeping Miadi `session.id` distinct from provider-native session ids.
- `miadi-code/src/engines/features.ts` shows that current engine capabilities already vary; phase 1 parity must be capability-negotiated, not assumed uniformly.

---

## First Small Implementation Sequence

1. Accept the launch contract and orchestration contract schemas.
2. Add schema/type stubs for `RuntimeLaunchRequest`, `RuntimeLaunchResult`, and provider capability vocabulary.
3. Add a thin Miadi launch adapter that materializes `launch.json` and expects `result.json`.
4. Scaffold a no-op runtime launcher that validates the contract and writes normalized output files.
5. Add one real provider shim only after the contract files are accepted.
6. Let `miadi-orchestration-kit` grow recipe logic only after the runtime boundary is proven once.

---

## Open Decisions Requiring Human Attention

- Submodule vs pinned checkout for `runtime/hermes-agent`
- First proving provider for phase 1
- Exact rename trigger for any future `runtime/miadi-agent`
- Exact parity threshold required before phase 1 is called viable

---

## Validation Performed For This Draft

This table was grounded against:
- `CLAUDE.md`
- `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `.hermes/codex-wave/runtime-clarification/2026-04-29-codex-attention-brief.md`
- `.hermes/codex-wave/runtime-contracts/contract-deltas.md`
- `miadi-code/src/chart-paths.ts`
- `miadi-code/src/types.ts`
- `miadi-code/src/engines/features.ts`
- `miadi-code/src/engines/runner.ts`
- `miadi-code/src/session.ts`
- `miadi-code/src/history.ts`
- `miadi-code/src/pde/decomposer.ts`
- `miadi-code/src/stc/workspace-client.ts`

---

## Next Smallest Action

Keep this table in sync with the launch and orchestration contracts; if implementation begins and a file or responsibility does not clearly belong to one row above, stop and tighten the contracts before adding code.
