# A2A Tracing and Observability Specification

**Document ID**: `a2a-tracing-observability-spec-v1.0`
**Implementation Grounding**: `lib/a2a-tracer.ts`, `lib/tracer.ts`

---

## Desired Outcome Definition

Operators and downstream agents create observable collaboration flows. They can reconstruct who started work, who sent what to whom, and whether a cross-agent sequence completed successfully.

---

## Natural Language Description

A2A tracing builds on Miadi's base trace writer. The A2A-specific tracer emits structured labels into the shared trace log, defaulting to `/src/logs.miadi.log` unless `TRACE_LOG_PATH` overrides it.

Tracing is enabled by default and can be disabled with `TRACE_MODE=0`, `false`, or `no`.

The trace writer appends one JSON line per event with:

```typescript
{
  ts: string,
  label: string,
  data: any
}
```

---

## A2A Trace Functions

Current implementation exposes:

- `initializeTrace(traceId, agentId)`
- `logAgentStart(traceId, agentId, agentType, task)`
- `logAgentComplete(traceId, agentId, result)`
- `logMessageSend(traceId, fromAgent, toAgent, messageType, payload)`
- `logMessageReceive(traceId, agentId, messageId, messageType)`
- `logTraceComplete(traceId, status, summary)`

---

## Label Family

The implementation writes labels of this form:

```text
a2a.{traceId}.init
a2a.{traceId}.agent.start
a2a.{traceId}.agent.complete
a2a.{traceId}.message.send
a2a.{traceId}.message.receive
a2a.{traceId}.complete
```

These labels create a grep-friendly lineage for each collaboration run.

---

## Behavioral Contract

### Trace Initialization

A new collaboration flow may initialize a trace before any agent begins work.

### Agent Lifecycle

When an agent starts work, the trace must record:

- agent identity
- agent type or role
- task summary
- timestamp

When an agent completes work, the trace must record:

- agent identity
- output summary or truncated result
- timestamp

### Message Handoff

When a message is sent, the trace must record:

- sender
- recipient
- semantic message type
- payload size, not necessarily the full payload
- timestamp

When a message is received, the trace must record:

- recipient agent
- message ID
- message type
- timestamp

### Flow Completion

At the end of the flow, the trace must record success or error plus a compact summary.

---

## Structural Tension

### Trace visibility vs payload safety

Observability wants rich detail, but trace logs should avoid becoming a second uncontrolled payload store. The current implementation resolves this partially by logging payload size on send and truncating long string results on completion.

### Shared log simplicity vs cross-runtime analytics

A single JSONL trace file is easy to inspect locally. Future multi-runtime collaboration may need:

- shared trace schema versions
- external log sinks
- cross-host correlation fields
- replay-friendly event envelopes

---

## Reimplementation Requirements

A compatible rebuild must preserve:

- per-flow trace grouping
- machine-readable line-oriented logging
- human-inspectable labels
- enough event coverage to reconstruct the collaboration path

---

## Recommended Evolution

For future Miadi-agent and Hermes-like collaboration, extend trace data with:

- `runtimeId`
- `hostId`
- `parentTraceId`
- `messageSchemaVersion`
- `handoffKind` such as `local`, `child_session`, or `external_runtime`
