# A2A Test Guide

## Quick Start

### Run the test
\`\`\`bash
# Start development server
pnpm dev

# In another terminal
curl -X POST http://localhost:3335/api/a2a-test
\`\`\`

### Check trace logs
\`\`\`bash
# View real-time trace
tail -f /src/logs.miadi.log | grep "a2a\."

# Or after test completes
grep "a2a\." /src/logs.miadi.log
\`\`\`

---

## Architecture

### Three Files, Simple Layers

**`lib/a2a-message-broker.ts`** — Redis-backed message queue
- `sendMessage(from, to, type, payload)` → stores in Redis, adds to recipient queue
- `getMessages(agentId)` → retrieves unread messages for agent
- `markMessageAsRead(messageId)` → marks processed
- **Data pattern**: `agent:message:{messageId}` + `agent:messages:{agentId}:queue`

**`lib/a2a-tracer.ts`** — Structured logging
- `initializeTrace(traceId, agentId)` → start
- `logAgentStart()`, `logAgentComplete()` → execution bookends
- `logMessageSend()`, `logMessageReceive()` → handoff events
- `logTraceComplete()` → finish
- **All logs**: Prefixed with `a2a.{traceId}.*` for easy filtering

**`app/api/a2a-test/route.ts`** — Test endpoint
- `GET`: Shows endpoint status
- `POST`: Runs full flow: A executes → sends message → B receives → B executes
- **Currently uses simulated agents** (sleeps 300ms, returns JSON)
- Response includes step-by-step flow + trace location

---

## Current Flow (with simulated agents)

\`\`\`
POST /api/a2a-test
  ↓
Initialize trace (a2a-{uuid})
  ↓
Agent A executes task: "Analyze narrative beat"
  → simulateAgentExecution() sleeps 300ms, returns mock result
  ↓
Agent A sends message to Agent B
  → sendMessage() stores in Redis
  → logMessageSend() traces it
  ↓
Agent B retrieves messages
  → getMessages() pulls from Redis queue
  → logMessageReceive() traces it
  ↓
Agent B executes based on received message
  → simulateAgentExecution() sleeps 300ms, returns mock result
  ↓
Mark message as read
  ↓
Log trace complete
  ↓
Return flow summary + trace location
\`\`\`

---

## Next: Integrate Real Agent Execution

Once this test works (you can run it), replace `simulateAgentExecution()` with real agent calls.

### Option A: Use existing AgentExecutor
\`\`\`typescript
import { claudeCodeExecutor } from "@/lib/claude-code-executor"

async function executeAgent(agentId: string, task: string, context?: any) {
  const response = await claudeCodeExecutor.execute({
    agentType: "analysis", // or "research", "storytelling", "code-review"
    task,
    context,
    streaming: false,
    options: {
      maxTurns: 5,
      temperature: 1.0,
    },
  })
  return response
}
\`\`\`

### Option B: Use Agent SDK directly (if available)
\`\`\`typescript
import Anthropic from "@anthropic-ai/sdk"

// Build persona system prompt
const systemPrompt = PERSONA_SYSTEM_PROMPTS[agentType]

// Call Claude
const response = await client.messages.create({
  model: "claude-opus-4-5-20251101",
  max_tokens: 4096,
  system: systemPrompt,
  messages: [{ role: "user", content: task }],
})
\`\`\`

---

## What You Learn

By running this simple flow, you practice:

1. **Message passing** — How to send state between agents without files
2. **Shared trace** — How both agents log to same trace for coherence
3. **Async handoff** — How Agent A doesn't wait for B; message sits in Redis
4. **State portability** — Message payload is JSON, not context blobs
5. **Sacred pause** — Where K'é metadata can be added to messages

---

## Extending the Test

### Add another agent
\`\`\`typescript
const agentCId = "agent-gamma"
const messages = await getMessages(agentBId)
await sendMessage(agentBId, agentCId, "reflection_complete", {
  reflections: resultB.output,
})
\`\`\`

### Add K'é (sacred pause) metadata
\`\`\`typescript
const message = await sendMessage(agentAId, agentBId, "analysis_complete", {
  payload: messagePayload,
  sacredPause: {
    intention: "respectful handoff to reflection phase",
    recipientRole: "witness",
    timestamp: new Date().toISOString(),
  },
})
\`\`\`

### Add decision points
\`\`\`typescript
const messages = await getMessages(agentBId)
const shouldProceed = messages.some(m => m.type === "approved")
if (shouldProceed) {
  // Continue to next phase
}
\`\`\`

---

## Troubleshooting

**No messages in queue?**
- Check Redis is running: `redis-cli ping`
- Verify `KV_REST_API_URL` and `KV_REST_API_TOKEN` env vars
- Check response includes `message.id`

**Trace not appearing?**
- `TRACE_MODE=1` (or absent) enables tracing
- Check `/src/logs.miadi.log` exists and is writable
- `tail -f` while making request to see real-time

**Messages not read?**
- `markMessageAsRead()` must be called explicitly
- Check `message.read` field in next `getMessages()` call

---

## File Reference

| File | Purpose | Key Functions |
|------|---------|---|
| `lib/a2a-message-broker.ts` | Redis message queue | `sendMessage()`, `getMessages()`, `markMessageAsRead()` |
| `lib/a2a-tracer.ts` | Structured logging | `initializeTrace()`, `logAgentStart()`, `logMessageSend()`, `logTraceComplete()` |
| `app/api/a2a-test/route.ts` | Test endpoint | `GET` (status), `POST` (full flow) |

---

## Success Criteria

✓ POST /api/a2a-test returns `{ success: true }`
✓ Trace logs contain entries matching `a2a.{traceId}.*`
✓ Flow shows 4 steps: Agent A executes, sends message, Agent B receives, Agent B executes
✓ Message is marked as read
✓ Next request shows empty message queue (previous message was read)
