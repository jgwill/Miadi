# Phase 1 Launch Contract Draft: miadi-agent

**Runtime boundary:** `runtime/hermes-agent`  
**Service identity:** `miadi-agent`  
**Status:** Draft for phase-1 stabilization

## Purpose

Define the smallest launch contract Miadi needs in order to start, continue, inspect, and stop a `miadi-agent` coding-agent session without absorbing runtime implementation details into Miadi application code.

Phase 1 treats `runtime/hermes-agent` as an isolated runtime boundary. Miadi owns launch policy and service integration; the runtime owns bootstrap, execution lifecycle, provider dispatch, continuity, and artifacts. The contract must stay narrow enough to support later provider parity across `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`, and future providers.

## Invocation Shape

Phase 1 should support a separate process boundary first.

Preferred shape:

```text
runtime/hermes-agent/bin/miadi-agent run --contract <contract.json>
```

Acceptable equivalent shapes:

```text
runtime/hermes-agent/bin/miadi-agent run --contract-json '<json>'
runtime/hermes-agent/bin/miadi-agent run < contract.json
```

The adapter launches the runtime from Miadi, passes a single task envelope, and receives a structured result envelope on process completion or pause. Long-running service mode can be introduced later if it preserves the same envelope semantics.

## Inputs

The launch envelope should contain:

| Field | Required | Notes |
|---|---:|---|
| `contract_version` | yes | Initial value: `miadi-agent.launch.v1`. |
| `task.id` | yes | Stable Miadi task/session correlation id. |
| `task.prompt` | yes | User or orchestration prompt to execute. |
| `workspace.path` | yes | Absolute or adapter-resolved workspace path. |
| `session.id` | yes | Stable session id for continuity. |
| `session.thread_id` | no | Existing thread/conversation id when continuing work. |
| `session.continuation_token` | no | Runtime-issued token from a prior paused/continued result. |
| `config.profile` | yes | Named runtime/provider policy profile. |
| `provider.id` | no | Requested provider such as `claude-code`; runtime may choose default when omitted. |
| `policy.execution_mode` | yes | Example values: `plan`, `execute`, `review`, `resume`. |
| `policy.human_review` | no | Whether approval checkpoints are expected. |
| `artifacts.root` | yes | Miadi-approved directory where runtime artifacts may be written. |
| `metadata` | no | Issue/spec traceability, caller identity, labels, or routing hints. |

Phase 1 input rules:

- The runtime must not infer workspace ownership from the current shell directory alone.
- The adapter must pass explicit workspace, session, config, and artifact paths.
- Provider-specific options belong under a provider-scoped key and must not replace the common fields.

## Outputs

The runtime returns one structured result envelope.

| Field | Required | Notes |
|---|---:|---|
| `contract_version` | yes | Same contract family as the launch envelope. |
| `task.id` | yes | Echoes the requested task id. |
| `session.id` | yes | Echoes or confirms the session id. |
| `session.thread_id` | no | Runtime thread id for future continuation. |
| `status` | yes | One of the phase-1 lifecycle states. |
| `summary` | yes | Short human-readable result summary. |
| `artifacts` | yes | Paths to transcript, logs, patches, reports, and generated files. |
| `continuation` | no | Required when status is `continued` or `needs-human`. |
| `error` | no | Structured error code/message when status is `failed`. |
| `provider` | yes | Actual provider id and provider run id when available. |

The process exit code should mirror the result envelope:

- `0`: `succeeded` or clean `continued`
- `2`: `needs-human`
- `1`: `failed`
- `3`: invalid launch envelope or unsupported contract version

## Lifecycle States

Phase 1 normalizes runtime execution to these states:

| State | Meaning |
|---|---|
| `queued` | Accepted by Miadi or the runtime but not yet executing. |
| `running` | Runtime has started provider work. |
| `needs-human` | Execution paused for approval, missing input, conflict, or escalation. |
| `continued` | Work paused cleanly and produced a continuation payload for a later launch. |
| `succeeded` | Task completed and artifacts are available. |
| `failed` | Task could not complete; error details and logs are available. |

