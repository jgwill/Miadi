# The Multiverse Coherence Engine — A2A Architecture

> Agent-to-Agent (A2A) communication layer connecting Miadi's distributed narrative system.

**Version**: 0.2.0 (2026-03-03)
**Status**: Phase 1 Complete, Phase 2 In Progress
**Issue**: [#186](https://github.com/jgwill/Miadi/issues/186)

---

## Part 1: What A2A Does

A2A is the connective tissue between agents in the Miadi platform. It enables:

1. **Message passing** — Agents send structured JSON messages via Redis queues
2. **Trace correlation** — All interactions share a traceId for observability
3. **Session inheritance** — Child sessions receive parent context via A2A handoff
4. **Async coordination** — Agents work independently, communicate when ready

\`\`\`
GitHub Event → Miadi Webhook → Agent A (analysis) → A2A Message → Agent B (reflection) → Story Beat
\`\`\`

---

## Part 2: Three-Universe Processing

Every event is processed through three simultaneous lenses:

| Universe | Persona | Perspective |
|----------|---------|-------------|
| **Engineer** | Mia | Technical precision, structural integrity |
| **Ceremony** | Ava8 | Relational accountability, K'é protocol |
| **Story Engine** | Miette | Narrative structure, character arcs |

A2A enables these perspectives to communicate their analyses and build coherent story beats.

---

## Part 3: A2A System Components

### Message Broker (`lib/a2a-message-broker.ts`)

Redis-backed message queue with 24h TTL:

| Function | Purpose |
|----------|---------|
| `sendMessage(from, to, type, payload)` | Queue message for recipient |
| `getMessages(agentId)` | Get unread messages |
| `markMessageAsRead(messageId)` | Mark as processed |
| `clearMessages(agentId)` | Clear agent's queue |

### Tracer (`lib/a2a-tracer.ts`)

Structured logging with shared traceId:

| Function | Purpose |
|----------|---------|
| `initializeTrace(traceId, agentId)` | Start trace |
| `logAgentStart/Complete(traceId, ...)` | Agent lifecycle |
| `logMessageSend/Receive(traceId, ...)` | Message handoff |
| `logTraceComplete(traceId, status)` | End trace |

### API Routes

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/a2a/message` | POST | Send message |
| `/api/a2a/messages` | GET | Receive messages |
| `/api/a2a/messages` | PATCH | Mark message read |
| `/api/a2a/messages` | DELETE | Clear messages |
| `/api/a2a/health` | GET | System health |
| `/api/a2a-test` | POST | Demo flow |

---

## Part 4: Session Handoff Pattern (newsessionuuid)

When a child session is spawned:

\`\`\`
Parent Session → sendMessage("parent", "child", "session_inheritance", {
  parent_session_id, narrative_context, incomplete_work, trace_id
})
Child Session → getMessages("child") → inherits parent's narrative momentum
\`\`\`

This transforms session creation from a technical restart into narrative continuation.

---

## Part 5: Phase Progression

| Phase | Status | Description |
|-------|--------|-------------|
| **1: Foundation** | ✅ Done | Message broker, tracer, API routes, test endpoint |
| **2: Integration** | 🔄 Active | newsessionuuid handoff, webhook→A2A pipeline |
| **3: Full Stack** | ⏳ Planned | Flowise flow results via A2A, Live Monitor display |
| **4: Scale** | 📅 Future | Multi-session narratives, cross-repo stitching |

---

## Part 6: Related Resources

- **Quick Start**: `A2A_QUICK_START.md`
- **LLM Guide**: `llms/llms-miadi-a2a-llm-guide.md`
- **Developer Guide**: `llms/llms-miadi-a2a-human-guide.md`
- **RISE Specs**: `rispecs/edgehub-ava/agent-system/STATUS.md`
- **Issues**: #20, #115, #148, #186
