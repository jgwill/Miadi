# Miadi-Agent Phase 1 Launch Contract

**Document ID**: `miadi-agent-launch-contract-v1`
**Status**: Draft / implementation-facing
**Applies to**: `miadi-agent` service identity at runtime boundary `runtime/hermes-agent`

---

## Purpose

Define the smallest concrete contract Miadi needs in order to launch, inspect, pause, and continue a `miadi-agent` runtime session without absorbing runtime internals into Miadi platform code.

This is a phase-1 contract:
- keep `runtime/hermes-agent` as the technical boundary
- keep Miadi-owned logic thin
- keep provider handling narrow and provider-neutral
- treat A2A as historical/reference vocabulary, not as required launch substrate

---

## Current Reality / Preconditions

This contract is being specified before the runtime checkout, launcher, and provider adapters are fully wired.

Today, this repo does **not** yet prove:
- a populated `runtime/hermes-agent` checkout
- a committed `bin/miadi-agent` launcher
- a validated launch/result schema implementation
- a real provider adapter executing through this contract

Accordingly, this document defines the target phase-1 contract surface and the acceptance checks that should become true before runtime implementation broadens.

---

## Non-Goals

- Renaming `runtime/hermes-agent` to `runtime/miadi-agent`
- Full runtime import into Miadi app folders
- Requiring A2A/IA2A for launch execution
- Defining multi-agent recipe composition
- Requiring persistent daemon mode for phase 1
- Defining UI persistence or database schema details

---

## Invocation Shape

Preferred phase-1 boundary: separate process launched by a thin Miadi adapter.

Example shape:

```bash
runtime/hermes-agent/bin/miadi-agent run \
  --contract .miadi/sessions/<session_id>/runs/<run_id>/launch.json \
  --result .miadi/sessions/<session_id>/runs/<run_id>/result.json
```

Equivalent forms are acceptable if they preserve the same file-based request/result semantics.

### Exit-code semantics

Exit codes describe launcher/process outcome, not task business outcome.

- `0` — launcher contract completed and `result.json` exists
- `1` — invalid request or unsupported contract version
- `2` — provider or config unavailable before normalized result
- `3` — runtime failed before normalized result could be emitted
- `124` — runtime timeout

Miadi must treat `result.status` as the source of truth for success/failure/continuation.
If the runtime exits with `2`, `3`, or `124` before writing `result.json`, the Miadi launch adapter must synthesize a minimal failure result at the requested result path so downstream persistence still receives a normalized envelope.

---

## RuntimeLaunchRequest v1

```ts
interface RuntimeLaunchRequestV1 {
  contract_version: "miadi-agent.launch.v1";
  run_id: string;
  trace_id: string;
  issue_anchor?: string;

  session: {
    id: string;
    thread_id?: string;
    parent_session_id?: string;
  };

  workspace: {
    root: string;
    writable: boolean;
  };

  task: {
    kind: "coding" | "review" | "research" | "handoff";
    prompt: string;
    context_files?: string[];
    expected_artifacts?: string[];
  };

  provider: {
    requested?: string;
    profile?: string;
    required_capabilities?: ProviderCapability[];
    options?: Record<string, unknown>;
  };

  policy: {
    execution_mode: "plan" | "execute" | "review" | "resume";
    allow_write: boolean;
    allow_network: boolean;
    max_seconds?: number;
    human_pause_allowed: boolean;
  };

  continuity?: {
    mode: "fresh" | "inherit_summary" | "resume";
    continuation_token?: string;
    parent_trace_id?: string;
    artifact_manifest_path?: string;
    carry_forward_artifact_ids?: string[];
    summary?: string;
  };

  artifact_root: string;
}
```

### Request rules

- `workspace.root` must be explicit; runtime must not infer the target workspace from shell cwd alone.
- Miadi owns `artifact_root` allocation.
- Provider-specific knobs belong inside `provider.options`; they must not replace common fields.
- Miadi session identity and provider-native session identity must remain separate.

---

## RuntimeLaunchResult v1

```ts
type LaunchStatus =
  | "queued"
  | "starting"
  | "running"
  | "needs-human"
  | "succeeded"
  | "failed"
  | "continued"
  | "cancelled";

interface RuntimeLaunchResultV1 {
  contract_version: "miadi-agent.result.v1";
  run_id: string;
  trace_id: string;

  session: {
    id: string;
    thread_id?: string;
    provider_session_id?: string;
  };

  provider: {
    actual: string;
  };

  status: LaunchStatus;
  summary: string;

  artifact_manifest_path: string;
  trace_ref: string;
  log_ref: string;

  continuation?: {
    token?: string;
    reason: string;
    next_prompt?: string;
    carry_forward_artifact_ids?: string[];
  };

  human_request?: {
    question: string;
    allowed_responses?: string[];
    context_refs?: string[];
  };

  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}
```