For a one-shot process invocation, `queued` and `running` may appear only in logs or streaming events. The final result must be one of `needs-human`, `continued`, `succeeded`, or `failed`.

## Session Continuity

The runtime owns session continuity. Miadi provides stable ids and persists returned continuation references.

Minimum continuity behavior:

- A new launch with the same `session.id` and returned continuation token resumes the same logical work.
- The runtime records enough transcript and provider state to explain what happened before a pause.
- The adapter stores only contract-level continuation data, not provider-private internals.
- If a provider cannot resume natively, the runtime must reconstruct enough context from transcript and artifacts to continue predictably or return `failed` with a clear reason.
- A2A material remains reference vocabulary for delegation and continuation, not an assumed production substrate until revalidated.

## Artifacts and Logs

All runtime output for a launch must live under `artifacts.root`.

Recommended layout:

```text
<artifacts.root>/
  runs/<task.id>/
    contract.input.json
    contract.result.json
    transcript.md
    runtime.log
    provider.log
    summary.md
    patches/
    files/
    traces/
```

Artifact rules:

- `contract.input.json` and `contract.result.json` should be preserved for replay and inspection.
- `transcript.md` should contain the operator-readable conversation and major decisions.
- `runtime.log` should contain runtime bootstrap, lifecycle, dispatch, and continuation events.
- `provider.log` should contain provider-specific execution output when available.
- Generated patches, reports, and files should be listed in the result envelope with stable relative paths.
- Logs must avoid embedding secrets from config profiles or provider credentials.

## Adapter vs Runtime Responsibilities

| Area | Miadi adapter/platform | `runtime/hermes-agent` |
|---|---|---|
| Product identity | Presents service as `miadi-agent`. | Reports runtime identity and version. |
| Launch policy | Chooses when and why to launch. | Validates launch envelope and starts execution. |
| Routing | Connects user, issue, spec, and workspace context. | Executes against the provided workspace context. |
| Config | Selects profile and passes allowed config references. | Resolves runtime/provider behavior from the profile. |
| Provider selection | May request a provider or default policy. | Owns provider dispatch shim and provider-specific handling. |
| Lifecycle | Persists status and exposes it to Miadi. | Emits lifecycle state and final result envelope. |
| Continuity | Stores session ids and continuation payloads. | Owns transcript, resume mechanics, and provider state. |
| Artifacts | Provides approved artifact root and indexes outputs. | Writes logs, traces, patches, summaries, and result files. |
| Human review | Presents approval/escalation UI or workflow. | Pauses with `needs-human` and a clear continuation request. |

The adapter must stay thin. If logic is required to bootstrap providers, normalize lifecycle, resume sessions, or produce artifacts, it belongs in the runtime unless there is a deliberate contract change.

## Open Decisions

- Fork mode for `runtime/hermes-agent`: submodule, pinned checkout, or full import.
- Final process model: one-shot CLI first, daemon/service mode, or both.
- Exact JSON schema location and validation mechanism.
- Which provider is the phase-1 default.
- Minimum parity threshold against Miadi-Code for launch readiness.
- Whether `miadi-orchestration-kit` consumes this launch contract directly or through a separate orchestration contract.
- Rename trigger for moving from `runtime/hermes-agent` to a future `runtime/miadi-agent`.
- How much A2A continuation vocabulary should be promoted after revalidation.

## Tiny Smoke-Test Checklist

- Launch `miadi-agent` against a disposable workspace with a prompt, session id, config profile, and artifact root.
- Confirm `contract.input.json`, `contract.result.json`, `transcript.md`, and logs are written under the expected run directory.
- Confirm a successful task returns `status: "succeeded"` and exit code `0`.
- Force a human-review pause and confirm `status: "needs-human"`, exit code `2`, and a continuation payload.
- Relaunch with the same `session.id` plus continuation token and confirm the runtime resumes the same logical session.
