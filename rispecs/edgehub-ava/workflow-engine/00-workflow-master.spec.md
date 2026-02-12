# Workflow Engine Master Specification

**Status**: ⚠️ PARTIALLY SUCCESSFUL - Mixed Results
**Version**: 1.0
**Last Updated**: 2025-11-18

## Implementation Status Summary

| Component | Status | Functionality |
|-----------|--------|---------------|
| GitHub Webhook ETL | ✅ PRODUCTION READY | Fully functional, works as intended |
| SMS Integration | ✅ PRODUCTION READY | Fully functional, works as intended |
| Story Generation | ❌ UNSATISFACTORY | Never achieved acceptable output quality |
| QSTASH Integration | ❌ FAILED | Integration never worked acceptably |
| Workflow Management API | ⚠️ PARTIAL | Basic CRUD works, orchestration incomplete |

---

## Desired Outcome Definition

### What Users Want to Create

Users want to create **autonomous event processing pipelines** that:
- Automatically capture external events (GitHub webhooks, SMS messages)
- Transform raw event data into agent-friendly structured formats
- Store events in discoverable Redis keys that agents can query
- Enable narrative AI agents to understand and act on real-world events

### Current Reality vs. Desired State

**Current Reality:**
- GitHub webhook ETL **works perfectly** - events flow seamlessly into structured storage
- SMS integration **works perfectly** - messages are captured and enriched with context
- Story generation **fails to produce usable narratives** - AI ignores provided content
- QSTASH scheduling **never functioned** - queue/scheduling system incomplete
- Workflow orchestration **partially implemented** - basic framework exists but lacks execution

**Desired State:**
- ✅ **ACHIEVED**: External events automatically stored in agent-friendly format
- ✅ **ACHIEVED**: Structured key patterns enable agent discovery
- ❌ **NOT ACHIEVED**: AI-generated stories from event data
- ❌ **NOT ACHIEVED**: Scheduled/delayed workflow execution
- ⚠️ **PARTIALLY ACHIEVED**: Multi-step workflow orchestration

---

## System Architecture Overview

### Natural Progression Through Structural Dynamics

The Workflow Engine enables users to create autonomous systems through this natural progression:

1. **Event Capture** → External events arrive (webhooks, SMS)
2. **Transformation** → ETL parsers convert to agent-friendly format
3. **Structured Storage** → Redis keys follow discoverable patterns
4. **Agent Discovery** → Spiral Agents find and process relevant events
5. **Narrative Creation** *(intended but failed)* → AI transforms events into stories

### Core Components

