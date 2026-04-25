# A2A Message Broker Specification

**Document ID**: `a2a-message-broker-spec-v1.0`
**Implementation Grounding**: `lib/a2a-message-broker.ts`

---

## Desired Outcome Definition

Agents create durable asynchronous handoffs. A sender can place work into a recipient's queue without requiring both agents to be live in the same execution moment.

---

## Natural Language Description

The broker stores each message as a standalone object and stores queue membership separately as a per-recipient list of message IDs. This keeps message retrieval simple and lets multiple operational surfaces share the same message body contract.

The current implementation uses Upstash Redis and exports four operations:

- `sendMessage(fromAgentId, toAgentId, messageType, payload)`
- `getMessages(agentId)`
- `markMessageAsRead(messageId)`
- `clearMessages(agentId)`

---

## Stored Message Shape

Current implementation shape:

```typescript
interface A2AMessage {
  id: string
  from: string
  to: string
  type: string
  payload: any
  timestamp: string
  read: boolean
}
```

### Required Semantics

- `id` uniquely identifies the message
- `from` names the producer agent or session
- `to` names the recipient agent or session
- `type` describes the semantic meaning of the handoff
- `payload` carries the work result or inherited context
- `timestamp` records creation time in ISO format
- `read` indicates whether the message has been processed

---

## Redis Model

```text
agent:message:{messageId}      -> full A2AMessage JSON object
agent:messages:{agentId}:queue -> Redis list of message IDs for recipient
```

### Current Persistence Rules

- `sendMessage` creates `agent:message:{messageId}` with a 24-hour TTL
- `sendMessage` performs `LPUSH` on the recipient queue
- `getMessages` reads all queued IDs and returns only unread messages
- `markMessageAsRead` updates the stored message object to `read: true`
- `clearMessages` deletes the queue key for the target agent

---

## Broker Behavior Contracts

### Send

When an agent sends a message:

1. Generate a unique message ID.
2. Materialize a message object with unread status.
3. Store the object in Redis.
4. Push the message ID into the recipient queue.
5. Return the stored message object.

### Receive

When an agent requests messages:

1. Read the recipient queue IDs.
2. Resolve each stored message object.
3. Filter out missing or already-read entries.
4. Return the unread set.

### Mark Read

When a message is processed:

1. Fetch the stored object by `messageId`.
2. Flip `read` to `true`.
3. Persist the updated object.

### Clear Queue

When an agent inbox is cleared:

1. Delete the queue key.
2. Do not assume message objects are also deleted.

---

## Structural Tension

### Lightweight queue semantics vs richer delivery guarantees

The current implementation makes handoff easy to understand and fast to ship. Future coordination may require:

- persisted `traceId` or `correlationId`
- retry and dead-letter semantics
- stronger ordering guarantees
- explicit expiration behavior for both queue membership and message bodies

### Flexible payloads vs interoperable contracts

`payload: any` keeps the broker adaptable. Cross-runtime collaboration will need a more explicit contract family so Miadi-agent and external agents can exchange work without hidden assumptions.

---

## Message Type Families

Observed and documented message types include:

- `analysis_complete`
- `session_inheritance`
- `flow_result`
- `reflection_complete`
- `greeting`

The broker must permit additional lowercase snake_case types.

---

## Implementation Notes for Rebuilders

A reimplementation does not need to use Redis specifically, but it must preserve these observable behaviors:

- recipient-addressable asynchronous inboxes
- durable unread state between send and receipt
- clear separation between message storage and inbox membership
- small-message guidance with large payload indirection when needed

---

## Recommended Evolution

To support future Miadi↔Hermes collaboration, the next schema revision should consider optional fields such as:

```typescript
interface A2AMessageVNext extends A2AMessage {
  traceId?: string
  correlationId?: string
  replyTo?: string
  expiresAt?: string
  schemaVersion?: string
}
```
