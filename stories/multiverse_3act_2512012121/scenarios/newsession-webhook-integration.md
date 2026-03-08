# New Session Webhook Integration Scenarios

**MCP**: Miadi Event Hub
**Session Origin**: `4ae786a1-7a54-43c0-8197-0fbf389cefe2`
**Date**: 2025-12-21
**Feature**: newsessionuuid → Event Hub → Hook System

---

## Overview

The `newsessionuuid` bash function now sends session context to the Miadi Event Hub webhook, which stores it in Redis and triggers the `.github-hooks/newsessionuuid` hook. This enables:

1. **Session Discovery** - Agents can discover active sessions via Redis keys
2. **Context Sharing** - Session prompts and MCP configs are available to the event hub
3. **Narrative Tracking** - Each session becomes a story beat in the narrative lattice

---

## Scenarios

### 1. Session Intent Announcement
\`\`\`
Event: newsessionuuid invoked
Flow: Bash → Webhook → Redis → Hook
→ Session context becomes discoverable event
\`\`\`

### 2. Multi-Agent Coordination
\`\`\`
Event: Agent A creates session
Flow: Webhook stores session → Agent B discovers via session:events:queue
→ Agents can coordinate work across sessions
\`\`\`

### 3. Narrative Lattice Integration
\`\`\`
Event: newsessionuuid creates LAUNCH script
Flow: Session details → Redis key → Can be linked to story beats
→ Development sessions become chapters in the emerging story
\`\`\`

### 4. Session History & Analytics
\`\`\`
Event: Multiple sessions created over time
Flow: Sessions stored with 30-day TTL → Pattern analysis possible
→ Session patterns reveal work rhythms and project evolution
\`\`\`

### 5. Ceremonial Session Opening
\`\`\`
Event: Session with deliberate intention set
Flow: Prompt text → Webhook → Hook outputs "Three Universe Interpretation"
→ Technical work framed in ceremonial context
\`\`\`

---

## Universe Matrix

| # | Scenario | Universe | Event Type | Redis Key Pattern |
|---|----------|----------|------------|-------------------|
| 1 | Intent Announce | All Three | newsession | Session.claude.{ns}:newsession.{id}.{ts} |
| 2 | Multi-Agent | Engineer | newsession | session:events:queue |
| 3 | Narrative Link | Story Engine | newsession | Linkable to story beats |
| 4 | History | Engineer | newsession | TTL-based storage |
| 5 | Ceremonial | Ceremony | newsession | Hook output |

---

## Technical Components

### New Files Created

1. **`/api/session/newsession/route.ts`**
   - POST endpoint for receiving session events
   - Bearer token authentication via `THREEWAY_EH_TOKEN`
   - Stores to Redis with structured key
   - Triggers `.github-hooks/newsessionuuid` hook

2. **`.github-hooks/newsessionuuid`**
   - Bash hook triggered on newsession events
   - Logs to `/src/logs-webhook-output.log` and `/src/logs.miadi.log`
   - Outputs Three Universe Interpretation

3. **`scripts/fn_llm.sh` extensions**
   - `_threeway_eh_call_webhook()` - Generic webhook caller
   - `_threeway_eh_newsession()` - Session-specific webhook
   - Updated `newsessionuuid()` to call webhook on session creation

### Environment Variables

| Variable | Purpose |
|----------|---------|
| `THREEWAY_EH_API_URL` | Base URL of Event Hub (e.g., https://ngrok.example.app) |
| `THREEWAY_EH_TOKEN` | Bearer token for authentication |
| `EH_SESSION_TTL` | Redis TTL for sessions (default: 30 days) |

---

## Example Flow

\`\`\`bash
# Create a new session
newsessionuuid my_feature --prompt "Implement the cool thing"

# Output:
# session_id__my_feature_2512211200=abc123-def456-...
# Launcher created: LAUNCH__session_id__my_feature_2512211200.sh
# 📡 Session event sent to event hub

# Redis stores:
# Key: Session.claude.my_feature:newsession.abc123.251221120034
# Queue: session:events:queue ← pushed

# Hook executes and logs to:
# /src/logs-webhook-output.log
# /src/logs.miadi.log
\`\`\`

---

## Future Enhancements

1. **Lighthouse Story Beat** - Auto-create story beat on session start
2. **Structural Tension Chart** - Initialize CoAIA chart from session prompt
3. **Session Handoff** - Transfer context between agents/sessions
4. **Spiral Agent Notification** - Alert relevant personas about new sessions
5. **Session Completion Webhook** - Pair `newsessionuuid` with session-end event

---

## Traceability

**Origin Session**: `4ae786a1-7a54-43c0-8197-0fbf389cefe2`
**Related Files**:
- `/a/src/scripts/fn_llm.sh`
- `/a/src/Miadi-46/app/api/session/newsession/route.ts`
- `/a/src/Miadi-46/.github-hooks/newsessionuuid`

---

*Created: 2025-12-21*
