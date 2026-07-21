# Miadi-Agent ACP Session Preset Contract

**Document ID**: `miadi-agent-acp-session-preset-contract-v1`
**Status**: Draft / implementation-facing
**Layer**: editor-session metadata above ACP, beside launch/orchestration contracts
**Primary tracking issue**: `jgwill/Miadi#299`
**Supporting issues**: `jgwill/Miadi#250`, `jgwill/Miadi#252`, `jgwill/Miadi#298`, `jgwill/Miadi#296`, `jgwill/Miadi#230`

---

## Purpose

Define what Miadi adds when an editor UI talks to Miadi-Agent through ACP.

ACP already gives the runtime transport and session protocol. Miadi must add the product context that raw ACP should not own:
- workspace preset and root selection
- issue/spec/session anchors
- artifact routing
- Miadi session metadata
- policy around exposed runtime profiles, tools, repos, and approval flow

This contract is grounded in `/workspace/repos/miadisabelle/hermes-vscode`, where the extension:
- resolves and trust-checks a local `hermes` binary
- launches `hermes acp` as a stdio subprocess
- speaks newline-delimited JSON-RPC 2.0
- calls `initialize` with `protocolVersion: 1`
- creates or loads sessions with `session/new` and `session/load`
- sends prompts with `session/prompt`
- receives `session/update` notifications for streamed text, thoughts, tool calls, usage, and session title
- handles `session/request_permission`
- sends `session/cancel` as a notification
- stores a local chat session id and the returned ACP `sessionId` in VS Code `workspaceState`

---

## Position In The Stack

```text
VS Code sidebar / Miadi operator panel
  -> Miadi ACP session preset
    -> ACP client
      -> `hermes acp`
        -> runtime/hermes-agent ACP adapter
          -> Miadi adapter / orchestration hooks
```

The editor owns presentation and operator input. ACP owns runtime session exchange. Miadi owns the context layer that makes an ACP session meaningful inside Mighty Eagle and IronSilk work.

---

## Non-Goals

- Replacing ACP with a Miadi-specific editor protocol
- Pushing orchestration recipes into the VS Code extension
- Making the editor parse provider stdout or infer task state from logs
- Storing provider-native session state as the Miadi source of truth
- Allowing workspace-local settings to silently choose an arbitrary runtime binary
- Defining a full UI design system for the operator panel
- Defining runtime launch v1 again; that belongs to `01-launch-contract.spec.md`

---

## MiadiAcpSessionPreset v1

```ts
interface MiadiAcpSessionPresetV1 {
  contract_version: "miadi-agent.acp-session-preset.v1";
  preset_id: string;
  title: string;

  workspace: {
    roots: WorkspaceRootV1[];
    default_root_id: string;
    root_selection:
      | "preset-default"
      | "operator-prompt"
      | "active-editor-fallback";
  };

  runtime: {
    command: string;
    args: ["acp"];
    profile?: string;
    env?: Record<string, string>;
    mcp_servers: AcpMcpServerRefV1[];
  };

  anchors: {
    issues: string[];
    specs: string[];
    sessions?: string[];
    charts?: string[];
  };

  context_injection: {
    include_active_file: boolean;
    include_selection: boolean;
    include_open_tabs: boolean;
    include_issue_anchors: boolean;
    include_spec_anchors: boolean;
    include_artifact_root: boolean;
    max_selection_chars: number;
  };

  artifacts: {
    root: string;
    route_tool_locations: boolean;
    route_media_refs: boolean;
    manifest_path: string;
  };

  policy: {
    allow_write: boolean;
    allow_network: boolean;
    permission_mode: "prompt" | "deny" | "allow-once-per-request";
    trusted_runtime_binary_required: boolean;
  };

  metadata: {
    owner: "miadi";
    created_by: "mighty-eagle" | "ironsilk" | "manual";
    related_contracts: string[];
  };
}

interface WorkspaceRootV1 {
  id: string;
  path: string;
  role: "primary" | "runtime" | "spec" | "reference";
  writable: boolean;
}

interface AcpMcpServerRefV1 {
  name: string;
  command?: string;
  args?: string[];
  env?: Record<string, string>;
}
```

### Preset rules

- `workspace.roots` must be explicit; the adapter must not depend on shell cwd alone.
- `workspace.default_root_id` is the ACP `cwd` unless the operator deliberately chooses another root.
- Multi-root editor windows must resolve to one active ACP `cwd` before `session/new`, `session/load`, or `session/prompt`.
- `runtime.command` may be `hermes` during local proof work, but production presets should resolve to a trusted absolute binary or a controlled runtime wrapper.
- Workspace-scoped runtime binary overrides must be ignored or require explicit trust, matching the reference extension's security posture.
- `mcp_servers` may start as `[]`, matching the current reference behavior, but the field must exist so Miadi can add controlled server refs later.
- Artifact paths must resolve inside the selected workspace's Miadi session pack unless a preset explicitly marks them reference-only.

---

## Editor Session Metadata v1

```ts
interface MiadiEditorSessionMetadataV1 {
  contract_version: "miadi-agent.editor-session.v1";
  editor_session_id: string;
  miadi_session_id: string;
  preset_id: string;

  workspace: {
    selected_root_id: string;
    cwd: string;
  };

  anchors: {
    issues: string[];
    specs: string[];
    run_id?: string;
    orchestration_id?: string;
  };

  acp: {
    session_id?: string;
    protocol_version: 1;
    runtime_command_ref: string;
  };

  artifacts: {
    root: string;
    manifest_path: string;
    event_log_path: string;
    transcript_path: string;
  };

  state: {
    status:
      | "created"
      | "connecting"
      | "connected"
      | "running"
      | "needs-human"
      | "cancelled"
      | "completed"
      | "failed";
    last_prompt_at?: string;
    last_update_at?: string;
  };
}
```

