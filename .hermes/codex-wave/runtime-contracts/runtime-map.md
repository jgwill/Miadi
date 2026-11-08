# Runtime Map: Hermes-Agent -> Miadi-Agent

## Current runtime boundary and ownership split

RISE frame used here:
- Reverse-engineer: read the active rispecs, branch guidance, A2A specs, PDE/STC specs, and remote QMD corpus hits.
- Intent-extract: preserve the stated intent of a thin Miadi adapter, isolated runtime, durable continuity, and provider-neutral orchestration.
- Specify: name only the contract deltas needed to make transcript-driven inquiry an inspectable runtime surface.
- Export: shape concrete issue/spec deltas for `jgwill/Miadi#250`.

Remote QMD helper evidence:
- `runtime contract` returned the Miadi-Agent A2A spec, Miadi-Agent status, Hermes runtime sketch, A2A session inheritance spec, and A2A master spec.
- `session inheritance` returned the root A2A inheritance spec, the A2A master note that `traceId` is not stored on messages yet, and an inquiry ecosystem `fork_session` result.
- `research ceremony`, `transcript`, `issue draft`, and `parent context` returned ceremony/inquiry/transcript examples and reinforced that transcript work is already treated as source material that carries forward.

Current stated decisions:
- Product/service identity is `miadi-agent`; technical boundary remains `runtime/hermes-agent` until contracts stabilize.
- Fork mode should start as submodule or pinned checkout, not a full import.
- Miadi-owned code should remain a thin adapter, launcher, config, routing, persistence, and issue/spec traceability layer.
- `runtime/hermes-agent` owns bootstrap, execution lifecycle, session continuity, provider dispatch, logs, traces, and runtime artifacts.
- `miadi-orchestration-kit` directionally owns reusable orchestration plugins, cross-provider workflow composition, contribution chains, and parity rules.
- A2A is useful vocabulary and a foundation, but old A2A work is not production substrate until revalidated.
- Minimal launch contract already names: task payload, workspace path, session/thread context, config profile, success/failure/continuation result, and artifact/log locations.
- Minimal orchestration contract already names: provider identity, common task envelope, common lifecycle states, transcript/artifact layout, and escalation/needs-human path.

Current runtime consequence:
- The runtime must be launchable as a separate execution envelope.
- Miadi can choose provider/adaptor and route work without importing upstream runtime internals.
- Runtime output must be inspectable by Miadi, but the canonical persistence/product interpretation belongs to the platform.

## Gaps between current specs and implied transcript-inquiry workflow

Current stated contract:
- A2A `session_inheritance` carries `parent_session_id`, `narrative_context`, `incomplete_work`, and `trace_id`.
- PDE can persist decompositions, validations, session lists, reviews, events, and proposed enrichment/four-questions artifacts.
- STC/chart state has an existing session-specific path pattern at `.miadi/sessions/{sessionId}/chart.jsonl`.
- The runtime specs require artifact/log locations but leave the exact layout open.

Proposed delta:
- Transcript-inquiry intake needs a first-class session artifact pack, not loose files.
- The inheritance payload needs to carry artifact references, not only narrative context.
- The runtime launch request needs to distinguish `source_transcript`, `inquiry_scaffold`, `issue_draft`, `stc_seed`, and `parent_context_decision`.
- A2A tracing needs `trace_id` stored on the message object, plus `runtimeId`, `hostId`, `parentTraceId`, `messageSchemaVersion`, and `handoffKind` as already recommended by the tracing spec.
- The provider contract needs to say whether a provider can resume a native conversation, emit structured events, pause for human review, use MCP/charts, or only run a plain prompt.
- The transcript-inquiry workflow needs lifecycle states before runtime execution begins: `captured`, `normalized`, `scaffolded`, `drafted`, `seeded`, `delegated`, `returned`, `archived`.

Workflow consequence:
- The carry-forward pack is a runtime input and output surface. It is not just research notes.
- The runtime can remain provider-neutral only if artifact meaning is expressed in Miadi-owned schema, not in provider-specific prompt text.

## Minimal contract additions or clarifications

Add a versioned launch request:

