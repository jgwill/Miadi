# A2A HTTP API Specification

**Document ID**: `a2a-http-api-spec-v1.0`
**Implementation Grounding**: `app/api/a2a/message/route.ts`, `app/api/a2a/messages/route.ts`, `app/api/a2a/health/route.ts`, `app/api/a2a-test/route.ts`

---

## Desired Outcome Definition

Agents, sessions, and future runtime adapters create interoperable collaboration through a small HTTP contract rather than direct process coupling.

---

## API Surface

### 1. Send Message

**Route**: `POST /api/a2a/message`

**Request Body**:

```json
{
  "from": "agent-a",
  "to": "agent-b",
  "type": "analysis_complete",
  "payload": { "result": "..." },
  "traceId": "optional-trace-id"
}
```

**Current Behavior**:

- validates `from`, `to`, and `type`
- sends through the message broker
- if `traceId` is present, emits a send trace event
- returns `{ success: true, message }`

**Error Behavior**:

- `400` when required fields are missing
- `500` on broker or server failure

---

### 2. Get Unread Messages

**Route**: `GET /api/a2a/messages?agentId={agentId}`

**Current Behavior**:

- validates `agentId`
- returns only unread messages from the recipient queue

**Response Shape**:

```json
{
  "agentId": "agent-b",
  "count": 1,
  "messages": [/* unread A2AMessage objects */]
}
```

---

### 3. Mark Message as Read

**Route**: `PATCH /api/a2a/messages?messageId={messageId}`

**Current Behavior**:

- validates `messageId`
- updates the stored message to `read: true`
- returns `{ success: true, messageId, read: true }`

---

### 4. Clear Agent Queue

**Route**: `DELETE /api/a2a/messages?agentId={agentId}`

**Current Behavior**:

- validates `agentId`
- deletes the queue key for that agent
- returns `{ success: true, agentId, cleared: true }`

---

### 5. Health Check

**Route**: `GET /api/a2a/health`

**Current Behavior**:

- creates a Redis client
- performs `PING`
- returns operational status, endpoint inventory, and timestamp
- returns `503` when Redis connectivity fails

---

### 6. Demo Flow

**Route**: `POST /api/a2a-test`

**Current Behavior**:

- generates a trace ID
- simulates Agent Alpha analysis work
- sends `analysis_complete` to Agent Beta
- retrieves Beta's unread messages
- simulates Beta reflection work
- marks the message as read
- records trace completion
- returns a flow summary

This route is both documentation and executable proof of the intended collaboration pattern.

---

## Structural Tension

### Minimal API surface vs long-term orchestration needs

The current routes are small and good for first integration. Future runtime collaboration may need:

- acknowledgment and retry semantics
- long polling or subscriptions
- authentication and authorization boundaries between runtimes
- explicit schema version negotiation

### Human-debuggable JSON vs strongly typed contracts

The API is easy to test with `curl`. Future external-agent collaboration will benefit from publishing canonical JSON schemas and versioned message families.

---

## Reimplementation Requirements

Any reimplementation must preserve these externally visible capabilities:

- send a message to a named recipient
- fetch unread messages for a named recipient
- mark a specific message as processed
- clear an inbox surface when needed
- expose health diagnostics for the broker dependency
- provide at least one reference flow proving end-to-end behavior
