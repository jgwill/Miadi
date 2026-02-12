# A2A Quick Start

## Files Created

\`\`\`
lib/a2a-message-broker.ts      ← Redis message queue
lib/a2a-tracer.ts             ← Structured logging
app/api/a2a-test/route.ts     ← Test endpoint
A2A_TEST_GUIDE.md             ← Full reference
A2A_SETUP_SUMMARY.md          ← Architecture guide
\`\`\`

## 60-Second Test

\`\`\`bash
# Terminal 1: Start server
pnpm dev

# Terminal 2: Run test (wait for server to be ready)
curl -X POST http://localhost:3335/api/a2a-test | jq

# Terminal 3: Watch logs
tail -f /src/logs.miadi.log | grep "a2a\."
\`\`\`

## One-Minute Architecture

\`\`\`
Agent A                     Redis Queue              Agent B
  │                           │                        │
  ├─ Execute task             │                        │
  │  (simulated 300ms)         │                        │
  │                            │                        │
  ├─ Send message ────────────→ agent:messages:b:queue  │
  │  logMessageSend()          │                        │
  │                            │  ← Poll & retrieve     │
  │                            │    getMessages()       │
  │                            │    logMessageReceive() │
  │                            │                        ├─ Execute task
  │                            │                        │  (based on message)
  │                            │                        │  (simulated 300ms)
  │                            │                        │
  │← All logged to shared trace with same traceId ─────│
\`\`\`

## Core APIs

### Message Broker
\`\`\`typescript
// Send
await sendMessage("agent-alpha", "agent-beta", "analysis_complete", payload)

// Receive
const messages = await getMessages("agent-beta")

// Mark read
await markMessageAsRead(messageId)
\`\`\`

### Tracer
\`\`\`typescript
// Init
initializeTrace(traceId, agentId)

// Lifecycle
logAgentStart(traceId, agentId, type, task)
logAgentComplete(traceId, agentId, result)

// Handoff
logMessageSend(traceId, from, to, type, payload)
logMessageReceive(traceId, agentId, messageId, type)

// Complete
logTraceComplete(traceId, "success", summary)
\`\`\`

### Test Endpoint
\`\`\`bash
# Status
GET /api/a2a-test

# Full flow (A executes → sends → B receives → B executes)
POST /api/a2a-test

# Response includes traceId for log filtering
\`\`\`

## What You Learn

1. **Message Passing** — JSON payloads instead of shared files ✓
2. **Async Handoff** — No waiting, polling-based ✓
3. **Shared Trace** — Multiple agents in one narrative thread ✓
4. **State Portability** — Messages are self-contained ✓
5. **Audit Trail** — Every handoff logged & queryable ✓

## Next: Real Agents

Replace `simulateAgentExecution()` in `/app/api/a2a-test/route.ts` with:

\`\`\`typescript
import { claudeCodeExecutor } from "@/lib/claude-code-executor"

async function executeAgent(agentId: string, task: string) {
  return claudeCodeExecutor.execute({
    agentType: "analysis",
    task,
    streaming: false,
  })
}
\`\`\`

Then agents will actually think, not simulate.

## Files

- **Full Guide**: `A2A_TEST_GUIDE.md`
- **Architecture**: `A2A_SETUP_SUMMARY.md`
- **Endpoint**: `/app/api/a2a-test`
- **Broker**: `/lib/a2a-message-broker.ts`
- **Logging**: `/lib/a2a-tracer.ts`
