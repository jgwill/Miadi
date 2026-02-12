# A2A Handoff Learning Setup - Complete

## What We Built

Three files to learn A2A (Agent-to-Agent) communication:

### 1. **Message Broker** (`lib/a2a-message-broker.ts`)
Redis-backed message queue for agents to communicate.

\`\`\`typescript
// Send message: Agent A → Agent B
await sendMessage("agent-alpha", "agent-beta", "analysis_complete", {
  result: "...",
  recommendations: [...]
})

// Receive messages: Agent B queries
const messages = await getMessages("agent-beta")

// Mark as read when processed
await markMessageAsRead(messageId)
\`\`\`

**Redis Schema**:
\`\`\`
agent:message:{messageId}            → Full message object
agent:messages:{agentId}:queue       → List of message IDs for agent
\`\`\`

---

### 2. **Tracer** (`lib/a2a-tracer.ts`)
Structured logging for observability.

\`\`\`typescript
// Initialize: creates trace context
initializeTrace("a2a-xyz-123", "system")

// Log agent lifecycle
logAgentStart(traceId, agentId, "analysis", taskDescription)
logAgentComplete(traceId, agentId, result)

// Log handoff events
logMessageSend(traceId, fromAgent, toAgent, type, payload)
logMessageReceive(traceId, agentId, messageId, type)

// Complete trace
logTraceComplete(traceId, "success", summary)
\`\`\`

**Log Format**:
\`\`\`
{"ts":"2026-01-15T10:30:45Z","label":"a2a.{traceId}.agent.start","data":{...}}
{"ts":"2026-01-15T10:30:46Z","label":"a2a.{traceId}.message.send","data":{...}}
\`\`\`

Logs to: `/src/logs.miadi.log` (configurable via `TRACE_LOG_PATH`)

---

### 3. **Test Endpoint** (`app/api/a2a-test/route.ts`)
Learning endpoint that demonstrates the flow.

\`\`\`bash
# Check status
GET http://localhost:3335/api/a2a-test

# Run full A2A flow
POST http://localhost:3335/api/a2a-test
\`\`\`

**Current Flow** (with simulated agents):
\`\`\`
1. Initialize trace (a2a-{uuid})
2. Agent A executes task → simulateAgentExecution() (mocks real execution)
3. Agent A sends message to Agent B → sendMessage() + logMessageSend()
4. Agent B retrieves messages → getMessages() + logMessageReceive()
5. Agent B executes based on message → simulateAgentExecution()
6. Log completion → logTraceComplete()
\`\`\`

**Response**:
\`\`\`json
{
  "success": true,
  "traceId": "a2a-abc-123",
  "flow": [
    { "step": 1, "actor": "agent-alpha", "action": "execute", ... },
    { "step": 2, "actor": "agent-alpha", "action": "send_message", ... },
    { "step": 3, "actor": "agent-beta", "action": "receive_message", ... },
    { "step": 4, "actor": "agent-beta", "action": "execute", ... }
  ],
  "traceLocation": "/src/logs.miadi.log",
  "tracePrefix": "a2a.abc-123.*"
}
\`\`\`

---

## How to Test Locally

### Prerequisites
\`\`\`bash
cd /a/src/Miadi-18

# Ensure .env.local has:
# KV_REST_API_URL=... (Upstash Redis)
# KV_REST_API_TOKEN=...
# TRACE_LOG_PATH=/src/logs.miadi.log (or wherever you want logs)
\`\`\`

### Step 1: Start Dev Server
\`\`\`bash
pnpm dev
# Waits for: ✓ Compiled successfully
# Server runs on http://localhost:3335
\`\`\`

### Step 2: Test Endpoint
\`\`\`bash
# Option A: Check endpoint status
curl http://localhost:3335/api/a2a-test | jq

# Option B: Run full flow
curl -X POST http://localhost:3335/api/a2a-test | jq

# Option C: Use test script
bash /tmp/a2a-test.sh
\`\`\`

### Step 3: Check Trace Logs
\`\`\`bash
# Real-time monitoring
tail -f /src/logs.miadi.log | grep "a2a\."

# Or after test, view all A2A logs
grep "a2a\." /src/logs.miadi.log | jq .

# Filter by trace ID
grep "a2a.abc-123" /src/logs.miadi.log | jq .
\`\`\`

---

## Next: Integrate Real Agent Execution

The test currently uses `simulateAgentExecution()` (simulated 300ms delay).

To use real agents, replace with one of:

### Option 1: Use ClaudeCodeExecutor (existing pattern)
\`\`\`typescript
import { claudeCodeExecutor } from "@/lib/claude-code-executor"

async function executeAgent(agentId: string, task: string) {
  const response = await claudeCodeExecutor.execute({
    agentType: "analysis",  // or "research", "storytelling", "code-review"
    task,
    streaming: false,
    options: {
      maxTurns: 5,
      temperature: 1.0,
    },
  })
  return response
}
\`\`\`

Then replace `simulateAgentExecution()` calls in `route.ts`:
\`\`\`typescript
// Replace this:
const resultA = await simulateAgentExecution(agentAId, taskForA)

// With this:
const resultA = await executeAgent(agentAId, taskForA)
\`\`\`

### Option 2: Use AgentExecutor directly
\`\`\`typescript
import { AgentExecutor } from "@/lib/agent-executor"

const executor = new AgentExecutor()
const result = await executor.execute({
  agentType: "analysis",
  task: taskDescription,
  context: { phase: "yellow" },
  streaming: false,
})
\`\`\`

### Option 3: Call Claude API directly with persona system prompt
\`\`\`typescript
import Anthropic from "@anthropic-ai/sdk"

const client = new Anthropic({
  apiKey: process.env.ANTHROPIC_API_KEY,
})

const response = await client.messages.create({
  model: "claude-opus-4-5-20251101",
  max_tokens: 4096,
  system: `You are Mia, a systematic recursive architect...`,
  messages: [{ role: "user", content: taskDescription }],
})
\`\`\`

---

## Learning Progression

### Phase 1: Understand Message Passing ✓
- Run test endpoint
- See messages move from Agent A queue to Agent B queue
- Verify no shared files needed (just Redis)

### Phase 2: Observe Trace
- Track same traceId across both agents
- See structured log entries for each handoff
- Understand audit trail

### Phase 3: Integrate Real Agents
- Replace `simulateAgentExecution()` with actual Claude calls
- Watch agents think independently
- Observe parallel execution (Agent A doesn't wait for B)

### Phase 4: Add Complexity
- Multiple agents in sequence (A → B → C)
- Decision branching (Agent B chooses next recipient)
- K'é metadata (sacred pause tracking)

### Phase 5: Use in Production
- Connect webhook triggers → A2A flows
- Replace CONTEXT.md with message payloads
- Scale agents without handler bottleneck

---

## File Reference

| File | Lines | Purpose |
|------|-------|---------|
| `lib/a2a-message-broker.ts` | 64 | Redis message queue + API |
| `lib/a2a-tracer.ts` | 82 | Structured logging |
| `app/api/a2a-test/route.ts` | 128 | Learning endpoint |
| `A2A_TEST_GUIDE.md` | Complete reference | How to extend & troubleshoot |

---

## Success Checklist

- [ ] Dev server starts without errors
- [ ] `GET /api/a2a-test` returns `{ status: "ready" }`
- [ ] `POST /api/a2a-test` returns `{ success: true }`
- [ ] Flow shows 4 steps (A executes, sends, B receives, B executes)
- [ ] Trace logs contain `a2a.{traceId}.*` entries
- [ ] Second `POST` shows empty message queue (previous message was read)
- [ ] Can trace complete flow from logs

---

## Key Design Decisions

**Why simulated agents first?**
- Eliminates API/model latency from learning
- Tests message passing independently
- Clear success criteria (structured flow)

**Why Redis for messages?**
- Distributed: Any instance can check same queue
- Persistent: Message survives server restart
- Observable: Redis CLI can inspect state
- Fits existing Upstash infrastructure

**Why structured logging?**
- Queryable by traceId (all A2A interactions)
- Human-readable JSON (tail -f friendly)
- Integrates with existing tracer.ts
- Foundation for future Langfuse integration

**Why shared traceId?**
- Links A's work to B's work
- Enables causal understanding ("B was called because A sent X")
- Audit trail for sacred pause/K'é
- Foundation for distributed tracing

---

## Common Questions

**Q: Where do agents actually live?**
A: In persona system prompts (lib/agent-executor.ts lines 73-290). They're Claude with personality context, not separate processes.

**Q: Can I run agents in parallel?**
A: Already happening! Agent A sends message to Redis, returns immediately. Agent B polls whenever. No waiting.

**Q: How do I add another agent?**
A: Add another message send + receive cycle. Messages form an arbitrary DAG.

**Q: What about K'é (sacred pause)?**
A: Add `sacredPause` metadata to message payload. Tracer logs it. Future: validate timing/intent.

**Q: How do I deploy this?**
A: Same as any Next.js endpoint. Message broker uses existing Upstash Redis.

---

## Next Steps

1. Start `pnpm dev`
2. Test `POST /api/a2a-test`
3. Check trace logs: `tail -f /src/logs.miadi.log | grep "a2a\."`
4. Uncomment real agent execution (see "Integrate Real Agents" section)
5. Add more agents/complexity as needed
6. Connect to webhook handlers for production use