```ts
interface RuntimeLaunchRequest {
  contract_version: 'miadi-agent-runtime.v1';
  run_id: string;
  session_id: string;
  parent_session_id?: string;
  trace_id: string;
  issue_anchor?: string; // e.g. "jgwill/Miadi#250"
  workspace: {
    root: string;
    mounts?: string[];
  };
  task: {
    kind: 'conversation' | 'coding' | 'transcript_inquiry' | 'review' | 'research';
    prompt: string;
    expected_artifacts?: ArtifactExpectation[];
  };
  provider: {
    id: 'claude-code' | 'gemini' | 'copilot' | 'ava-pi-coding-agent' | string;
    model?: string;
    required_capabilities?: ProviderCapability[];
  };
  config_profile: string;
  execution_mode:
    | 'oneshot'
    | 'persistent_worker'
    | 'delegation_backed'
    | 'interactive_attached';
  policy_flags: {
    allow_write: boolean;
    allow_network: boolean;
    needs_human?: boolean;
    approvals?: string[];
  };
  continuity: ContinuityInput;
  artifact_root: string;
}

interface ArtifactExpectation {
  type: ArtifactType;
  required: boolean;
  description?: string;
  path_hint?: string;
}

interface ContinuityInput {
  resume_strategy: 'fresh' | 'resume_provider_session' | 'inherit_parent' | 'summarize_parent' | 'fork_parent';
  provider_session_id?: string;
  session_inheritance?: SessionInheritancePayload;
  artifact_manifest_path?: string;
  selected_artifact_ids?: string[];
}
```

Add a versioned result:

```ts
interface RuntimeLaunchResult {
  contract_version: 'miadi-agent-runtime-result.v1';
  run_id: string;
  session_id: string;
  provider_id: string;
  provider_session_id?: string;
  status: 'queued' | 'starting' | 'running' | 'needs-human' | 'succeeded' | 'failed' | 'continued' | 'cancelled';
  artifact_manifest_path: string;
  continuation_payload?: SessionInheritancePayload;
  trace_ref: string;
  log_ref: string;
  error?: {
    code: string;
    message: string;
    retryable: boolean;
  };
}
```

Add a session artifact manifest:

```ts
type ArtifactType =
  | 'source_transcript'
  | 'source_media'
  | 'transcript_summary'
  | 'inquiry_scaffold'
  | 'pde_decomposition'
  | 'qmd_enrichment'
  | 'four_questions'
  | 'issue_draft'
  | 'stc_seed'
  | 'parent_context_decision'
  | 'runtime_prompt'
  | 'runtime_log'
  | 'runtime_trace'
  | 'patch'
  | 'summary'
  | 'continuation_payload';

interface ArtifactRef {
  id: string;
  type: ArtifactType;
  path: string;
  uri?: string;
  mime_type?: string;
  sha256?: string;
  role: 'input' | 'output' | 'handoff' | 'evidence';
  lifecycle_state:
    | 'captured'
    | 'normalized'
    | 'scaffolded'
    | 'drafted'
    | 'seeded'
    | 'delegated'
    | 'returned'
    | 'archived';
  created_by: string;
  provider_id?: string;
  trace_id: string;
  source_session_id?: string;
}

interface SessionArtifactManifest {
  manifest_version: 'miadi-session-artifacts.v1';
  session_id: string;
  trace_id: string;
  issue_anchor?: string;
  created_at: string;
  updated_at: string;
  artifacts: ArtifactRef[];
}
```

Extend `session_inheritance`:

```ts
interface SessionInheritancePayload {
  parent_session_id: string;
  narrative_context: Record<string, unknown>;
  incomplete_work: Record<string, unknown>;
  trace_id: string;
  parent_trace_id?: string;
  artifact_manifest_path: string;
  carry_forward_artifact_ids: string[];
  parent_context_decision: {
    mode: 'inherit' | 'summarize' | 'fork' | 'fresh';
    reason: string;
    selected_artifact_ids: string[];
    omitted_artifact_ids?: string[];
    human_confirmed?: boolean;
  };
}
```

Clarify provider capability negotiation:

```ts
type ProviderCapability =
  | 'headless_launch'
  | 'stream_events'
  | 'structured_json_result'
  | 'resume_session'
  | 'workspace_mounts'
  | 'mcp'
  | 'charts'
  | 'human_pause'
  | 'patch_output'
  | 'artifact_manifest';
```

## Session continuity / artifact layout implications

Recommended canonical session root:

```text
.miadi/
  sessions/
    <session_id>/
      session.json
      chart.jsonl
      artifacts/
        manifest.json
        source/
          transcript.md
          source-metadata.json
        inquiry/
          inquiry-scaffold.md
          pde/
            <pde_uuid>/
              decomposition.json
              decomposition.md
              validation.json
          qmd/
            pde-inquiry-enrichment.md
          four-questions.md
        issue/
          issue-draft.md
        stc/
          stc-seed.json
        parent-context-decision.json
      runs/
        <run_id>/
          launch.json
          result.json
          provider-events.jsonl
          logs/
            runtime.jsonl
          traces/
            a2a.jsonl
          artifacts/
      handoff/
        session-inheritance.json
        continuation.md
```

