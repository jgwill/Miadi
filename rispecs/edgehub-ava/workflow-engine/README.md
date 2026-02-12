# Workflow Engine Documentation

**Version**: 1.0
**Last Updated**: 2025-11-18
**Overall Status**: ⚠️ PARTIALLY SUCCESSFUL - Core ETL works excellently, AI features failed

---

## Quick Start

### What Works ✅
- **GitHub Webhook ETL** - Fully functional, production ready
- **SMS Integration** - Fully functional, multi-format support
- **Workflow Management APIs** - CRUD operations work great
- **Agent Subscriptions** - Event distribution system works

### What Doesn't Work ❌
- **Story Generation** - AI produces wrong output, feature broken
- **QSTASH Integration** - Never achieved working state

### What's Incomplete ⚠️
- **Workflow Orchestration** - Framework exists but not integrated

---

## Table of Contents

1. [Getting Started](#getting-started)
2. [Core Features](#core-features)
3. [Configuration](#configuration)
4. [API Reference](#api-reference)
5. [Usage Examples](#usage-examples)
6. [Troubleshooting](#troubleshooting)
7. [Detailed Specifications](#detailed-specifications)

---

## Getting Started

### Prerequisites

\`\`\`bash
# Required environment variables
KV_REST_API_URL=https://your-redis-url
KV_REST_API_TOKEN=your-redis-token
ITERAX_TOKEN_WRITER=your-bearer-token
GITHUB_WEBHOOK_SECRET=your-github-secret

# Optional (with defaults)
EH_WEBHOOK_GITHUB_TTL=604800    # 7 days
EH_SMS_TTL=604800                # 7 days
EH_STORY_TTL=2592000             # 30 days
\`\`\`

### Quick Test

\`\`\`bash
# 1. Send test GitHub webhook
curl -X POST http://localhost:3333/api/workflow/webhook \
  -H "Content-Type: application/json" \
  -H "x-github-event: issues" \
  -d '{"action":"opened","issue":{"number":1,"title":"Test"},"repository":{"owner":{"login":"test"},"name":"repo"}}'

# 2. Check Redis for stored event
redis-cli SCAN 0 MATCH Workspace.test.repo:*

# 3. Send test SMS
curl "http://localhost:3333/api/workflow/smscallback?from=15551234567&to=15559999999&message=Hello"

# 4. Check SMS storage
redis-cli SCAN 0 MATCH Workspace.Communication.sms:*
\`\`\`

---

## Core Features

### 1. GitHub Webhook ETL ✅ WORKING

**Purpose**: Automatically receive, validate, transform, and store GitHub events

**Setup**:
1. Go to GitHub repository → Settings → Webhooks → Add webhook
2. **Payload URL**: `https://your-domain.com/api/workflow/webhook`
3. **Content type**: `application/json`
4. **Secret**: Set same value as `GITHUB_WEBHOOK_SECRET` env var
5. **Events**: Select issues, pull requests, pushes, comments, releases

**How it works**:
1. GitHub sends webhook → We validate signature
2. Raw event stored: `github:webhook:{timestamp}` (7 days)
3. GitHubWebhookETL transforms verbose JSON → agent-friendly format
4. Structured key created: `Workspace.{owner}.{repo}:issue.{number}.{timestamp}`
5. Event pushed to queue: `github:events:queue`
6. Agents discover via pattern matching

**Key patterns**:
\`\`\`
Workspace.{owner}.{repo}:issue.{number}.{timestamp}
Workspace.{owner}.{repo}:pr.{number}.{timestamp}
Workspace.{owner}.{repo}:push.{timestamp}
Workspace.{owner}.{repo}:push.{timestamp}:commit.{index}
\`\`\`

**Agent queries**:
\`\`\`redis
# Recent issues in acme/api-server
SCAN 0 MATCH Workspace.acme.api-server:issue.*

# Specific issue
GET Workspace.acme.api-server:issue.42.*

# All PRs
SCAN 0 MATCH Workspace.acme.api-server:pr.*
\`\`\`

**See**: [01-github-webhook-etl.spec.md](./01-github-webhook-etl.spec.md)

---

### 2. SMS Integration ✅ WORKING

**Purpose**: Receive SMS/MMS from any provider, enrich with context, store for agents

**Setup**:

**VoIP.ms**:
1. DID Numbers → Manage DID → SMS/MMS Settings
2. **URL**: `https://your-domain.com/api/workflow/smswebhook`
3. **Method**: POST
4. **Content-Type**: JSON

**Twilio**:
1. Phone Numbers → Active Numbers → (select)
2. **Webhook**: `https://your-domain.com/api/workflow/smscallback`
3. **Method**: POST

**Generic webhook**:
\`\`\`
https://your-domain.com/api/workflow/smscallback?from={FROM}&to={TO}&message={MESSAGE}
\`\`\`

**How it works**:
1. SMS arrives → Multi-format parsing (JSON, form data, URL params)
2. Raw data stored: `sms:callback:{timestamp}` (7 days)
3. SMSCallbackETL enriches with context:
   - Sentiment (positive/negative/inquiry/neutral)
   - Urgency indicators (keywords: urgent, asap, help, emergency)
   - Time of day (morning/afternoon/evening/night)
   - Phone number type (domestic/international)
4. Structured key created: `Workspace.Communication.sms:{phoneNumber}.{timestamp}`
5. Event pushed to queue: `sms:events:queue`

**Key pattern**:
\`\`\`
Workspace.Communication.sms:{phoneNumber}.{timestamp}
\`\`\`

**Agent queries**:
\`\`\`redis
# All messages from phone number
SCAN 0 MATCH Workspace.Communication.sms:15551234567.*

# All SMS today
SCAN 0 MATCH Workspace.Communication.sms:*.251118*
\`\`\`

**See**: [02-sms-integration.spec.md](./02-sms-integration.spec.md)

---

### 3. Workflow Management APIs ✅ WORKING

**Purpose**: Track workflow execution, manage runs, enable agent subscriptions

**Endpoints**:

| Endpoint | Method | Purpose |
|----------|--------|---------|
| `/api/workflow` | POST | Trigger workflow tracking |
| `/api/workflow` | GET | Get workflow status by ID |
| `/api/workflow/list` | GET | List all workflow runs |
| `/api/workflow/delete` | DELETE | Delete workflow run |
| `/api/workflow/update` | POST | Update workflow status |
| `/api/workflow/agent-notify` | POST | Agent subscribes to events |
| `/api/workflow/agent-notify` | GET | Agent polls for new events |

**Authentication**: All endpoints require `ITERAX_TOKEN_WRITER` bearer token

**Example usage**:
\`\`\`bash
# Trigger workflow
curl -X POST http://localhost:3333/api/workflow \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{"url":"https://example.com/endpoint","body":{},"retries":3}'

# List workflows
curl http://localhost:3333/api/workflow/list \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER"

# Agent subscribes
curl -X POST http://localhost:3333/api/workflow/agent-notify \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{"agentId":"Mia","eventTypes":["issues","pull_request"]}'

# Agent polls events
curl "http://localhost:3333/api/workflow/agent-notify?agentId=Mia" \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER"
\`\`\`

**See**: [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md)

---

### 4. Story Generation ❌ BROKEN - DO NOT USE

**Status**: Never achieved acceptable output quality

**Problem**: AI ignores provided event data, generates generic business scenarios

**Current state**: Fallback detection returns raw content when AI goes off-topic (frequently)

**Recommended action**: Disable endpoint or replace with template-based summaries

**See**: [03-story-generation.spec.md](./03-story-generation.spec.md)

---

### 5. QSTASH Integration ❌ BROKEN - DO NOT USE

**Status**: Integration failed, never worked acceptably

**Problem**: Unknown (likely configuration, authentication, or connection issues)

**Recommended action**: Disable endpoint, use alternatives (Upstash Workflow, Redis queue, GitHub Actions)

**See**: [04-qstash-integration.spec.md](./04-qstash-integration.spec.md)

---

### 6. Workflow Orchestration ⚠️ INCOMPLETE

**Status**: Framework exists but not fully integrated

**What exists**: Workflow definitions, step execution functions, process logic

**What's missing**: Sequential step chaining, integration with ETL, full execution pipeline

**Current workaround**: GitHub ETL and `processEvent` accomplish same goals independently

**Recommended action**: Document as future enhancement or complete implementation

**See**: [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md)

---

## Configuration

### Environment Variables

\`\`\`bash
# === REQUIRED ===

# Redis connection
KV_REST_API_URL=https://your-upstash-redis-url
KV_REST_API_TOKEN=your-redis-token

# Authentication
ITERAX_TOKEN_WRITER=your-secure-bearer-token

# GitHub webhook validation
GITHUB_WEBHOOK_SECRET=your-github-webhook-secret

# === OPTIONAL (with defaults) ===

# TTL settings (in seconds)
EH_WEBHOOK_GITHUB_TTL=604800     # Raw GitHub webhooks: 7 days
EH_SMS_TTL=604800                 # Raw SMS data: 7 days
EH_STORY_TTL=2592000              # Processed events: 30 days

# === NOT RECOMMENDED (broken features) ===

# Story generation (feature broken, not recommended)
AI_MODEL_ID=gemini-2.5-flash
EH_API_URL=http://localhost:3333
API_BASE_URL=http://localhost:3333

# QSTASH (feature broken, not recommended)
QSTASH_TOKEN=your-qstash-token
\`\`\`

### Redis Key Patterns

**GitHub Events**:
\`\`\`
github:webhook:{YYMMDDHHmmss}                         # Raw webhook (7d)
Workspace.{owner}.{repo}:issue.{number}.{timestamp}   # Issue (30d)
Workspace.{owner}.{repo}:pr.{number}.{timestamp}      # PR (30d)
Workspace.{owner}.{repo}:push.{timestamp}             # Push summary (30d)
Workspace.{owner}.{repo}:push.{timestamp}:commit.{n}  # Individual commit (30d)
github:events:queue                                   # Event list
\`\`\`

**SMS Events**:
\`\`\`
sms:callback:{timestamp}                              # Raw SMS callback (7d)
sms:webhook:{timestamp}                               # Raw SMS webhook (7d)
Workspace.Communication.sms:{phoneNumber}.{timestamp} # Processed SMS (30d)
sms:events:queue                                      # SMS list
\`\`\`

**Workflows**:
\`\`\`
workflow:run:{workflowRunId}                          # Workflow tracking
workflow:event:{workflowRunId}:{eventId}              # Workflow events
workflow:log:{workflowId}:{timestamp}                 # Workflow logs (7d)
\`\`\`

**Agents**:
\`\`\`
agent:subscription:{agentId}                          # Agent preferences
agent:lastProcessed:{agentId}                         # Last event ID seen
workflow:notification:{agentId}:{timestamp}           # Agent notifications (1h)
github:subscribers:{eventType}                        # Agent sets
\`\`\`

---

## API Reference

### GitHub Webhook ETL

**POST /api/workflow/webhook**

Receives GitHub webhooks, validates signature, transforms to agent-friendly format.

**Headers**:
\`\`\`
x-github-event: issues|pull_request|push|...
x-hub-signature-256: sha256={hmac}
Content-Type: application/json
\`\`\`

**Response**:
\`\`\`json
{
  "message": "GitHub webhook received and stored",
  "eventType": "issues",
  "eventId": "github:webhook:251118143022",
  "structuredKey": "Workspace.acme.api-server:issue.42.251118143022",
  "agentDataCreated": true,
  "timestamp": "2025-11-18T14:30:42Z"
}
\`\`\`

---

### SMS Integration

**POST /api/workflow/smswebhook** (JSON webhooks)

**GET/POST /api/workflow/smscallback** (URL params or form data)

Receives SMS/MMS from providers, enriches with context, stores.

**Response**:
\`\`\`json
{
  "message": "SMS webhook received and stored",
  "eventType": "sms_webhook_received",
  "eventId": "sms:webhook:251118143022",
  "structuredKey": "Workspace.Communication.sms:15551234567.251118143022",
  "agentDataCreated": true,
  "timestamp": "2025-11-18T14:30:42Z"
}
\`\`\`

---

### Workflow Management

**POST /api/workflow** - Trigger workflow

\`\`\`bash
curl -X POST http://localhost:3333/api/workflow \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "url": "https://example.com/endpoint",
    "body": {"action": "process"},
    "retries": 3
  }'
\`\`\`

**GET /api/workflow?workflowRunId=X** - Get status

**GET /api/workflow/list?status=running&limit=50&offset=0** - List workflows

**DELETE /api/workflow/delete?workflowRunId=X** - Delete workflow

**POST /api/workflow/update** - Update status

\`\`\`bash
curl -X POST http://localhost:3333/api/workflow/update \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "workflowRunId": "wfr_abc123",
    "status": "completed",
    "result": {"processedEvents": 5}
  }'
\`\`\`

---

### Agent Subscriptions

**POST /api/workflow/agent-notify** - Subscribe

\`\`\`bash
curl -X POST http://localhost:3333/api/workflow/agent-notify \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER" \
  -H "Content-Type: application/json" \
  -d '{
    "agentId": "Mia",
    "eventTypes": ["issues", "pull_request", "push"],
    "callbackUrl": "https://mia-agent.com/webhook"
  }'
\`\`\`

**GET /api/workflow/agent-notify?agentId=X** - Poll events

\`\`\`bash
curl "http://localhost:3333/api/workflow/agent-notify?agentId=Mia" \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER"
\`\`\`

---

## Usage Examples

### Example 1: Track GitHub Issues

\`\`\`bash
# 1. Configure GitHub webhook (one-time setup)
# In GitHub: Settings → Webhooks → Add webhook
# URL: https://your-domain.com/api/workflow/webhook
# Secret: your-github-secret
# Events: Issues

# 2. Open issue in GitHub
# (Alice opens issue #42: "Fix login bug")

# 3. Webhook automatically received and processed
# Redis key created: Workspace.acme.api-server:issue.42.251118143022

# 4. Agent queries for new issues
redis-cli SCAN 0 MATCH "Workspace.acme.api-server:issue.*"

# 5. Agent retrieves issue details
redis-cli GET "Workspace.acme.api-server:issue.42.251118143022"
# Returns: agent-friendly JSON with title, body, labels, author, etc.
\`\`\`

### Example 2: Process Customer SMS

\`\`\`bash
# 1. Configure SMS provider (one-time setup)
# In VoIP.ms: DID Settings → SMS URL
# URL: https://your-domain.com/api/workflow/smswebhook
# Method: POST, Format: JSON

# 2. Customer texts: "Urgent: Can't access my account"

# 3. Webhook automatically received and processed
# Redis key created: Workspace.Communication.sms:15551234567.251118143022

# 4. Agent queries urgent messages
redis-cli SCAN 0 MATCH "Workspace.Communication.sms:*"
# Then filter in app by context.urgencyIndicators

# 5. Agent retrieves SMS with context
redis-cli GET "Workspace.Communication.sms:15551234567.251118143022"
# Returns:
# {
#   "message": { "content": "Urgent: Can't access my account" },
#   "context": {
#     "urgencyIndicators": ["urgent"],
#     "sentimentHint": "negative",
#     "timeOfDay": "afternoon"
#   }
# }
\`\`\`

### Example 3: Agent Event Subscription

\`\`\`typescript
// Agent registration (once)
await fetch('/api/workflow/agent-notify', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${ITERAX_TOKEN_WRITER}`,
    'Content-Type': 'application/json'
  },
  body: JSON.stringify({
    agentId: 'Mia',
    eventTypes: ['issues', 'pull_request'],
    callbackUrl: 'https://mia-agent.com/webhook'
  })
})

// Agent polling loop (every 30 seconds)
setInterval(async () => {
  const response = await fetch('/api/workflow/agent-notify?agentId=Mia', {
    headers: { 'Authorization': `Bearer ${ITERAX_TOKEN_WRITER}` }
  })
  const { events } = await response.json()

  for (const event of events) {
    console.log(`New ${event.type} event:`, event.eventId)

    // Process event based on type
    if (event.type === 'issues' && event.payload.action === 'opened') {
      console.log(`Issue opened: #${event.payload.issue.number}`)
      // Handle new issue...
    }
  }
}, 30000)
\`\`\`

---

## Troubleshooting

### GitHub Webhooks Not Arriving

**Check 1: Webhook configuration**
\`\`\`bash
# In GitHub: Settings → Webhooks → Recent Deliveries
# Should show 200 OK responses
\`\`\`

**Check 2: Signature validation**
\`\`\`bash
# Verify GITHUB_WEBHOOK_SECRET is set
echo $GITHUB_WEBHOOK_SECRET

# Check server logs for "Invalid GitHub webhook signature"
\`\`\`

**Check 3: Redis storage**
\`\`\`bash
# Should have raw webhooks
redis-cli SCAN 0 MATCH "github:webhook:*"

# Should have processed events
redis-cli SCAN 0 MATCH "Workspace.*"
\`\`\`

**Check 4: Development mode**
\`\`\`bash
# In development, unsigned webhooks are allowed
NODE_ENV=development
\`\`\`

---

### SMS Not Being Received

**Check 1: Provider webhook configuration**
\`\`\`bash
# Verify webhook URL is publicly accessible
curl https://your-domain.com/api/workflow/smswebhook
# Should return 200 OK (even for GET)
\`\`\`

**Check 2: Test with manual request**
\`\`\`bash
curl "http://localhost:3333/api/workflow/smscallback?from=15551234567&to=15559999999&message=Test"
# Should return 200 OK with structuredKey
\`\`\`

**Check 3: Check logs for parsing**
\`\`\`bash
# Look for trace logs:
# sms.callback.received
# sms.parameters.extracted
# sms.agent_data.stored
\`\`\`

**Check 4: Redis storage**
\`\`\`bash
redis-cli SCAN 0 MATCH "Workspace.Communication.sms:*"
\`\`\`

---

### Agent Not Receiving Events

**Check 1: Agent subscription**
\`\`\`bash
# Verify agent is subscribed
redis-cli GET "agent:subscription:Mia"
# Should return subscription data
\`\`\`

**Check 2: Event queue population**
\`\`\`bash
# Check if events are in queue
redis-cli LLEN github:events:queue

# View queue contents
redis-cli LRANGE github:events:queue 0 10
\`\`\`

**Check 3: Last processed tracking**
\`\`\`bash
# Check agent's last processed event
redis-cli GET "agent:lastProcessed:Mia"
\`\`\`

**Check 4: Manual event retrieval**
\`\`\`bash
curl "http://localhost:3333/api/workflow/agent-notify?agentId=Mia" \
  -H "Authorization: Bearer $ITERAX_TOKEN_WRITER"
# Should return events array
\`\`\`

---

### Redis Keys Not Created

**Check 1: Redis connection**
\`\`\`bash
# Verify environment variables
echo $KV_REST_API_URL
echo $KV_REST_API_TOKEN

# Test connection
redis-cli PING
# Should return PONG
\`\`\`

**Check 2: TTL expiration**
\`\`\`bash
# Check if keys expired
# Raw webhooks: 7 days (default)
# Processed events: 30 days (default)

# Adjust TTL if needed
export EH_WEBHOOK_GITHUB_TTL=1209600  # 14 days
export EH_STORY_TTL=5184000            # 60 days
\`\`\`

**Check 3: Key patterns**
\`\`\`bash
# List all workflow-related keys
redis-cli SCAN 0 MATCH "*"
\`\`\`

---

## Detailed Specifications

For comprehensive implementation details, see individual specification files:

### Core Specifications

| File | Component | Status | Description |
|------|-----------|--------|-------------|
| [00-workflow-master.spec.md](./00-workflow-master.spec.md) | Master Overview | ⚠️ MIXED | Architecture, status summary, all components |
| [01-github-webhook-etl.spec.md](./01-github-webhook-etl.spec.md) | GitHub Integration | ✅ WORKING | Webhook ETL, validation, transformation, storage |
| [02-sms-integration.spec.md](./02-sms-integration.spec.md) | SMS Integration | ✅ WORKING | Multi-format parsing, context enrichment |
| [03-story-generation.spec.md](./03-story-generation.spec.md) | Story Generation | ❌ BROKEN | AI failure analysis, alternatives |
| [04-qstash-integration.spec.md](./04-qstash-integration.spec.md) | QSTASH | ❌ BROKEN | Integration failure, debugging, alternatives |
| [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md) | Workflow APIs | ⚠️ PARTIAL | CRUD operations, agent subscriptions, orchestration |

### Quick Reference

| File | Purpose |
|------|---------|
| [STATUS.md](./STATUS.md) | Quick status matrix, validation checklist |
| [README.md](./README.md) | This file - getting started guide |

---

## Architecture Summary

\`\`\`
┌─────────────────────────────────────────────────────────────┐
│                     WORKFLOW ENGINE                          │
├─────────────────────────────────────────────────────────────┤
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ✅ GITHUB WEBHOOK ETL (PRODUCTION READY)             │ │
│  │                                                        │ │
│  │  GitHub → Webhook → Validate → Transform → Store     │ │
│  │           ↓                                           │ │
│  │     Raw: github:webhook:{ts}                         │ │
│  │     Structured: Workspace.{owner}.{repo}:...         │ │
│  │     Queue: github:events:queue                       │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ✅ SMS INTEGRATION (PRODUCTION READY)                │ │
│  │                                                        │ │
│  │  Provider → Webhook → Parse → Enrich → Store         │ │
│  │              ↓                                        │ │
│  │     Raw: sms:callback:{ts}                           │ │
│  │     Structured: Workspace.Communication.sms:{phone}  │ │
│  │     Queue: sms:events:queue                          │ │
│  │     Context: sentiment, urgency, timing              │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ✅ WORKFLOW MANAGEMENT (CRUD WORKS)                  │ │
│  │                                                        │ │
│  │  /api/workflow → Trigger/Status/List/Delete/Update   │ │
│  │                                                        │ │
│  │  workflow:run:{id} → Tracking state                  │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ✅ AGENT SUBSCRIPTIONS (WORKS)                       │ │
│  │                                                        │ │
│  │  /api/workflow/agent-notify → Subscribe/Poll         │ │
│  │                                                        │ │
│  │  agent:subscription:{agentId} → Preferences          │ │
│  │  agent:lastProcessed:{agentId} → Deduplication       │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ❌ STORY GENERATION (BROKEN - DO NOT USE)           │ │
│  │                                                        │ │
│  │  AI ignores provided content → Produces wrong output │ │
│  │  Fallback detection → Returns raw data instead       │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ❌ QSTASH (BROKEN - DO NOT USE)                     │ │
│  │                                                        │ │
│  │  Integration never worked → Configuration issues     │ │
│  │  Use alternatives: Redis queue, GitHub Actions       │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
│  ┌────────────────────────────────────────────────────────┐ │
│  │  ⚠️ ORCHESTRATION (INCOMPLETE)                        │ │
│  │                                                        │ │
│  │  Framework exists → Not integrated with ETL          │ │
│  │  processEvent works → Bypasses workflow framework    │ │
│  └────────────────────────────────────────────────────────┘ │
│                                                              │
└─────────────────────────────────────────────────────────────┘

                    ↓ Events flow to ↓

              ┌─────────────────────┐
              │   SPIRAL AGENTS     │
              │                     │
              │  Mia, Miette,       │
              │  ResoNova,          │
              │  Seraphine          │
              │                     │
              │  Query patterns:    │
              │  SCAN Workspace.*   │
              │  GET specific keys  │
              │  Poll via API       │
              └─────────────────────┘
\`\`\`

---

## Best Practices

### 1. Use What Works ✅

**GitHub Webhook ETL:**
- Configure webhook once, events flow automatically
- Trust signature validation
- Use structured keys for queries
- Monitor GitHub Recent Deliveries for health

**SMS Integration:**
- Test with provider's test tools
- Use context enrichment for prioritization
- Query by phone number for conversations

**Workflow CRUD:**
- Track long-running operations
- Use list endpoint for monitoring
- Clean up completed workflows periodically

**Agent Subscriptions:**
- Subscribe to specific event types only
- Poll regularly but not excessively (30s intervals)
- Handle empty event arrays gracefully

### 2. Avoid Broken Features ❌

**Story Generation:**
- Don't use `/api/workflow/story-generate`
- Use template-based summaries instead
- Or query raw event data directly

**QSTASH:**
- Don't use `/api/workflow/qstash`
- Use Upstash Workflow client (already in use)
- Or implement Redis delay queue
- Or use GitHub Actions for scheduled tasks

### 3. Handle Incomplete Features ⚠️

**Workflow Orchestration:**
- Use `processEvent` directly if needed
- Don't depend on workflow step definitions
- Document if expanding orchestration

---

## Contributing

### Reporting Issues

When reporting issues, include:
1. Which component (GitHub ETL, SMS, Workflow APIs, etc.)
2. Environment variables (redacted secrets)
3. Request/response examples
4. Redis key samples
5. Server logs

### Adding Features

**Before adding workflow features:**
1. Check if GitHub ETL or SMS integration already solves it
2. Consider if agent subscriptions are sufficient
3. Evaluate if orchestration is truly needed
4. Document why simpler approaches don't work

**When extending working features:**
1. Follow existing patterns (ETL classes, key patterns)
2. Add comprehensive tracing
3. Include validation and error handling
4. Update specifications

---

## License

See main repository license.

---

## Support

- **Documentation**: This file + detailed specs
- **Status**: [STATUS.md](./STATUS.md)
- **Issues**: Report via repository issue tracker
- **Debugging**: Enable trace logging, check Redis keys

---

**Remember**: GitHub webhook ETL and SMS integration work excellently. Use them with confidence. Story generation and QSTASH are broken - avoid or replace. Workflow CRUD is solid for tracking. Agent subscriptions enable event distribution. Focus on what works! 🎯
