# Session Layer Notes: Kherix <-> MiaClaw

## RISE framing

### Reverse-engineer

The proven lane is a host-local adapter on `as` calling MiaClaw on `gaia`:

- Adapter path: `/home/mia/.hermes/pto/gaia-endpoint-pebble/gaia-endpoint.mjs`
- Gateway default: `https://gaia.tail3b11eb.ts.net`
- Current commands:
  - `responses` -> `POST /v1/responses`
  - `tool <tool-name>` -> `POST /tools/invoke`
- Current exact continuity header:
  - `x-openclaw-session-key: <session-key>`
- Current optional routing header:
  - `x-openclaw-message-channel: <channel>`
- Current auth:
  - `Authorization: Bearer <OPENCLAW_GATEWAY_TOKEN>`
  - local shell maps `OPENCLAW_GATEWAY_TOKEN="$MIACLAW_TOKEN"`
- Current body for responses:
  - `{ "model": "openclaw/default", "input": "...", "user": "..."? }`
- Current body for tool calls:
  - `{ "tool": "<name>", "args": {...}, "action": "..."? }`

The important empirical point is that explicit session keys work. The live lane
used `kherix-gaia-pde-2604271319`, and MiaClaw could continue across multiple
threaded prompts long enough to produce a remote PDE artifact named
`carry-forward-pack.md`.

### Intent-extract

The creator intent is not just "call a remote model." The intent is a durable
collaboration lane where Kherix can delegate a bounded thread to MiaClaw,
continue it across turns, receive remote work artifacts, and later fold those
artifacts into Miadi runtime planning.

The structural tension is:

- Desired outcome: a session can be resumed, inspected, handed off, and promoted
  into Miadi runtime artifacts.
- Current reality: continuity works when the same `--session` key is reused, but
  history and artifact retrieval are weak. `sessions_history` visibility can be
  forbidden, so the remote session may remember more than the coordinator can
  later inspect.

### Specify

The next layer should specify a session/artifact contract above the adapter. The
adapter should keep doing simple transport. The runtime should own session
state, transcript capture, artifact indexing, handoff summaries, lifecycle
states, retrieval fallbacks, and provider-neutral result envelopes.

### Export

The export path for Miadi is a small contract slice:

1. Define a session manifest and artifact index.
2. Require every multi-message collaboration to produce a handoff artifact.
3. Normalize lifecycle states across local, remote, and provider-backed sessions.
4. Keep the `runtime/hermes-agent` boundary responsible for continuity and
   artifacts.
5. Let Miadi platform and `miadi-orchestration-kit` consume that contract without
   owning adapter-specific quirks.

## What is already working in the Kherix↔MiaClaw lane

- Kherix can reach MiaClaw through the existing local adapter.
- The adapter already has the right minimal shape: one CLI, bearer token auth,
  `/v1/responses`, `/tools/invoke`, exact session keys, optional channels, and
  raw JSON output with `--json`.
- `--session <key>` maps directly to `x-openclaw-session-key`, which is the
  strongest proven continuity primitive.
- `--channel <name>` maps to `x-openclaw-message-channel`, giving a first hook
  for separating work lanes such as `brief`, `work`, `artifact`, `handoff`, and
  `retrieval`.
- `--user <id>` can derive continuity for `/v1/responses`, but the proven
  pattern should prefer explicit `--session` keys when a collaboration lane
  matters.
- The live session key `kherix-gaia-pde-2604271319` proves a concrete naming
  pattern: coordinator, remote host, purpose, timestamp.
- MiaClaw could complete multi-turn work and produce a named remote artifact,
  `carry-forward-pack.md`, from a PDE thread.
- The pattern matches the branch mission: thin local adapter, isolated runtime
  concerns, stable launch/session contract, and provider-neutral orchestration
  later.

## What is missing for durable multi-message collaboration

- A session registry. Today the session key is operator memory plus CLI input,
  not a durable manifest with owner, purpose, remote host, channels, lifecycle
  state, and known artifacts.
- A transcript contract. The remote session can continue, but the coordinator
  may not be able to reconstruct what happened if `sessions_history` is
  forbidden.
- An artifact registry. A remote path or artifact name such as
  `carry-forward-pack.md` is not enough. The coordinator needs producer,
  session key, remote locus, digest when available, retrieval method, and local
  cache status.
- A handoff summary requirement. If history cannot be read later, every serious
  session must periodically emit `handoff-summary.md` or `carry-forward-pack.md`
  content back into the live thread.
