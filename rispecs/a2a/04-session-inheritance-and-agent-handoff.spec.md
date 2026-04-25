# A2A Session Inheritance and Agent Handoff Specification

**Document ID**: `a2a-session-inheritance-handoff-spec-v1.0`
**Implementation Grounding**: `ARCHITECTURE_A2A_UNIFIED_VISION.md`, `A2A_QUICK_START.md`, `llms/llms-miadi-a2a-llm-guide.md`, `llms/llms-miadi-a2a-human-guide.md`, `app/api/a2a-test/route.ts`

---

## Desired Outcome Definition

A spawned child session or external collaborator runtime creates continuation instead of reset. The next execution boundary receives enough structured context to keep the work alive.

---

## Current Reality

The repo already documents `session_inheritance` as a core A2A message type and ties it to the `newsessionuuid` pattern. The guides describe how parent context should be handed to the child and how the child should check its inbox before beginning work.

What exists today is the conceptual and documented pattern. What still needs hardening is the formalized contract and runtime adapter layer for broader cross-agent use.

---

## Inheritance Contract

A session inheritance message should be treated as a first-class handoff artifact.

### Required Meaning

It carries the minimum viable continuity package from a parent execution boundary to a child execution boundary.

### Documented Example Shape

```json
{
  "from": "parent-session-id",
  "to": "child-session-id",
  "type": "session_inheritance",
  "payload": {
    "parent_session_id": "parent-session-id",
    "narrative_context": {},
    "incomplete_work": {},
    "trace_id": "a2a-..."
  }
}
```

### Required Child Behavior

On startup, the child boundary should:

1. call `GET /api/a2a/messages?agentId={childId}`
2. locate `session_inheritance` messages
3. extract inherited context and trace lineage
4. continue work using the inherited narrative momentum
5. mark the inheritance message as read

---

## Handoff Kinds

A2A should support at least three handoff kinds conceptually:

### 1. In-process agent handoff

One Miadi runtime component passes work to another local component.

### 2. Child-session inheritance

A parent session gives context to a newly created session boundary.

### 3. External runtime collaboration

Miadi passes work to a runtime adapter representing an external agent system such as a Hermes-like runtime, and later receives a reply or follow-up artifact.

---

## Natural Progression Toward External Collaboration

To make A2A usable for future Miadi-agent ↔ Hermes collaboration, the contract should evolve in a way that preserves the simplicity of the current broker while adding a stable adapter surface.

### Adapter Expectations

An external runtime adapter should be able to:

- expose a stable agent ID or session ID
- poll or receive A2A messages
- map incoming message types onto runtime-native tasks
- package completion back into A2A-compatible replies
- preserve `traceId` or a compatible correlation field

### Suggested Reply Pattern

A collaborating external runtime should respond with message families such as:

- `analysis_complete`
- `reflection_complete`
- `task_result`
- `handoff_error`
- `session_inheritance_ack`

---

## Structural Tension

### Restart semantics vs narrative continuity

New sessions are easy to create, but continuity disappears without a structured inheritance artifact. A2A resolves that by making context transport explicit.

### Miadi autonomy vs inter-agent collaboration

Miadi must keep its own runtime identity while becoming permeable enough to collaborate with other agent systems. A2A is the narrow waist for that relationship.

---

## Acceptance Criteria

A mature implementation of this spec family should ensure:

- `session_inheritance` is documented as a canonical message type
- child boundaries know to check A2A before beginning independent work
- inherited context includes parent identity, narrative context, incomplete work, and trace lineage
- external runtime adapters can participate without requiring direct coupling to Miadi internals
- handoff and completion remain observable through the tracing layer
