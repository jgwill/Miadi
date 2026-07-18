# Miadi-Agent A2A Runtime Specification

**Version**: 1.0  
**Document ID**: `miadi-agent-a2a-runtime-spec-v1.0`  
**Status**: Sketch — **v1-historical** (ep141: A2A v2 = `@miadi/a2a-contracts`; deployed coordination = conductor receipts, see `../herd-runtime/06-package-substrate-map.spec.md`)  
**Spec Family**: `/src/Miadi/rispecs/miadi-code/miadi-agent/a2a/`

---

## Desired Outcome

Miadi-Agent uses A2A as a real runtime coordination surface so work can move between Miadi platform code, a Hermes-like runtime boundary, and future delegated agent sessions without collapsing into one in-process simulation.

The desired outcome is not just message passing. The desired outcome is a durable runtime contract where Miadi can:

- hand work into `runtime/hermes-agent`
- receive structured completion or continuation messages back
- preserve trace continuity across delegation and subprocess boundaries
- keep broker and route semantics stable while runtime adapters evolve

---

## Current Reality

Miadi already has a working A2A foundation:

- Redis-backed message storage in `lib/a2a-message-broker.ts`
- trace events in `lib/a2a-tracer.ts`
- send/receive/read/clear/health HTTP routes
- a demo orchestration flow in `app/api/a2a-test/route.ts`
- companion human and LLM guidance

At the same time, the current shape still explains why the older A2A idea never fully worked as a runtime pattern:

- the demo route uses simulated agent execution rather than a real runtime adapter
- messages do not persist `traceId` directly on the stored message object
- the broker is a queue foundation, not yet a delegation contract
- session inheritance is documented but not normalized as the main startup handshake for spawned runtimes
- there is no explicit runtime boundary document tying A2A to `runtime/hermes-agent`

This means A2A exists, but its architectural meaning for Miadi-Agent has remained incomplete.

---

## Structural Tension

### Tension 1: working queue vs missing runtime contract

Miadi can already send and retrieve messages, but the platform still lacks a clear statement of how those messages govern real work between platform code and an externalized Hermes-like runtime.

### Tension 2: in-process demo vs delegated execution

The current test flow proves handoff semantics, yet Miadi-Agent needs subprocess, delegation, or runtime-hosted execution rather than only `simulateAgentExecution()`.

### Tension 3: flexibility vs observability

Delegation should stay flexible enough to support subprocess, tmux-style interactive sessions, MCP-facing execution, or Hermes-native delegation patterns, while still preserving trace continuity and inspectable lifecycle events.

### Tension 4: Miadi responsibility vs runtime responsibility

Miadi should own orchestration intent, routing, and contract definition. The Hermes-like runtime should own execution lifecycle, tool use, and response generation. Without this boundary, A2A becomes vague glue instead of a durable extension surface.

---

## Proposed Runtime Boundary

### Miadi platform owns

- HTTP entrypoints and A2A contract publication
- broker addressability and queue semantics
- trace correlation expectations
- runtime launch policy and adapter selection
- session inheritance payload shape
- safety, auditing, and platform-visible status

### `runtime/hermes-agent` owns

- agent bootstrap and session lifecycle
- actual execution of delegated work
- subagent spawning, subprocess orchestration, or tool-mediated task completion
- transformation of runtime result into A2A reply or follow-up handoff
- runtime-local memory, skills, and conversation continuity

### Shared contract surface

- message envelope
- agent identity and recipient addressing
- trace lineage
- handoff type vocabulary
- read/processed semantics

---

## Why the Prior A2A Pattern Never Fully Worked

The earlier A2A implementation solved transport before runtime meaning.

It created:
- a broker
- routes
- traces
- docs
- a demo flow

But it did not yet create:
- a real receiving runtime boundary
- a first-class startup handshake for inherited work
- a stable mapping between Miadi intent and Hermes-like execution
- a documented answer to “when should work stay in Miadi vs move into the runtime?”

Because of that, A2A could be demonstrated, but not trusted as the everyday substrate for agent collaboration.

---

## Creative Advancement Scenarios

### Scenario 1: Miadi delegates analysis to runtime/hermes-agent

**Desired Outcome**: Miadi hands a bounded task to Miadi-Agent without implementing the full agent loop inside the Next.js app.  
**Current Reality**: A2A can carry a message, but the current demo still simulates execution.  
**Natural Progression**:
1. Miadi publishes a typed A2A message for the runtime agent ID.
2. The runtime adapter polls or receives the handoff.
3. `runtime/hermes-agent` performs the delegated work in its own execution envelope.
4. The runtime emits a completion or continuation message back into A2A.
5. Trace labels preserve the full path.  
**Resolution**: Miadi gets real delegated execution without collapsing runtime logic into app routes.

### Scenario 2: Spawned child runtime continues parent work

**Desired Outcome**: a subprocess or delegated session continues prior work with inherited context.  
**Current Reality**: inheritance is documented, but not yet the default runtime handshake.  
**Natural Progression**:
1. Parent flow sends `session_inheritance` with narrative context, incomplete work, and trace lineage.
2. Child runtime checks its inbox at startup.
3. Child runtime resumes from inherited state instead of beginning empty.
4. Child runtime reports progress or result through A2A.  
**Resolution**: spawning creates continuity rather than reset.

### Scenario 3: Miadi chooses between in-process action and runtime handoff

**Desired Outcome**: Miadi uses A2A only when structural separation creates value.  
**Current Reality**: the queue exists, but the dispatch decision is still implicit.  
**Natural Progression**:
1. Miadi classifies a task as local orchestration or runtime execution.
2. Local platform work stays in-process.
3. Agentic, long-running, or tool-heavy work is handed to the runtime through A2A.
4. Results return as structured messages or artifacts.  
**Resolution**: A2A becomes a boundary decision, not a reflex.

---

## Runtime Patterns Supported by This Spec

### 1. Subprocess execution
Miadi launches a one-shot Hermes-like process for bounded work, with A2A carrying the task request and completion surface.

### 2. Persistent runtime worker
A long-lived runtime agent polls A2A queues and processes messages continuously.

### 3. Delegation-backed execution
The runtime receives one A2A task and internally uses Hermes delegation/subagents to complete it while reporting back through the parent runtime identity.

### 4. Interactive tmux or operator-attached session
Miadi or an operator starts an attached runtime session while still using A2A for handoff and continuation records.

These patterns share the same contract family even when their execution envelopes differ.

---

## Initial Acceptance Criteria

- A Miadi-Agent A2A spec family exists under `/src/Miadi/rispecs/miadi-code/miadi-agent/a2a/`.
- The spec explicitly separates Miadi platform responsibilities from `runtime/hermes-agent` responsibilities.
- The spec records why prior A2A work remained incomplete despite having a broker and routes.
- Root `rispecs/a2a/` documents where this Miadi-Agent runtime interpretation lives.
- A future implementation team can choose subprocess, persistent worker, or delegation-backed execution without redefining the core A2A contract.

---

## Related Specifications

- `/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md`
- `/src/Miadi/rispecs/a2a/00-a2a-master.spec.md`
- `/src/Miadi/rispecs/a2a/04-session-inheritance-and-agent-handoff.spec.md`