- Parent/child lineage. A remote PDE session should record its parent session,
  source prompt, trace id, and successor sessions.
- Lifecycle states. There is no shared vocabulary for `queued`, `running`,
  `needs-human`, `artifact-ready`, `continued`, `succeeded`, or `failed`.
- Retrieval ergonomics. `sessions_history` exists as a tool example, but the
  observed access restriction means the protocol must include a fallback:
  ask the live remote session to quote, rewrite, or re-export the needed
  artifact in the current session.
- Channel semantics. `--channel` is available but not yet governed. Without a
  small vocabulary, it becomes another free-form label.
- Idempotency and sequence. Repeated prompts against the same session need turn
  ids, expected previous artifact ids, and "do not restart" language to avoid
  duplicate or forked work.
- Adapter/runtime separation. The adapter should not grow a hidden runtime. It
  should remain a stateless transport shim while `runtime/hermes-agent` owns
  session continuity and artifacts.

## Proposed session/artifact contract fields

### Session manifest: `session-manifest.json`

Required fields:

```json
{
  "session_key": "kherix-gaia-pde-2604271319",
  "session_kind": "remote_claw_collaboration",
  "coordinator": {"agent": "Kherix", "host": "as"},
  "remote": {"agent": "MiaClaw", "host": "gaia"},
  "purpose": "pde",
  "created_at": "2026-04-27T13:19:00-04:00",
  "updated_at": "2026-04-28T00:00:00-04:00",
  "state": "active",
  "channels": ["brief", "work", "artifact", "handoff", "retrieval"],
  "parent_session_key": null,
  "trace_id": "trace_kherix_gaia_pde_2604271319",
  "workspace": {
    "coordinator_root": "/usr/local/src/mightyeagle",
    "remote_root": "gaia:remote-workspace-unknown"
  },
  "artifact_index": "artifacts/index.json",
  "transcript": "transcript.ndjson",
  "handoff": "handoff-summary.md",
  "retrieval_policy": "live_thread_quote_fallback"
}
```

Session lifecycle states:

- `planned`
- `opened`
- `active`
- `waiting_on_remote`
- `needs_human`
- `artifact_ready`
- `handoff_ready`
- `continued`
- `succeeded`
- `failed`
- `archived`

### Turn record: `transcript.ndjson`

Each turn should be append-only:

```json
{
  "turn_id": "turn_0007",
  "timestamp": "2026-04-28T09:15:00-04:00",
  "direction": "kherix_to_miaclaw",
  "channel": "work",
  "session_key": "kherix-gaia-pde-2604271319",
  "request": {
    "route": "/v1/responses",
    "model": "openclaw/default",
    "headers": {
      "x-openclaw-session-key": "kherix-gaia-pde-2604271319",
      "x-openclaw-message-channel": "work"
    }
  },
  "summary": "Continue remote PDE and produce a carry-forward pack.",
  "artifact_refs": ["artifact_carry_forward_pack"],
  "state_after": "artifact_ready"
}
```

### Artifact index: `artifacts/index.json`

Artifact records should not assume local readability:

```json
{
  "artifact_id": "artifact_carry_forward_pack",
  "name": "carry-forward-pack.md",
  "type": "handoff_pack",
  "producer": {
    "agent": "MiaClaw",
    "host": "gaia",
    "session_key": "kherix-gaia-pde-2604271319"
  },
  "remote_ref": {
    "kind": "remote_workspace_path",
    "path": ".pde/<remote-session>/carry-forward-pack.md",
    "visibility": "remote_only_until_quoted_or_exported"
  },
  "local_ref": {
    "path": null,
    "cache_state": "not_cached"
  },
  "content_digest": null,
  "created_at": "2026-04-27T00:00:00-04:00",
  "state": "indexed",
  "retrieval": {
    "primary": "artifact_fetch_when_available",
    "fallback": "ask_live_session_to_quote_or_rewrite",
    "history_tool": "sessions_history",
    "history_access": "forbidden_observed"
  }
}
```

Artifact states:

- `declared`
- `indexed`
- `quoted`
- `fetched`
- `cached`
- `superseded`
- `inaccessible`

### Handoff summary: `handoff-summary.md`

Every durable collaboration should maintain a compact handoff with these fields:

- `session_key`
- `channel`
- `producer`
- `last_confirmed_state`
- `what_changed`
- `decisions`
- `open_questions`
- `artifact_refs`
- `retrieval_status`
- `next_prompt`
- `constraints`

