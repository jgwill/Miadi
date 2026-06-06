# Miadi-Agent Phase 1 Orchestration Contract

**Document ID**: `miadi-agent-orchestration-contract-v1`
**Status**: Draft / implementation-facing
**Layer**: above launch contract, below `miadi-orchestration-kit` recipes

---

## Purpose

Define the narrow provider-neutral orchestration surface Miadi uses to supervise one bounded agent work unit before that work is translated into a runtime launch.

This contract does not replace the launch contract. It exists to answer:
- what kind of work is being requested
- what provider capabilities are required
- how lifecycle state is normalized at the orchestration level
- when human escalation is required
- what transcripts and artifacts must exist afterward

---

## Position In The Stack

```text
miadi-orchestration-kit recipe
  -> miadi-agent orchestration contract
    -> miadi-agent launch contract
      -> runtime/hermes-agent
        -> provider adapter shim
```

---

## Non-Goals

- Replacing the launch contract
- Defining a full recipe DSL
- Defining database or UI persistence
- Mandating A2A as production runtime substrate
- Requiring full Miadi-Code feature parity in phase 1
- Hiding provider differences behind fake equivalence

---

## OrchestrationRequest v1

```ts
interface OrchestrationRequestV1 {
  contract_version: "miadi-agent.orchestration.v1";
  orchestration_id: string;
  trace_id: string;
  issue_anchor?: string;

  session: {
    id: string;
    parent_id?: string;
    channel?: "brief" | "work" | "artifact" | "handoff" | "review" | "control";
  };

  workspace: {
    root: string;
  };

  task: {
    kind: "coding" | "review" | "research" | "handoff";
    prompt: string;
    context_refs?: string[];
    expected_artifacts?: string[];
  };

  provider: {
    requested?: string;
    allowed?: string[];
    required_capabilities: ProviderCapability[];
    options?: Record<string, unknown>;
  };

  policy: {
    execution_mode: "plan" | "execute" | "review" | "resume";
    allow_write: boolean;
    allow_network: boolean;
    human_review: "never" | "on-demand" | "required";
  };

  artifacts: {
    root: string;
  };

  continuity?: {
    continuation_token?: string;
    artifact_manifest_path?: string;
    carry_forward_artifact_ids?: string[];
    parent_context_decision?: string;
  };

  metadata?: Record<string, unknown>;
}
```

---

## OrchestrationResult v1

```ts
type OrchestrationStatus =
  | "planned"
  | "accepted"
  | "queued"
  | "running"
  | "needs-human"
  | "artifact-ready"
  | "handoff-ready"
  | "continued"
  | "succeeded"
  | "failed"
  | "cancelled"
  | "archived";

interface OrchestrationResultV1 {
  contract_version: "miadi-agent.orchestration.v1";
  orchestration_id: string;
  trace_id: string;

  session: {
    id: string;
  };

  provider?: {
    actual: string;
    provider_session_id?: string;
  };

  status: OrchestrationStatus;
  summary: string;

  launch_refs?: {
    request_path?: string;
    result_path?: string;
  };

  artifact_manifest_path?: string;
  transcript_refs?: string[];

  human_escalation?: HumanEscalationV1;
  continuation?: {
    token?: string;
    reason: string;
    carry_forward_artifact_ids?: string[];
  };

  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}
```

---

## Provider Capability Vocabulary

```ts
type ProviderCapability =
  | "headless_launch"
  | "structured_json_result"
  | "artifact_manifest"
  | "human_pause"
  | "stream_events"
  | "resume_session"
  | "workspace_mounts"
  | "mcp"
  | "charts"
  | "patch_output";
```

### Phase-1 required capabilities

Every provider considered orchestration-compatible for phase 1 must support:
- `headless_launch`
- `structured_json_result`
- `artifact_manifest`
- `human_pause`

### Optional capabilities

These should be negotiated, not assumed:
- `stream_events`
- `resume_session`
- `workspace_mounts`
- `mcp`
- `charts`
- `patch_output`

### Compatibility rule

A provider may be phase-1 compatible without feature parity across advanced behaviors, but it is **not** compatible unless it can return the normalized launch result and artifact manifest required by the launch contract.

---

## Lifecycle States

| State | Meaning |
|---|---|
| `planned` | Envelope drafted but not yet accepted for dispatch. |
| `accepted` | Miadi accepted the work unit and may materialize a launch. |
| `queued` | Waiting for runtime/provider capacity. |
| `running` | Runtime launch is active. |
| `needs-human` | Work is paused pending explicit human input or approval. |
| `artifact-ready` | Required outputs exist and are ready for validation/handoff. |
| `handoff-ready` | Durable handoff exists for continuation by another run/agent. |
| `continued` | Current attempt ended cleanly with continuation payload. |
| `succeeded` | Required work, outputs, and transcripts are complete. |
| `failed` | Work cannot complete without a new orchestration decision. |
| `cancelled` | Human or policy intentionally stopped the work unit. |
| `archived` | Final records sealed/indexed; no active work remains. |

### Launch-to-orchestration mapping

