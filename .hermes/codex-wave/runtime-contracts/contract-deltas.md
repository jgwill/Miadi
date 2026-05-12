# Contract Deltas for `jgwill/Miadi#250`

- Add `RuntimeLaunchRequest` v1 to the Miadi-Agent runtime spec with `contract_version`, `run_id`, `session_id`, `parent_session_id`, `trace_id`, `issue_anchor`, `workspace`, `task`, `provider`, `config_profile`, `execution_mode`, `policy_flags`, `continuity`, and `artifact_root`.

- Add `RuntimeLaunchResult` v1 with normalized `status`, `provider_session_id`, `artifact_manifest_path`, `continuation_payload`, `trace_ref`, `log_ref`, and structured `error`.

- Freeze lifecycle vocabulary for launch results: `queued`, `starting`, `running`, `needs-human`, `succeeded`, `failed`, `continued`, `cancelled`.

- Add `SessionArtifactManifest` v1 and `ArtifactRef` to make transcript/source artifact, inquiry scaffold, PDE decomposition, QMD enrichment, four-questions output, issue draft, STC seed, parent-context decision, runtime prompt, runtime log, trace, patch, summary, and continuation payload inspectable.

- Clarify default artifact layout. Proposed canonical root: `.miadi/sessions/<session_id>/`; runtime-local output may exist at `runtime/hermes-agent/output/<run_id>/` only if the adapter syncs or references it from the canonical manifest.

- Extend A2A `session_inheritance` with `artifact_manifest_path`, `carry_forward_artifact_ids`, `parent_trace_id`, and `parent_context_decision`.

- Make `trace_id` a persisted field on stored A2A message objects, not only a trace-log concern.

- Adopt tracing evolution fields already named by the A2A tracing spec: `runtimeId`, `hostId`, `parentTraceId`, `messageSchemaVersion`, and `handoffKind`.

- Add provider capability negotiation. Minimum capability vocabulary: `headless_launch`, `stream_events`, `structured_json_result`, `resume_session`, `workspace_mounts`, `mcp`, `charts`, `human_pause`, `patch_output`, `artifact_manifest`.

- Separate Miadi `session_id` from provider-native `provider_session_id`; provider resume is optional capability, while Miadi session continuity is mandatory.

- Add a minimal provider adapter API: `launch`, `resume`, `capabilities`, `normalize_event`, and `collect_artifacts`.

- State that old A2A demo routes remain historical until a real runtime adapter performs delegated execution and emits a normalized result.

- Add a transcript-inquiry contract test to #250: source transcript -> inquiry scaffold -> issue draft -> STC seed -> runtime handoff -> continuation payload.

- Add artifact lifecycle vocabulary for inquiry packs: `captured`, `normalized`, `scaffolded`, `drafted`, `seeded`, `delegated`, `returned`, `archived`.

- Define STC seed fields for transcript intake: `desiredOutcome`, `currentReality`, `actionSteps`, `parentChartId`, `parentActionStepId`, `sourceArtifactIds`, `issueAnchor`, and `traceId`.

- Add an issue comment proposing that `miadi-orchestration-kit` owns recipes and provider parity rules, while `miadi-agent` exposes the narrow launch/result/artifact/provider surface.

- Add rename triggers before `runtime/hermes-agent` becomes `runtime/miadi-agent`: launch/result schemas accepted, artifact manifest accepted, inheritance payload accepted, real adapter validated, provider matrix documented, and fork policy decided.

- Add phase ordering to #250: boundary freeze, schemas, artifact root, launcher/provider adapter, A2A trace persistence, provider matrix, transcript-inquiry contract test, then rename/extract decision.
