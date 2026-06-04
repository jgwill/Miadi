# A2A Runtime Contract Recommendations

## Core Decision

Promote a versioned A2A envelope while acknowledging the existing IA2A alpha proof.

The current TypeScript A2A route family is a simple Redis broker with `payload: any` and simulated execution. The Python IA2A path already proves a real adapter-shaped flow:

```text
HermesIA2AAdapter -> /api/ia2a/message -> IA2AInboxStore -> /api/ia2a/process -> ack + task_result -> adapter poll
```

The specs should not erase either path. They should define the canonical envelope and then document the mapping to IA2A alpha.

## Canonical Envelope

Use `schemas/a2a-envelope.v1.schema.json` as the proposed canonical envelope.

Required fields:

- `schemaVersion`
- `id`
- `type`
- `from`
- `to`
- `traceId`
- `createdAt`
- either `payload` or `payloadRef`

Recommended fields:

- `replyTo`
- `expiresAt`
- `idempotencyKey`
- `requiresAck`
- `delivery`

Large payloads should move through `payloadRef`, not inline JSON. The reference should include `kind`, `uri`, `sha256`, `contentType`, and `sizeBytes`.

## IA2A Compatibility Map

| Canonical A2A v1 | IA2A alpha |
| --- | --- |
| `schemaVersion: "a2a-envelope.v1"` | `protocol: "ia2a/0.1-alpha"` |
| `id` | `message_id` |
| `traceId` | `trace_id` |
| `replyTo` | `reply_to` |
| `from.agentId` | `from.agent_id` |
| `from.armyId` | `from.army_id` |
| `to.agentId` | `to.agent_id` |
| `to.armyId` | `to.army_id` |
| `delivery.requiresAck` | `expects_ack` |
| `expiresAt` | derived from `timestamp + ttl_seconds` |

## Concrete Task Request Schema

Use `schemas/a2a-task-request.v1.schema.json`.

Task requests should include:

- `taskId`
- `intent`
- `instructions`
- `workdir`
- `universeId`
- `continuity`
- `constraints`
- `expectedResult`
- `artifacts`

The request should be explicit about whether the runtime may write files, run commands, spawn subagents, or ask for approval. Those permissions belong in `constraints.allowedActions`, not in prose.

## Concrete Task Result Schema

Use `schemas/a2a-task-result.v1.schema.json`.

Task results should include:

- `taskId`
- `status`
- `summary`
- `artifacts`
- `continuation`
- `errors`
- `metrics`

For long-running work, `status: "continuation_required"` should be preferred over pretending a partial result is complete.

## Startup Inbox Handshake

Runtime startup should follow this sequence:

1. Runtime starts with `agentId`, optional `sessionId`, and `inbox`.
2. Runtime calls inbox long-poll/read endpoint.
3. Runtime processes highest-priority startup messages first:
   - `session_inheritance`
   - `task_request`
   - `capability_declaration`
4. Runtime validates inherited continuity payloads.
5. Runtime emits `session_inheritance_ack` before starting independent work.
6. Runtime claims a task with `ack` or `task_claimed`.
7. Runtime emits `task_result`, `task_progress`, `task_continuation`, or `handoff_error`.

## External HTTP Semantics

Update `rispecs/a2a/03-http-api.spec.md` with:

| Concern | Recommendation |
| --- | --- |
| Auth | Support bearer token and shared-secret headers for external runtimes. Python IA2A already has this pattern. |
| Ack | Add explicit claim/ack endpoint or message type. Mark-read is not enough for runtime execution. |
| Retry | Use `idempotencyKey`, `attempt`, `maxAttempts`, `retryAfter`, and `handoff_error.retryable`. |
| Long polling | `GET /api/a2a/messages?agentId=...&waitMs=25000&limit=10`, returning immediately when messages exist. |
| Expiry | Store `expiresAt` in the message and enforce it at receive/claim time. |
| Large payloads | Use `payloadRef` and do not inline large logs or artifacts. |
| Schemas | Publish JSON schemas and OpenAPI. Keep schema version in every envelope. |

## Real Adapter Flow for `rispecs/a2a/00-a2a-master.spec.md`

Replace simulated collaboration as the proof flow with:

```text
1. Miadi creates `task_request` for `miadi-agent`.
2. Runtime adapter polls inbox and claims the message.
3. Miadi records `ack` / `task_claimed`.
4. Runtime performs bounded work in its own execution envelope.
5. Runtime returns `task_result` or `task_continuation`.
6. Miadi stores the reply with the same traceId and replyTo.
7. Miadi marks the original request handled only after the result/continuation is accepted.
```

Use the existing Python IA2A tests as the first proof reference:

- `tests/test_ia2a_receiver.py`
- `tests/test_hermes_ia2a_adapter.py`

## Required Spec Edits by File

| File | Required upgrade |
| --- | --- |
| `rispecs/a2a/00-a2a-master.spec.md` | Add the real IA2A adapter proof flow and stop making the simulated `/api/a2a-test` route the main proof. |
| `rispecs/a2a/01-message-broker.spec.md` | Replace `payload: any` as the future contract with `A2AEnvelopeV1`, `payload`, and `payloadRef`. |
| `rispecs/a2a/03-http-api.spec.md` | Add OpenAPI/schema publication, auth, claim/ack, retry, expiry, and long-poll semantics. |
| `rispecs/a2a/04-session-inheritance-and-agent-handoff.spec.md` | Add `SessionContinuityPayloadV1` and mandatory child ack before independent work. |
| `rispecs/miadi-code/miadi-agent/a2a/SPEC.md` | Add task request/result schemas and startup inbox handshake. |