### Metadata ownership

Miadi owns:
- `editor_session_id`
- `miadi_session_id`
- selected workspace root
- issue/spec/session anchors
- artifact root and manifest references
- operator approval decisions
- cross-links to launch/orchestration records

ACP/runtime owns:
- ACP `sessionId`
- `session/load` and provider/session resume mechanics
- streamed `session/update` payloads
- tool call ids and raw tool progress
- usage/model/title updates
- runtime transcript, trace, and normalized provider details

The editor may cache metadata for responsiveness, but the durable Miadi record must live in the `.miadi/sessions/<miadi_session_id>/...` pack or an equivalent Miadi-owned persistence layer.

---

## Expected Session Flow

1. The editor opens the Miadi operator panel and asks the Miadi adapter for a preset.
2. The adapter resolves the selected workspace root and returns `MiadiAcpSessionPresetV1`.
3. The editor/adapter verifies the runtime binary trust rule and starts the ACP client.
4. The ACP client launches `runtime.command args` as stdio, normally `hermes acp`.
5. The client calls `initialize` with `{ protocolVersion: 1 }`.
6. If `MiadiEditorSessionMetadataV1.acp.session_id` exists, the client attempts `session/load` with `{ sessionId, cwd, mcpServers }`.
7. If load fails or no ACP id exists, the client calls `session/new` with `{ cwd, mcpServers }`.
8. The editor builds a prompt envelope from the operator message plus allowed context injection.
9. The client sends `session/prompt` with `{ sessionId, prompt: [{ type: "text", text }] }`.
10. The adapter mirrors `session/update` notifications into UI state and Miadi event/transcript artifacts.
11. `session/request_permission` becomes a Miadi approval event; the editor displays the request but does not invent policy.
12. On completion, Miadi persists the ACP `sessionId`, updated metadata, transcript refs, event refs, and artifact manifest refs.

---

## Prompt Context Rules

The reference extension prepends active editor context, small selections, open tabs, selected skills, and referenced file paths into prompt text. Miadi may reuse that tactic for phase 1, but the injected block must be deterministic and traceable.

Phase-1 prompt prefix shape:

```text
[Miadi workspace: <root_id> <absolute_path>]
[Miadi issues: jgwill/Miadi#299, ...]
[Miadi specs: rispecs/miadi-code/miadi-agent/SPEC.md, ...]
[Miadi artifact root: .miadi/sessions/<miadi_session_id>/...]
[Active file: <relative_path>]
[Selection lines <start>-<end>]
```

Rules:
- The prefix must only include anchors allowed by the preset.
- Large selections must be summarized by length and line range rather than pasted whole.
- Attached files should be sent as path references, not copied into the prompt by default.
- Selected skills may be sent as advice, but durable capability policy stays in the preset and orchestration layer.
- The prefix must not include secrets, credentials, or private config values.

---

## Artifact Routing

Canonical ACP editor session artifacts should align with the existing Miadi session pack:

```text
.miadi/sessions/<miadi_session_id>/
  editor-session.json
  transcript.ndjson
  transcript.md
  runs/<run_id>/
    acp-events.jsonl
    acp-permissions.jsonl
    artifacts/
    artifact-manifest.json
```

Routing rules:
- `session/update` events are mirrored to `acp-events.jsonl`.
- Permission requests and operator responses are mirrored to `acp-permissions.jsonl`.
- Runtime artifact references are indexed in `artifact-manifest.json`; the editor must not scrape stdout for artifacts.
- Tool locations may be opened in the editor, but opening a file is a UI convenience and not artifact persistence.
- `MEDIA:/path` references may render only when the path is under the approved media/artifact root.

---

## Relation To Launch And Orchestration Contracts

ACP editor sessions are interactive. The phase-1 launch contract is batch/headless. They should meet through shared metadata, not by pretending they are the same transport.

Mapping rules:
- An ACP editor turn may create an `orchestration_id` when it becomes a bounded work unit.
- An orchestration run may link back to `editor_session_id` and `acp.session_id` for continuity.
- `run_id`, `trace_id`, and artifact refs must remain Miadi-owned identifiers.
- ACP `sessionId` is runtime continuity data, not the primary Miadi session id.
- Launch/orchestration status is still normalized by contracts `01` and `02`; the editor only reflects it.

---

## What Must Not Move Into The Editor Layer

The editor layer must not own:
- provider selection policy beyond presenting Miadi-approved choices
- long-running orchestration recipes
- runtime lifecycle state machines
- provider-specific CLI quirks
- artifact discovery by parsing stdout
- canonical transcript generation
- database writes beyond Miadi-approved session metadata persistence
- hidden auto-approval of tool requests
- issue/spec routing decisions

The editor can show, request, and forward. Miadi and the runtime own the durable work.

---

## First Small Implementation Move

Fork or adapt the existing Hermes VS Code extension in a narrow Miadi branch and add one preset loader that:
1. resolves the active Mighty Eagle root as `workspace.default_root_id`
2. injects `jgwill/Miadi#299` and the Miadi-Agent spec/contract paths into the prompt prefix
3. stores `editor-session.json` beside the existing `.miadi/sessions/<session_id>/` artifacts
4. preserves the current `hermes acp` JSON-RPC flow unchanged

No submodule is required for this contract step. A submodule should wait until the runtime checkout path or extension fork path has a committed owner.