For a PDE-producing remote thread, `carry-forward-pack.md` can be the fuller
handoff artifact, while `handoff-summary.md` stays short and predictable.

### Runtime result envelope: `final-result.json`

The runtime should normalize remote results:

```json
{
  "status": "continued",
  "session_key": "kherix-gaia-pde-2604271319",
  "channel": "handoff",
  "trace_id": "trace_kherix_gaia_pde_2604271319",
  "summary": "Remote PDE produced carry-forward-pack.md; history retrieval remains restricted.",
  "artifact_refs": ["artifact_carry_forward_pack"],
  "next_actions": [
    "Ask MiaClaw to quote carry-forward-pack.md into the live thread if direct retrieval fails.",
    "Promote stable fields into miadi-agent session contract."
  ],
  "logs": ["transcript.ndjson", "retrieval-log.ndjson"]
}
```

## How this could map into miadi-agent runtime or orchestration-kit responsibilities

### Adapter concerns

The Gaia adapter should stay narrow:

- Map local credential names, especially `MIACLAW_TOKEN` to
  `OPENCLAW_GATEWAY_TOKEN`.
- Send `Authorization`, `content-type`, `x-openclaw-session-key`, and
  `x-openclaw-message-channel`.
- Expose `responses`, `tool`, `--json`, `--session`, `--channel`, `--user`,
  `--args`, and `--action`.
- Return raw text or JSON without deciding runtime lifecycle semantics.

### `runtime/hermes-agent` / `miadi-agent` concerns

The runtime should own:

- Session manifest creation and updates.
- Session continuity across restarts.
- Transcript capture and trace correlation.
- Artifact indexing, local cache paths, and retrieval logs.
- Handoff summary generation and validation.
- Provider dispatch shim, including Gaia/MiaClaw as one provider lane.
- Normalized result states: `queued`, `running`, `needs-human`, `succeeded`,
  `failed`, `continued`.
- Runtime artifact layout under a stable run/session directory.

This aligns with the branch mission: keep `runtime/hermes-agent` as the isolated
technical boundary while `miadi-agent` emerges as the service identity.

### Miadi platform concerns

Miadi should own:

- User-facing routes and service integration.
- Launch policy and adapter selection.
- Issue/spec traceability, including `jgwill/Miadi#250` style anchors.
- Long-term persistence and product-visible status.
- A2A broker, routing, and platform-visible audit trail if A2A is used.

Miadi should not own remote provider quirks. It should call a runtime contract
and receive normalized session/result/artifact records.

### `miadi-orchestration-kit` concerns

The orchestration kit should own reusable recipes and provider parity:

- Channel vocabulary recommendations.
- Provider profiles for `claude-code`, `gemini`, `copilot`,
  `ava-pi-coding-agent`, Gaia/MiaClaw, and future agents.
- Cross-provider session templates.
- Contribution-quality flows and handoff pack templates.
- Compatibility tests that assert every provider can produce transcript,
  artifact index, handoff summary, and normalized result state.

The kit should not be the system of record for runtime state. It should provide
recipes that the runtime executes and the platform observes.

## Smallest next implementation moves

1. Add a written contract spec for `session-manifest.json`,
   `transcript.ndjson`, `artifacts/index.json`, `handoff-summary.md`, and
   `final-result.json`.
2. Wrap the Gaia adapter with a tiny runtime-side launcher that records the
   manifest before calling the CLI and appends a turn record after each result.
3. Standardize session keys as
   `<coordinator>-<remote-host>-<purpose>-<YYMMDDHHmm>`, keeping
   `kherix-gaia-pde-2604271319` as the concrete example.
4. Standardize initial channels: `brief`, `work`, `artifact`, `handoff`,
   `retrieval`, `review`.
5. Require every multi-turn remote session to produce or refresh
   `handoff-summary.md`; require PDE-style sessions to produce
   `carry-forward-pack.md`.
6. Implement retrieval fallback semantics: try direct/history retrieval when
   allowed; if forbidden, ask the live session to quote or rewrite the artifact
   into the current thread and mark the artifact `quoted`.
7. Add a minimal provider-normalization test: one Gaia/MiaClaw session must end
   with a manifest, transcript, artifact index, handoff summary, and
   `continued` or `succeeded` result.
8. Keep adapter changes out of scope unless a missing header or endpoint blocks
   the contract. The first durable work belongs in runtime session capture, not
   in adapter expansion.