\`\`\`
┌─────────────────────────────────────────────────────────┐
│                   WORKFLOW ENGINE                        │
├─────────────────────────────────────────────────────────┤
│                                                          │
│  ✅ GitHub Webhook ETL                                  │
│     - Signature validation                              │
│     - Event transformation (GitHubWebhookETL)           │
│     - Structured key generation                         │
│     - Fan-out for push/comment events                   │
│                                                          │
│  ✅ SMS Integration                                     │
│     - Webhook + Callback endpoints                      │
│     - Multi-format parsing (JSON, form, params)         │
│     - Context enrichment (sentiment, urgency)           │
│     - Communication-namespaced storage                  │
│                                                          │
│  ❌ Story Generation (FAILED)                           │
│     - Key aggregation (works)                           │
│     - AI prompt generation (works)                      │
│     - AI response quality (FAILS - ignores content)     │
│                                                          │
│  ❌ QSTASH Integration (FAILED)                         │
│     - API wrapper implemented                           │
│     - Never achieved working state                      │
│                                                          │
│  ⚠️ Workflow Management                                 │
│     - Trigger/Status APIs (works)                       │
│     - List/Delete/Update (works)                        │
│     - Orchestration engine (incomplete)                 │
│                                                          │
└─────────────────────────────────────────────────────────┘
\`\`\`

---

## What Works: Success Stories

### GitHub Webhook ETL ✅

**Structural Tension Resolution:**
- **Current Reality**: GitHub sends verbose JSON payloads with nested structures
- **Desired Outcome**: Agents need simple, voice-friendly event summaries
- **Natural Progression**: ETL parser extracts essentials → stores in structured keys → agents discover via pattern matching

**Key Pattern Success:**
\`\`\`
Workspace.{owner}.{repo}:issue.{number}.{timestamp}
Workspace.{owner}.{repo}:pr.{number}.{timestamp}
Workspace.{owner}.{repo}:push.{timestamp}
Workspace.{owner}.{repo}:push.{timestamp}:commit.{index}
\`\`\`

### SMS Integration ✅

**Structural Tension Resolution:**
- **Current Reality**: SMS arrives in various formats (JSON, form-data, query params)
- **Desired Outcome**: Unified message processing with contextual enrichment
- **Natural Progression**: Multi-format parser → context analysis → structured storage → agent notification

**Key Pattern Success:**
\`\`\`
Workspace.Communication.sms:{phoneNumber}.{timestamp}
\`\`\`

**Context Enrichment:**
- Sentiment detection (positive/negative/inquiry)
- Urgency indicators (keywords: urgent, asap, emergency)
- Time-of-day context (morning/afternoon/evening/night)
- Phone number analysis (domestic/international)

---

## What Doesn't Work: Honest Assessment

### Story Generation ❌ NEVER ACHIEVED ACCEPTABLE OUTPUT

**Intended Outcome:**
Transform technical events into engaging narratives that preserve context while making information accessible to voice agents.

**Why It Failed:**
1. **AI Ignores Provided Content**: Despite sending event data in prompts, AI generates unrelated business stories
2. **Content Keyword Detection**: Fallback detection shows AI responses lack expected terms from source material
3. **Generic Output**: AI produces corporate/strategy content instead of using actual event data

**Evidence from Code:**
\`\`\`typescript
// From story-generate/route.ts lines 218-244
const contentKeywords = ['Mia', 'Sanctuaire', 'Ludique', ...]
const hasContentKeywords = contentKeywords.some(keyword =>
  generatedText.toLowerCase().includes(keyword.toLowerCase())
)

const genericKeywords = ['business', 'strategy', 'financial', 'crisis', ...]
const hasGenericKeywords = genericKeywords.some(keyword =>
  generatedText.toLowerCase().includes(keyword.toLowerCase())
)

if (!hasContentKeywords || hasGenericKeywords) {
  console.log('⚠️ AI response does not contain expected content keywords')
  // Return fallback - shows this happens frequently
}
\`\`\`

**What Was Attempted:**
- Aggregating up to 25 memory keys based on topic patterns
- Building comprehensive prompts with full event context
- Multiple prompt strategies (perspective-based, length-based)
- Fallback detection when AI goes off-track

**Needed for Success:**
- Different AI model or fine-tuning
- Improved prompt engineering with stronger constraints
- Possibly abandoning AI generation for template-based narratives

### QSTASH Integration ❌ INTEGRATION FAILED

**Intended Outcome:**
Enable scheduled and delayed workflow execution via Upstash QSTASH message queue.

**Why It Failed:**
User states: "NEVER WORKED ACCEPTABLY"

**What Exists:**
- Full API wrapper (publish, schedule, batch endpoints)
- Configuration structure in place
- Example payloads documented

**What's Missing:**
- Unknown if configuration issue (token, endpoints)
- Unknown if implementation logic problems
- Unknown if integration testing never completed
- No evidence of successful message delivery

**Code Location:** `/app/api/workflow/qstash/route.ts`

---

## Workflow Management APIs ⚠️ PARTIAL SUCCESS

**What Works:**
- ✅ Trigger workflow: `POST /api/workflow` with workflowRunId tracking
- ✅ Check status: `GET /api/workflow?workflowRunId=X`
- ✅ List workflows: `GET /api/workflow/list`
- ✅ Delete workflow: `DELETE /api/workflow/delete?workflowRunId=X`
- ✅ Update status: `POST /api/workflow/update`
- ✅ Agent notifications: `POST /api/workflow/agent-notify` subscription system

**What's Incomplete:**
- ⚠️ Workflow orchestration engine exists but not fully wired
- ⚠️ Multi-step execution logic defined but not tested
- ⚠️ Agent orchestration workflows planned but not implemented

---

## Technical Implementation Details

### Authentication
All workflow endpoints require `ITERAX_TOKEN_WRITER` bearer token for write operations.

### Redis Storage Patterns

**Raw Events:**
\`\`\`
github:webhook:{timestamp}        # Raw GitHub webhook
sms:callback:{timestamp}          # Raw SMS data
sms:webhook:{timestamp}          # Raw SMS webhook
\`\`\`

**Processed Events:**
\`\`\`
Workspace.{owner}.{repo}:issue.{number}.{timestamp}
Workspace.{owner}.{repo}:pr.{number}.{timestamp}
Workspace.Communication.sms:{phone}.{timestamp}
\`\`\`

**Workflow Tracking:**
\`\`\`
workflow:run:{workflowRunId}      # Workflow execution state
workflow:log:{workflowId}:{ts}    # Execution logs
workflow:notification:{agent}:{ts} # Agent notifications
\`\`\`

**Queues:**
\`\`\`
github:events:queue               # GitHub events list
sms:events:queue                 # SMS events list
\`\`\`

### TTL (Time-to-Live) Settings

- Raw webhooks: `EH_WEBHOOK_GITHUB_TTL` (default: 7 days)
- Raw SMS: `EH_SMS_TTL` (default: 7 days)
- Processed events: `EH_STORY_TTL` (default: 30 days)
- Stories: 30 days
- Workflow runs: 24 hours (86400s)
- Workflow logs: 7 days (604800s)
- Agent notifications: 1 hour (3600s)

---

## Environment Variables

\`\`\`bash
# Required for all workflow operations
KV_REST_API_URL=https://...
KV_REST_API_TOKEN=...
ITERAX_TOKEN_WRITER=...

# GitHub webhook validation
GITHUB_WEBHOOK_SECRET=...

# TTL configuration
EH_WEBHOOK_GITHUB_TTL=604800    # 7 days
EH_SMS_TTL=604800                # 7 days
EH_STORY_TTL=2592000             # 30 days

# AI configuration (for story generation - currently not working)
AI_MODEL_ID=gemini-2.5-flash
EH_API_URL=http://localhost:3333
API_BASE_URL=http://localhost:3333

# QSTASH (currently not working)
QSTASH_TOKEN=...
\`\`\`

---

## API Endpoints Reference

### Working Endpoints ✅

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/api/workflow/webhook` | POST | GitHub webhook receiver | ✅ WORKING |
| `/api/workflow/smswebhook` | POST | SMS webhook (JSON) | ✅ WORKING |
| `/api/workflow/smscallback` | GET/POST | SMS callback (params) | ✅ WORKING |
| `/api/workflow/list` | GET | List workflow runs | ✅ WORKING |
| `/api/workflow/delete` | DELETE | Delete workflow run | ✅ WORKING |
| `/api/workflow/update` | POST | Update workflow status | ✅ WORKING |
| `/api/workflow/agent-notify` | GET/POST | Agent subscriptions | ✅ WORKING |