`policy.execution_mode` should stay aligned between orchestration and launch (`plan`, `execute`, `review`, `resume`) so the adapter can pass it through without inventing a second enum.

| Launch status | Orchestration status |
|---|---|
| `queued`, `starting` | `queued` |
| `running` | `running` |
| `needs-human` | `needs-human` |
| `continued` | `continued` or `handoff-ready` |
| `succeeded` | `artifact-ready` then `succeeded` |
| `failed` | `failed` |
| `cancelled` | `cancelled` |

---

## Human Escalation Semantics

`needs-human` is a first-class contract state, not just log text.

```ts
interface HumanEscalationV1 {
  escalation_id: string;
  reason:
    | "approval_required"
    | "missing_input"
    | "policy_block"
    | "conflict"
    | "unsafe_action"
    | "ambiguous_context"
    | "provider_selection_required"
    | "artifact_inaccessible"
    | "provider_limitation";
  blocking: boolean;
  prompt: string;
  allowed_responses: string[];
  context_refs: string[];
  default_on_timeout: "remain-paused" | "cancel";
  continuation: {
    token?: string;
  };
}
```

Rules:
- Approval must be explicit; silence is not approval.
- Human response must be appended to the normalized transcript.
- Resume must happen through a new orchestration/launch continuation, not hidden provider-only state.
- Secrets and credentials must not be requested through transcript prose.

---

## Artifact And Transcript Expectations

Canonical root:

```text
.miadi/sessions/<session_id>/
  orchestration.input.json
  orchestration.result.json
  transcript.ndjson
  transcript.md
  handoff-summary.md
  artifacts/
    manifest.json
  runs/
    <run_id>/
      launch.json
      result.json
      provider-events.jsonl
      logs/
        runtime.jsonl
        provider.log
      traces/
      patches/
      files/
      summary.md
```

### Required artifacts

For states `artifact-ready`, `handoff-ready`, `continued`, `succeeded`, `failed`, or `cancelled`, the following should exist unless the launcher failed before runtime start:

- `orchestration.input.json`
- `orchestration.result.json`
- launch request/result refs for each runtime run
- canonical `artifacts/manifest.json`
- normalized transcript (`transcript.ndjson` + human-readable `transcript.md`)
- `handoff-summary.md` whenever status is `continued` or `needs-human`

For pre-launch states such as `planned` or `accepted`, `launch_refs`, `artifact_manifest_path`, and `transcript_refs` may be absent.

### Transcript rules

The normalized transcript must capture:
- outbound prompt or work request
- runtime/provider summary responses
- lifecycle transitions
- human escalations and responses
- artifact references
- continuation decisions

Large payloads should be referenced as artifacts rather than embedded inline.

## Phase-1 Lineage, Authority, And Read-Model Guardrails

- Chronicle artifacts record what happened during orchestration; aspiration artifacts hold desired states, tensions, hypotheses, and future-facing intent. They remain separate durable artifacts and cross-link by `trace_id`.
- PDE stays first-class inside chronicle lineage. A PDE artifact may be one chronicle lens, but orchestration should not flatten it into a generic text note prematurely.
- Inbox or event ingestion starts append-and-adjudicate only. Phase-1 low-risk transitions such as `receipt`, `ack`, `route`, and `needs-review` may be normalized immediately, but semantic or execution state transitions require an explicit authority contract and approved scope.
- Consultation peek / canvas surfaces are read models projected from canonical orchestration and launch artifacts. They may summarize state for operators, but they do not become the authority-bearing source of truth.

---

## Boundary Rules

### Miadi platform owns
- launch policy
- issue/spec traceability
- artifact-root allocation
- user-visible status and human review surface
- persistence of orchestration and launch results

### `runtime/hermes-agent` owns
- runtime bootstrap
- provider dispatch shim
- launch lifecycle
- continuation mechanics
- runtime logs/traces/transcripts/artifacts

### `miadi-orchestration-kit` owns
- reusable recipes
- compatibility matrices
- provider parity rules
- higher-level workflow composition and handoff templates

---

## A2A Position For Phase 1

A2A remains valuable vocabulary and future extension direction, but phase 1 orchestration validity must not depend on prior A2A routes being production-real.

A later bridge may map orchestration and launch envelopes onto A2A messages after a real runtime adapter proves the contract with normalized results.

---

## Open Decisions Requiring Human Attention

- Which provider is the first proving target
- Exact parity threshold for calling phase 1 viable
- Whether `miadi-orchestration-kit` consumes this contract directly or via an intermediate profile layer
- Which optional capabilities matter for the first milestone beyond launch

---

## Validation Performed For This Draft

This draft was grounded against:
- `CLAUDE.md`
- `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `.hermes/codex-wave/runtime-clarification/2026-04-29-codex-attention-brief.md`
- `.hermes/codex-wave/runtime-contracts/contract-deltas.md`
- `miadi-code/src/chart-paths.ts`
- `miadi-code/src/types.ts`
- `miadi-code/src/engines/features.ts`

---

## Next Smallest Action

Use this orchestration contract together with the launch contract to define a single canonical provider capability table and then scaffold only the thinnest Miadi launch adapter surface needed to materialize one launch request.
