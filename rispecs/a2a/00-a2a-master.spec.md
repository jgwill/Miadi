# A2A Master Specification

**Document ID**: `a2a-master-spec-v1.0`
**Status**: Foundation Implemented, Integration In Progress
**Issue Anchor**: `jgwill/Miadi#186`
**Spec Family**: `rispecs/a2a/`

---

## Desired Outcome Definition

Miadi operators and agent runtimes create coherent multi-agent work instead of isolated single-session responses.

A2A provides the collaboration surface that lets one agent, workflow step, or spawned session hand meaningful work to another through:

- durable message handoff
- shared trace correlation
- session continuation
- future cross-runtime collaboration between Miadi-agent and external agent runtimes such as Hermes-like agents

The desired outcome is not merely "a queue." The desired outcome is a collaboration substrate that preserves momentum when work moves from one agent boundary to another.

---

## Current Reality

Miadi already contains a working A2A foundation:

- messages are stored in Upstash Redis
- recipient queues are maintained as Redis lists of message IDs
- unread messages are retrievable through a dedicated HTTP route
- read state is tracked on each message object
- a trace log captures message send, receive, start, completion, and overall flow completion
- a demo route proves a simulated analysis→handoff→reflection pattern

At the same time, the current implementation is still a foundation rather than the full collaboration engine:

- real agent execution is not yet connected to the A2A demo flow
- session inheritance is described but not yet standardized as a full contract family
- the message object does not currently persist `traceId` as part of the stored schema
- collaboration with external runtimes remains a desired next boundary, not a completed integration

---

## Structural Tension

### Tension 1: Local execution vs distributed continuity

Miadi can execute meaningful work in-process, but long-running and cross-session narratives need a handoff surface that survives beyond one active execution context.

### Tension 2: Lightweight implementation vs durable coordination

The current Redis list + JSON object design is intentionally small and easy to reason about, yet future collaboration demands stronger conventions for correlation, replay, inheritance, and runtime interoperability.

### Tension 3: Miadi-native agents vs external collaborator runtimes

Miadi needs to preserve its own narrative and workflow identity while opening a path for future collaboration with agent runtimes outside the current process boundary.

---

## Natural Language System Description

A2A lets one agent produce a result, hand that result to another agent as a structured message, and keep the whole sequence visible through a shared trace. The recipient agent does not need to be active at the exact same moment. It can poll its inbox later, process the unread messages, mark them as read, and continue the broader narrative or operational flow.

In the current shape, A2A works through four layers:

1. A message broker stores message bodies and recipient queues in Redis.
2. A tracing layer records lifecycle events to the Miadi trace log.
3. HTTP routes expose send, receive, mark-read, clear, and health surfaces.
4. A demo flow simulates how analysis output becomes downstream reflection work.

As this system evolves, A2A becomes the contract surface for real agent collaboration rather than only simulated handoff.

---

## System Architecture

```text
Producer Agent / Session / Webhook Handler
        │
        │ POST /api/a2a/message
        ▼
A2A HTTP Surface
        │
        ▼
Message Broker
  - agent:message:{messageId}
  - agent:messages:{agentId}:queue
        │
        ├── writes trace events via A2A tracer
        │
        ▼
Recipient Agent / Session / External Runtime Adapter
        │
        │ GET /api/a2a/messages?agentId=...
        ▼
Unread message processing
        │
        │ PATCH /api/a2a/messages?messageId=...
        ▼
Narrative continuation / delegated work / further handoff
```

---

## Core Components

### 1. Message Broker

Primary responsibility: persist message bodies and recipient queue ordering.

See: `01-message-broker.spec.md`

### 2. Tracing and Observability

Primary responsibility: preserve cross-step visibility and correlation.

See: `02-tracing-observability.spec.md`

### 3. HTTP API Surface

Primary responsibility: expose implementation-neutral contracts for sending and retrieving messages.

See: `03-http-api.spec.md`

### 4. Session Inheritance and Agent Handoff

Primary responsibility: turn technical restarts and spawned sessions into narrative continuation.

See: `04-session-inheritance-and-agent-handoff.spec.md`

---

## Creative Advancement Scenarios

### Scenario 1: Analysis hands off to reflection

**Desired Outcome**: one agent creates analysis and another agent deepens or validates it.

**Current Reality**: the result exists in one execution context.

**Natural Progression**:
1. Agent A completes analysis work.
2. Agent A sends an `analysis_complete` message to Agent B.
3. The trace records the handoff.
4. Agent B polls unread messages, receives the payload, and continues the work.
5. Agent B marks the message as read and may hand forward a reflection or decision.

**Resolution**: multi-step reasoning becomes visible, asynchronous, and resumable.

### Scenario 2: Parent session creates child continuity

**Desired Outcome**: a spawned session inherits the parent's narrative momentum rather than starting empty.

**Current Reality**: new sessions tend to begin without structured inherited context.

**Natural Progression**:
1. Parent sends `session_inheritance` to the child session ID.
2. Child checks A2A inbox at startup.
3. Child loads inherited narrative context and incomplete work.
4. Child continues the parent's trace lineage.

**Resolution**: session creation becomes continuation rather than interruption.

### Scenario 3: Miadi collaborates with an external agent runtime

**Desired Outcome**: Miadi-agent and a Hermes-like agent exchange delegated work through a shared contract.

**Current Reality**: the foundation exists, but external runtime interoperability is not yet formalized.

**Natural Progression**:
1. Miadi packages work into a typed A2A message.
2. A runtime adapter exposes A2A semantics to the external agent.
3. The external agent retrieves, performs, and responds through the same message family.
4. Trace labels preserve the full multi-runtime path.

**Resolution**: collaboration expands without collapsing boundaries between runtimes.

---

## Acceptance Criteria

A compliant A2A implementation must provide:

- a durable message schema with sender, recipient, type, payload, timestamp, and read state
- a recipient-addressable unread retrieval surface
- a way to mark messages as processed
- trace events for agent start/complete and message send/receive
- an implementation-neutral path for session inheritance
- a documented upgrade path for external runtime adapters

---

## Related Artifacts

- `A2A_QUICK_START.md`
- `ARCHITECTURE_A2A_UNIFIED_VISION.md`
- `llms/llms-miadi-a2a-llm-guide.md`
- `llms/llms-miadi-a2a-human-guide.md`
- `app/api/a2a-test/route.ts`