### Result rules

- Runtime must emit a normalized result even when the underlying provider behaves idiosyncratically.
- `needs-human` and `continued` are not failures.
- `provider_session_id` is optional capability data; Miadi session continuity is mandatory.
- `artifact_manifest_path`, `trace_ref`, and `log_ref` are required so Miadi does not scrape stdout for meaning.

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

### Phase-1 minimum

A provider is phase-1 compatible only if it can satisfy:
- `headless_launch`
- `structured_json_result`
- `artifact_manifest`
- `human_pause`

Anything beyond that is additive.

---

## Session Continuity

The runtime owns continuity mechanics. Miadi owns continuity references.

Phase-1 rules:
- Miadi persists `session.id`, `trace_id`, returned continuation payloads, and artifact references.
- Runtime persists the transcript, event trail, and any provider-side continuity details needed to resume predictably.
- If a provider lacks native resume, runtime may reconstruct from transcript and artifacts, or return `failed` with a clear reason.
- A2A inheritance ideas may later inform this area, but they are not required to make launch v1 valid.
- `trace_id` is the cross-artifact join key between launch artifacts, chronicle lineage, and any separate aspiration register entries persisted above the launch boundary.
- This launch contract must not collapse chronicle and aspiration storage into one record; it only guarantees that runtime outputs can be linked to both surfaces predictably.

---

## Artifact And Log Layout

Canonical phase-1 root should follow the existing Miadi session convention:

```text
.miadi/sessions/<session_id>/
  session.json
  transcript.ndjson
  transcript.md
  runs/<run_id>/
    launch.json
    result.json
    events.jsonl
    logs/
      runtime.jsonl
      provider.log
    artifacts/
      manifest.json
      outputs/
    handoff/
      continuation.json
```

Rules:
- Canonical artifacts live under `.miadi/sessions/<session_id>/...`.
- Runtime-local scratch output is acceptable only if referenced or synchronized into `artifacts/manifest.json`.
- `artifacts/manifest.json` should be the canonical index for outputs, patches, summaries, transcripts, and handoff state.
- Logs and transcripts must avoid embedding secrets.
- Chronicle-facing records and aspiration-facing records may both be referenced from the manifest, but they remain separate durable artifacts linked by `trace_id`.
- PDE artifacts should remain first-class manifest entries within chronicle lineage rather than being flattened into generic note payloads.

---

## Ownership Split At The Launch Boundary

### Miadi platform / launch adapter owns
- route or service entrypoint that decides to launch
- workspace, issue/spec, and session context resolution
- profile selection and request materialization
- launch invocation and result ingestion
- persistence of status, artifact refs, and continuation refs

### `runtime/hermes-agent` owns
- request validation
- runtime bootstrap
- provider dispatch shim
- lifecycle state emission
- transcript/log/trace/artifact production
- continuation payload creation

### `miadi-orchestration-kit` owns later, above this contract
- reusable recipes
- parity rules across providers
- higher-level orchestration patterns

---

## Open Decisions Requiring Human Attention

- First checkout mode: submodule or pinned checkout
- First real provider to prove the contract
- Final launcher naming/path conventions
- Exact rename trigger for any future `runtime/miadi-agent`
- How much A2A continuity vocabulary should be promoted after revalidation

---

## Validation Performed For This Draft

This draft was grounded against:
- `CLAUDE.md`
- `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `.hermes/codex-wave/runtime-clarification/2026-04-29-codex-attention-brief.md`
- `.hermes/codex-wave/runtime-contracts/contract-deltas.md`
- `miadi-code/src/chart-paths.ts`
- `miadi-code/src/types.ts`
- `miadi-code/src/engines/features.ts`

---

## Smoke-Test Checklist

When implementation starts, phase 1 should prove:
- launch request written under `.miadi/sessions/<session_id>/runs/<run_id>/launch.json`
- normalized result written at corresponding `result.json`
- artifact manifest produced
- runtime log and transcript produced
- `needs-human` yields a continuation payload instead of ad hoc stderr-only behavior
- one real provider completes through this contract without renaming the runtime boundary

---

## Next Smallest Action

Accept or tighten this contract together with the orchestration contract and responsibility table, then use the accepted schema surface to scaffold only the thinnest Miadi launch adapter and runtime launcher stub.