### Failed Endpoints ❌

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/api/workflow/story-generate` | POST | Generate AI stories | ❌ PRODUCES UNUSABLE OUTPUT |
| `/api/workflow/qstash` | POST/GET | QSTASH operations | ❌ NEVER WORKED |

### Partially Working ⚠️

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/api/workflow` | POST | Trigger workflow | ⚠️ BASIC TRACKING WORKS |
| `/api/workflow` | GET | Get workflow status | ⚠️ BASIC RETRIEVAL WORKS |
| `/api/workflow/engine` | POST | Orchestration engine | ⚠️ FRAMEWORK EXISTS, NOT FULLY IMPLEMENTED |

---

## Future Redesign Considerations

### For Story Generation

**Option 1: Template-Based Narratives**
- Abandon AI generation
- Use Handlebars/Mustache templates
- Reliable, predictable output
- Loses "creative" aspect but gains consistency

**Option 2: Constrained AI Prompting**
- Stronger system prompts with examples
- Few-shot learning with successful outputs
- Validation layer that rejects off-topic responses
- Retry logic with different prompting strategies

**Option 3: Hybrid Approach**
- Template for structure
- AI for embellishment/personality
- Validate AI output against template constraints

### For QSTASH

**Option 1: Debug Existing Integration**
- Verify QSTASH_TOKEN validity
- Test message delivery manually
- Add comprehensive logging
- Identify configuration vs. implementation issue

**Option 2: Alternative Scheduling**
- Use Upstash Workflow directly (already used in `/api/workflow/route.ts`)
- Redis-based delay queue
- GitHub Actions for scheduled tasks
- External cron service

---

## Related Specifications

- [01-github-webhook-etl.spec.md](./01-github-webhook-etl.spec.md) - ✅ Detailed GitHub integration
- [02-sms-integration.spec.md](./02-sms-integration.spec.md) - ✅ Detailed SMS integration
- [03-story-generation.spec.md](./03-story-generation.spec.md) - ❌ Failed implementation analysis
- [04-qstash-integration.spec.md](./04-qstash-integration.spec.md) - ❌ Failed integration analysis
- [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md) - ⚠️ CRUD + orchestration details
- [STATUS.md](./STATUS.md) - Quick reference status matrix
- [README.md](./README.md) - Getting started guide

---

## Conclusion

The Workflow Engine demonstrates **clear success in event capture and transformation** (GitHub, SMS) but **failed to achieve AI-powered narrative generation and scheduled execution**.

The working components provide solid infrastructure for autonomous event processing. Future work should focus on:
1. **Celebrate and maintain** the excellent GitHub/SMS ETL implementations
2. **Redesign or abandon** story generation (current approach doesn't work)
3. **Debug or replace** QSTASH integration
4. **Complete or simplify** workflow orchestration engine

The natural progression from external events → structured storage → agent discovery **works beautifully**. The narrative generation layer **needs fundamental rethinking**.
