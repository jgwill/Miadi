# A2A Quick Start — Agent-to-Agent Communication

> Redis-based message passing between agents with structured trace logging.

**Version**: 0.2.0 (2026-03-03)
**Status**: Working — all API routes operational
**Issue**: [#186](https://github.com/jgwill/Miadi/issues/186)

---

## Architecture

\`\`\`
Agent A                     Redis (Upstash)          Agent B
  │                           │                        │
  ├─ POST /api/a2a/message ──→ agent:messages:B:queue  │
  │  (from, to, type, payload) │                       │
  │                            │  ← GET /api/a2a/messages?agentId=B
  │                            │                       ├─ Process message
  │                            │                       │
  │← Both log to shared trace via lib/a2a-tracer.ts ──│
\`\`\`

**Redis schema**:
- `agent:message:{messageId}` → full message object (24h TTL)
- `agent:messages:{agentId}:queue` → list of message IDs

---

## API Reference

### Send Message
\`\`\`bash
curl -X POST http://localhost:3335/api/a2a/message \
  -H 'Content-Type: application/json' \
  -d '{"from":"agent-a","to":"agent-b","type":"analysis_complete","payload":{"result":"..."}}'
\`\`\`

### Get Messages
\`\`\`bash
curl "http://localhost:3335/api/a2a/messages?agentId=agent-b"
\`\`\`

### Mark Message Read
\`\`\`bash
curl -X PATCH "http://localhost:3335/api/a2a/messages?messageId=msg-xxx"
\`\`\`

### Clear Messages
\`\`\`bash
curl -X DELETE "http://localhost:3335/api/a2a/messages?agentId=agent-b"
\`\`\`

### Health Check
\`\`\`bash
curl http://localhost:3335/api/a2a/health
\`\`\`

### Demo Flow (simulated agents)
\`\`\`bash
curl -X POST http://localhost:3335/api/a2a-test
\`\`\`

---

## TypeScript API

### Message Broker (`lib/a2a-message-broker.ts`)
\`\`\`typescript
import { sendMessage, getMessages, markMessageAsRead, clearMessages } from "@/lib/a2a-message-broker"

const msg = await sendMessage("agent-a", "agent-b", "analysis_complete", { result: "..." })
const messages = await getMessages("agent-b")  // unread only
await markMessageAsRead(msg.id)
await clearMessages("agent-b")
\`\`\`

### Tracer (`lib/a2a-tracer.ts`)
\`\`\`typescript
import { initializeTrace, logAgentStart, logAgentComplete,
         logMessageSend, logMessageReceive, logTraceComplete } from "@/lib/a2a-tracer"

initializeTrace(traceId, agentId)
logAgentStart(traceId, agentId, "analysis", "Analyze beat")
logAgentComplete(traceId, agentId, result)
logMessageSend(traceId, from, to, type, payload)
logMessageReceive(traceId, agentId, messageId, type)
logTraceComplete(traceId, "success", summary)
\`\`\`

Logs to: `TRACE_LOG_PATH` env var or `/src/logs.miadi.log`

---

## Files

| File | Purpose |
|------|---------|
| `lib/a2a-message-broker.ts` | Redis message queue (send/receive/read/clear) |
| `lib/a2a-tracer.ts` | Structured trace logging |
| `app/api/a2a/message/route.ts` | POST — send message |
| `app/api/a2a/messages/route.ts` | GET/PATCH/DELETE — receive/read/clear |
| `app/api/a2a/health/route.ts` | GET — system health |
| `app/api/a2a-test/route.ts` | GET/POST — demo flow |

---

## Guides

- **For LLMs**: `llms/llms-miadi-a2a-llm-guide.md`
- **For Developers**: `llms/llms-miadi-a2a-human-guide.md`
- **Architecture**: `ARCHITECTURE_A2A_UNIFIED_VISION.md`