Boundary rule:
- Miadi owns `.miadi/sessions/<session_id>/` as the canonical durable session pack because Miadi owns persistence, product concerns, issue traceability, and parent-context decisions.
- `runtime/hermes-agent` may write directly into the passed `artifact_root`, or write to `runtime/hermes-agent/output/<run_id>/` and let the adapter sync into the canonical manifest.
- The runtime must return `artifact_manifest_path`, `trace_ref`, and `log_ref`; it must not require Miadi to scrape provider stdout to discover important artifacts.

Transcript-inquiry as a session pack:
- `source_transcript`: original transcript or source artifact, with source URI/path and checksum if available.
- `inquiry_scaffold`: questions, facets, or RISE/PDE framing extracted from the source.
- `pde_decomposition`: stored PDE UUID and filesystem/Redis refs.
- `qmd_enrichment`: QMD search/query output refs.
- `four_questions`: structural-thinking questions with source tracing.
- `issue_draft`: draft GitHub issue body and labels/milestone if known.
- `stc_seed`: desired outcome, current reality, action steps, parent chart/action refs, and engineer/ceremony/story perspective notes.
- `parent_context_decision`: why this run inherits, summarizes, forks, or starts fresh.

## Provider-neutral orchestration implications

Current stated parity target:
- Phase 1 must launch a coding-agent session against a workspace, pass prompt plus scoped context, collect artifacts/logs/results in a stable layout, support human-review pause/continue points, and normalize success/failure/continuation across providers.

Runtime consequence:
- Provider identity is not enough. Each adapter needs a declared capability profile.
- Miadi-Code already has a feature matrix where Claude supports charts/MCP and Gemini/Copilot have session persistence but not the same chart/MCP surface. Miadi-Agent should preserve that reality as capability negotiation.
- A provider can be compatible at the minimal level without supporting every advanced feature, but it must still emit the same `RuntimeLaunchResult` and artifact manifest.
- Provider-specific session IDs must be stored as `provider_session_id`; Miadi `session_id` remains the platform continuity key.
- Human pause/continue must be a lifecycle state, not a provider stderr convention.
- Transcript-inquiry artifacts should enter the provider as file refs plus a compact prompt, not as hidden, provider-specific context stuffing.

Minimum provider adapter contract:
- `launch(request) -> RuntimeLaunchResult`
- `resume(session_id, provider_session_id, request_delta) -> RuntimeLaunchResult`
- `capabilities() -> ProviderCapability[]`
- `normalize_event(provider_event) -> EngineEvent | RuntimeTraceEvent`
- `collect_artifacts(run_id, artifact_root) -> ArtifactRef[]`

## Risks, rename triggers, and phase ordering

Risks:
- Full import now would blur ownership and make fork drift harder to reason about.
- Early rename to `runtime/miadi-agent` would create churn before the contract proves itself.
- Adapter bloat could become the hidden runtime if launch/result/artifact schemas are not explicit.
- Provider-specific quirks could leak into the common surface unless capabilities are negotiated.
- A2A could again become queue mechanics without runtime meaning unless a real adapter validates inheritance and result flow.
- Transcript artifacts can become unbounded payload stores unless traces record refs and sizes, not full content.

Rename triggers:
- `RuntimeLaunchRequest` and `RuntimeLaunchResult` v1 are accepted in the rispecs.
- A canonical `artifact_root` and manifest layout are accepted.
- `session_inheritance` includes artifact manifest refs and parent-context decision.
- At least one real runtime adapter executes through the contract, not a simulated route.
- The provider parity matrix is documented with required and optional capabilities.
- Fork policy is decided: pinned checkout, submodule, or first-class package/container.

Recommended phase order:
1. Freeze boundary language: keep `runtime/hermes-agent`, product name `miadi-agent`.
2. Add the launch/result/artifact/session-inheritance schemas to the specs.
3. Decide canonical artifact root, with `.miadi/sessions/<session_id>/` as the proposed session pack.
4. Implement one launcher path and one real provider adapter.
5. Add A2A message `trace_id` persistence and inheritance read-at-startup behavior.
6. Add provider capability matrix and parity validation.
7. Use transcript-inquiry intake as a contract test: source transcript -> inquiry scaffold -> issue draft -> STC seed -> runtime handoff -> continuation payload.
8. Revisit rename or extraction only after the contract survives that test.
