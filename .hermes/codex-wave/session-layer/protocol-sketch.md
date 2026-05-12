# Protocol Sketch: Sessioned Remote Collaboration

## Scope

This sketch describes the concrete protocol shape for the current Kherix on `as`
to MiaClaw on `gaia` lane, and the runtime contract Miadi should grow from it.

Current adapter support is limited and useful:

- `POST /v1/responses`
- `POST /tools/invoke`
- `Authorization: Bearer <token>`
- `content-type: application/json`
- `x-openclaw-session-key: <session-key>`
- `x-openclaw-message-channel: <channel>`

Future runtime metadata should not be smuggled into adapter behavior. Until the
gateway accepts richer structured fields, runtime metadata is recorded locally in
session artifacts and summarized inside the `input` text when the remote agent
needs to see it.

## Session key

Format:

```text
<coordinator>-<remote-host>-<purpose>-<YYMMDDHHmm>
```

Example:

```text
kherix-gaia-pde-2604271319
```

Rules:

- The key is stable for the whole collaboration lane.
- Do not rotate the key for follow-up turns.
- Use a new key only when the work should fork into a distinct lane.
- Put the key in both the runtime manifest and the transport header.

Current invocation:

```bash
OPENCLAW_GATEWAY_TOKEN="$MIACLAW_TOKEN" \
node /home/mia/.hermes/pto/gaia-endpoint-pebble/gaia-endpoint.mjs \
  responses \
  --session kherix-gaia-pde-2604271319 \
  --channel work \
  --input "Continue this PDE thread and refresh handoff-summary.md."
```

Transport header:

```http
x-openclaw-session-key: kherix-gaia-pde-2604271319
```

## Channel

Initial channel vocabulary:

| Channel | Use |
|---|---|
| `brief` | Initial orientation, constraints, scope |
| `work` | Main remote execution turns |
| `artifact` | Ask for artifact creation or updates |
| `handoff` | Ask for summary, carry-forward pack, next steps |
| `retrieval` | Ask remote to quote, rewrite, or locate prior content |
| `review` | Ask remote to inspect or critique a draft/result |
| `control` | Lifecycle commands, pause/continue/cancel |

Transport header:

```http
x-openclaw-message-channel: handoff
```

Recommended prompt prefix when metadata matters:

```text
Session: kherix-gaia-pde-2604271319
Channel: handoff
Expected artifact: carry-forward-pack.md
State requested: handoff_ready

Task:
...
```

## Lifecycle states

Session states:

```text
planned -> opened -> active -> waiting_on_remote -> artifact_ready
artifact_ready -> handoff_ready -> continued -> succeeded -> archived
```

Exception states:

```text
needs_human
failed
inaccessible
```

Provider/task result states, aligned with the active Miadi runtime brief:

```text
queued
running
needs-human
succeeded
failed
continued
```

Mapping rule:

- Runtime sessions use the richer session states.
- Miadi platform and orchestration-kit parity checks use the shorter provider
  result states.
- A remote thread that produces artifacts but expects follow-up returns
  `continued`, not `succeeded`.

## Runtime storage layout

Proposed runtime-owned layout:

```text
<runtime-output-root>/sessions/<session_key>/
  session-manifest.json
  transcript.ndjson
  retrieval-log.ndjson
  handoff-summary.md
  final-result.json
  artifacts/
    index.json
    carry-forward-pack.md
```

For Miadi, `<runtime-output-root>` should be owned by `runtime/hermes-agent`
until the runtime contract stabilizes. The Miadi platform can persist or mirror
these records later, but the runtime should produce them first.

## Session manifest

Minimum manifest:

```json
{
  "version": "session-contract-v0",
  "session_key": "kherix-gaia-pde-2604271319",
  "state": "active",
  "created_at": "2026-04-27T13:19:00-04:00",
  "updated_at": "2026-04-28T09:00:00-04:00",
  "coordinator": {"agent": "Kherix", "host": "as"},
  "remote": {"agent": "MiaClaw", "host": "gaia"},
  "adapter": {
    "kind": "gaia-endpoint",
    "path": "/home/mia/.hermes/pto/gaia-endpoint-pebble/gaia-endpoint.mjs",
    "base_url": "https://gaia.tail3b11eb.ts.net"
  },
  "headers": {
    "session": "x-openclaw-session-key",
    "channel": "x-openclaw-message-channel"
  },
  "channels": ["brief", "work", "artifact", "handoff", "retrieval", "review"],
  "parent_session_key": null,
  "trace_id": "trace_kherix_gaia_pde_2604271319",
  "artifact_index_path": "artifacts/index.json",
  "handoff_path": "handoff-summary.md",
  "transcript_path": "transcript.ndjson",
  "retrieval_policy": "history_then_live_quote"
}
```

## Turn record

Append one NDJSON record per local outbound call and remote response:

```json
{
  "turn_id": "turn_0003",
  "timestamp": "2026-04-28T09:05:00-04:00",
  "direction": "outbound",
  "session_key": "kherix-gaia-pde-2604271319",
  "channel": "artifact",
  "transport": {
    "command": "responses",
    "route": "/v1/responses",
    "headers": {
      "x-openclaw-session-key": "kherix-gaia-pde-2604271319",
      "x-openclaw-message-channel": "artifact"
    },
    "body_shape": ["model", "input"]
  },
  "input_summary": "Ask MiaClaw to produce carry-forward-pack.md.",
  "expected_artifacts": ["carry-forward-pack.md"],
  "state_before": "active",
  "state_after": "waiting_on_remote"
}
```

Response record:

```json
{
  "turn_id": "turn_0003_response",
  "timestamp": "2026-04-28T09:07:00-04:00",
  "direction": "inbound",
  "session_key": "kherix-gaia-pde-2604271319",
  "channel": "artifact",
  "output_summary": "MiaClaw reports carry-forward-pack.md was created in the remote PDE.",
  "artifact_refs": ["artifact_carry_forward_pack"],
  "state_after": "artifact_ready"
}
```

## Artifact references

Minimum artifact reference:

```json
{
  "artifact_id": "artifact_carry_forward_pack",
  "name": "carry-forward-pack.md",
  "type": "handoff_pack",
  "producer_session_key": "kherix-gaia-pde-2604271319",
  "producer": {"agent": "MiaClaw", "host": "gaia"},
  "remote_ref": {
    "kind": "remote_workspace_path",
    "path": ".pde/<remote-pde-session>/carry-forward-pack.md",
    "known_from": "remote_response"
  },
  "local_ref": {
    "path": "artifacts/carry-forward-pack.md",
    "cache_state": "not_cached"
  },
  "state": "indexed",
  "retrieval_status": "requires_live_quote_or_export",
  "digest": null,
  "supersedes": [],
  "created_at": "2026-04-27T13:19:00-04:00"
}
```

Artifact types:

```text
handoff_pack
session_summary
pde_output
spec_draft
patch
log
trace
review
```

Artifact states:

```text
declared
indexed
quoted
fetched
cached
superseded
inaccessible
```

## Handoff summary

Required file name:

```text
handoff-summary.md
```

Required headings:

```markdown
# Handoff Summary

session_key:
channel:
producer:
last_confirmed_state:
what_changed:
decisions:
open_questions:
artifact_refs:
retrieval_status:
next_prompt:
constraints:
```

For longer PDE transfers, required companion artifact:

```text
carry-forward-pack.md
```

`carry-forward-pack.md` should include:

- Source session key
- PDE goal
- Inputs and constraints
- Key decisions
- Generated artifacts
- Open loops
- Suggested next prompts
- Retrieval notes

## Retrieval protocol

Retrieval should be explicit because history access can be restricted.

Attempt order:

1. Check local runtime cache: `artifacts/<name>`.
2. Check `artifacts/index.json` for `remote_ref` and `retrieval_status`.
3. Try a gateway tool call only if visibility is expected:

```bash
OPENCLAW_GATEWAY_TOKEN="$MIACLAW_TOKEN" \
node /home/mia/.hermes/pto/gaia-endpoint-pebble/gaia-endpoint.mjs \
  tool sessions_history \
  --session kherix-gaia-pde-2604271319 \
  --channel retrieval \
  --args '{"sessionKey":"kherix-gaia-pde-2604271319","limit":10}' \
  --json
```

4. If `sessions_history` returns forbidden or incomplete, ask the live remote
   session to quote or rewrite the artifact:

```bash
OPENCLAW_GATEWAY_TOKEN="$MIACLAW_TOKEN" \
node /home/mia/.hermes/pto/gaia-endpoint-pebble/gaia-endpoint.mjs \
  responses \
  --session kherix-gaia-pde-2604271319 \
  --channel retrieval \
  --input "Please quote the full current carry-forward-pack.md for this session, or rewrite it from your live context if direct file access is unavailable."
```

5. Cache the quoted content locally and mark the artifact:

```json
{
  "artifact_id": "artifact_carry_forward_pack",
  "state": "quoted",
  "retrieval_status": "history_forbidden_live_quote_succeeded",
  "local_ref": {
    "path": "artifacts/carry-forward-pack.md",
    "cache_state": "cached_from_live_quote"
  }
}
```

Retrieval statuses:

```text
unknown
local_cache_hit
history_available
history_forbidden
live_quote_requested
live_quote_succeeded
live_quote_failed
cached_from_live_quote
inaccessible
```

## Runtime invocation envelope

The runtime should expose a provider-neutral envelope even if the current Gaia
adapter only accepts `input` text:

```json
{
  "version": "miadi-runtime-task-v0",
  "provider": "gaia-miaclaw",
  "session": {
    "session_key": "kherix-gaia-pde-2604271319",
    "channel": "work",
    "parent_session_key": null,
    "trace_id": "trace_kherix_gaia_pde_2604271319"
  },
  "task": {
    "kind": "remote_pde_handoff",
    "prompt": "Continue the PDE thread and produce carry-forward-pack.md.",
    "workspace": "/usr/local/src/mightyeagle",
    "expected_artifacts": ["carry-forward-pack.md", "handoff-summary.md"]
  },
  "policy": {
    "history_access_required": false,
    "on_history_forbidden": "ask_live_session_to_quote",
    "human_review_required": true
  }
}
```

Runtime result:

```json
{
  "version": "miadi-runtime-result-v0",
  "status": "continued",
  "session_key": "kherix-gaia-pde-2604271319",
  "channel": "handoff",
  "trace_id": "trace_kherix_gaia_pde_2604271319",
  "summary": "Remote session produced carry-forward-pack.md; direct history retrieval remains restricted.",
  "artifact_refs": ["artifact_carry_forward_pack"],
  "state": "handoff_ready",
  "next_prompt": "Ask MiaClaw to quote carry-forward-pack.md if local cache is absent.",
  "logs": {
    "transcript": "transcript.ndjson",
    "retrieval": "retrieval-log.ndjson"
  }
}
```

## Boundary rules

Adapter:

- Sends headers and JSON bodies.
- Knows endpoint URL, token env, and CLI flags.
- Does not own lifecycle, trace, artifact, or handoff policy.

Runtime:

- Owns session manifest, transcript, retrieval log, artifact index, and result
  envelope.
- Chooses provider adapter.
- Maps provider-specific responses into normalized lifecycle states.

Miadi platform:

- Owns launch policy, product persistence, A2A routing, issue/spec lineage, and
  user-visible status.

`miadi-orchestration-kit`:

- Owns reusable provider recipes, channel profiles, parity checks, and handoff
  templates.
