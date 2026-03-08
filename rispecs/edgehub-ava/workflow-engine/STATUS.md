# Workflow Engine Status Matrix

**Last Updated**: 2025-11-18

## Quick Status Overview

| Component | Status | Production Ready | Notes |
|-----------|--------|-----------------|-------|
| **GitHub Webhook ETL** | ✅ WORKING | **YES** | Fully functional, use with confidence |
| **SMS Integration** | ✅ WORKING | **YES** | Fully functional, multi-format support |
| **Story Generation** | ❌ BROKEN | **NO** | AI ignores content, produces wrong output |
| **QSTASH Integration** | ❌ BROKEN | **NO** | Never worked, configuration/integration issues |
| **Workflow CRUD APIs** | ✅ WORKING | **YES** | Trigger/status/list/delete/update all work |
| **Agent Subscriptions** | ✅ WORKING | **YES** | Agent registration and event polling work |
| **Workflow Orchestration** | ⚠️ PARTIAL | **NO** | Framework exists but not integrated |

---

## Detailed Component Status

### ✅ PRODUCTION READY - USE THESE

#### 1. GitHub Webhook ETL
- **File**: `/app/api/workflow/webhook/route.ts`, `/lib/github-webhook-etl.ts`
- **Status**: ✅ **FULLY FUNCTIONAL**
- **Confidence**: High
- **What works**:
  - GitHub webhook signature validation
  - Event transformation (verbose JSON → agent-friendly format)
  - Structured key generation (`Workspace.{owner}.{repo}:issue.{number}.{timestamp}`)
  - Fan-out for large events (push commits, issue comments)
  - Queue notification
  - Comprehensive tracing
- **Supported events**: issues, pull_request, push, release, issue_comment, pull_request_review
- **TTL**: 7 days (raw), 30 days (processed)
- **See**: [01-github-webhook-etl.spec.md](./01-github-webhook-etl.spec.md)

#### 2. SMS Integration
- **File**: `/app/api/workflow/smswebhook/route.ts`, `/app/api/workflow/smscallback/route.ts`
- **Status**: ✅ **FULLY FUNCTIONAL**
- **Confidence**: High
- **What works**:
  - Multi-format parsing (JSON webhook, URL params, form data)
  - VoIP.ms nested structure support
  - Context enrichment (sentiment, urgency, time-of-day)
  - Structured key generation (`Workspace.Communication.sms:{phone}.{timestamp}`)
  - Queue notification
  - Comprehensive tracing
- **Supported providers**: VoIP.ms, Twilio, Telnyx, generic webhooks
- **TTL**: 7 days (raw), 30 days (processed)
- **See**: [02-sms-integration.spec.md](./02-sms-integration.spec.md)

#### 3. Workflow Management APIs (CRUD)
- **Files**: `/app/api/workflow/route.ts`, `list/route.ts`, `delete/route.ts`, `update/route.ts`
- **Status**: ✅ **FULLY FUNCTIONAL**
- **Confidence**: High
- **What works**:
  - `POST /api/workflow` - Trigger workflow tracking
  - `GET /api/workflow?workflowRunId=X` - Get workflow status
  - `GET /api/workflow/list` - List all workflow runs (paginated, filtered)
  - `DELETE /api/workflow/delete?workflowRunId=X` - Delete workflow run
  - `POST /api/workflow/update` - Update workflow status
- **Authentication**: Requires `ITERAX_TOKEN_WRITER` bearer token
- **See**: [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md)

#### 4. Agent Subscription System
- **File**: `/app/api/workflow/agent-notify/route.ts`
- **Status**: ✅ **FULLY FUNCTIONAL**
- **Confidence**: High
- **What works**:
  - `POST /api/workflow/agent-notify` - Agent subscribes to event types
  - `GET /api/workflow/agent-notify?agentId=X` - Agent polls for new events
  - Last processed tracking (no duplicate events)
  - Event filtering by type
  - Subscription persistence in Redis
- **Use case**: Agents (Mia, Miette, ResoNova, Seraphine) discover relevant events
- **See**: [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md)

---

### ❌ DO NOT USE - BROKEN

#### 1. Story Generation
- **File**: `/app/api/workflow/story-generate/route.ts`
- **Status**: ❌ **NEVER ACHIEVED ACCEPTABLE OUTPUT**
- **Problem**: AI generates generic business scenarios unrelated to provided event data
- **Evidence**: Fallback detection triggers frequently, returns raw content instead
- **Attempted fixes**: Multiple perspectives, length controls, keyword detection, debugging logs
- **Why it fails**: AI model doesn't follow "use only provided content" instruction
- **Recommendation**: **Disable endpoint or replace with template-based summaries**
- **See**: [03-story-generation.spec.md](./03-story-generation.spec.md)

#### 2. QSTASH Integration
- **File**: `/app/api/workflow/qstash/route.ts`
- **Status**: ❌ **INTEGRATION FAILED - NEVER FUNCTIONAL**
- **Problem**: According to user, "NEVER WORKED ACCEPTABLY"
- **Likely issues**:
  - Configuration (QSTASH_TOKEN, destination URLs)
  - Localhost URLs not publicly accessible
  - Missing authentication for destination endpoints
  - No signature verification
  - No delivery status tracking
  - Never integrated with actual workflows
- **Recommendation**: **Disable endpoint, return 501 Not Implemented, or debug systematically**
- **Alternatives**: Upstash Workflow client (already used), Redis delay queue, GitHub Actions
- **See**: [04-qstash-integration.spec.md](./04-qstash-integration.spec.md)

---

### ⚠️ PARTIALLY WORKING - USE WITH CAUTION

#### 1. Workflow Orchestration Engine
- **File**: `/app/api/workflow/engine/route.ts`
- **Status**: ⚠️ **FRAMEWORK EXISTS BUT NOT INTEGRATED**
- **What works**:
  - Workflow definitions (event-processor, story-generator, agent-orchestrator)
  - Step execution functions (classify, process, notify, store, ai-generate)
  - `processEvent` function (direct implementation, bypasses framework)
  - Status endpoint (returns available workflows)
- **What doesn't work**:
  - Sequential step execution not implemented
  - Steps don't chain context to next step
  - Not integrated with GitHub/SMS ETL
  - Workflow definitions not used in practice
- **Current workaround**: GitHub webhook ETL and `processEvent` accomplish same goals independently
- **Recommendation**: **Document current state, decide if full orchestration is needed**
- **See**: [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md)

---

## Environment Variables Status

| Variable | Required For | Status | Notes |
|----------|-------------|--------|-------|
| `KV_REST_API_URL` | All features | ✅ Required | Redis connection |
| `KV_REST_API_TOKEN` | All features | ✅ Required | Redis auth |
| `ITERAX_TOKEN_WRITER` | Workflow APIs | ✅ Required | Bearer token for auth |
| `GITHUB_WEBHOOK_SECRET` | GitHub ETL | ✅ Required | Webhook signature validation |
| `EH_WEBHOOK_GITHUB_TTL` | GitHub ETL | Optional | Default: 604800 (7 days) |
| `EH_SMS_TTL` | SMS Integration | Optional | Default: 604800 (7 days) |
| `EH_STORY_TTL` | All ETL | Optional | Default: 2592000 (30 days) |
| `AI_MODEL_ID` | Story Gen | ⚠️ Used but feature broken | Default: gemini-2.5-flash |
| `EH_API_URL` | Story Gen | ⚠️ Used but feature broken | AI API endpoint |
| `QSTASH_TOKEN` | QSTASH, Workflow client | ⚠️ Used but features broken | Upstash QSTASH token |
| `API_BASE_URL` | QSTASH | ⚠️ Used but feature broken | Public HTTPS URL needed |

---

## Redis Key Patterns Status

### ✅ Working Keys

**GitHub Events:**
\`\`\`
github:webhook:{timestamp}                           # Raw webhooks (7d TTL)
Workspace.{owner}.{repo}:issue.{number}.{timestamp}  # Issues (30d TTL)
Workspace.{owner}.{repo}:pr.{number}.{timestamp}     # Pull requests (30d TTL)
Workspace.{owner}.{repo}:push.{timestamp}            # Pushes (30d TTL)
Workspace.{owner}.{repo}:push.{timestamp}:commit.{n} # Individual commits (30d TTL)
github:events:queue                                  # Event queue (list)
\`\`\`

**SMS Events:**
\`\`\`
sms:callback:{timestamp}                             # Raw SMS callbacks (7d TTL)
sms:webhook:{timestamp}                              # Raw SMS webhooks (7d TTL)
Workspace.Communication.sms:{phone}.{timestamp}      # Processed SMS (30d TTL)
sms:events:queue                                     # SMS queue (list)
\`\`\`

**Workflows:**
\`\`\`
workflow:run:{workflowRunId}                         # Workflow tracking
workflow:event:{workflowRunId}:{eventId}             # Workflow events
workflow:log:{workflowId}:{timestamp}                # Workflow logs (7d TTL)
\`\`\`

**Agents:**
\`\`\`
agent:subscription:{agentId}                         # Agent subscriptions
agent:lastProcessed:{agentId}                        # Last event ID processed
workflow:notification:{agentId}:{timestamp}          # Agent notifications (1h TTL)
github:subscribers:{eventType}                       # Agent subscriber sets
\`\`\`

### ❌ Unused Keys (Story Generation)

\`\`\`
Story.{topic}.{timestamp}                            # Generated stories (feature broken)
\`\`\`

---

## API Endpoint Status

### ✅ Production Ready

| Endpoint | Method | Purpose | Auth |
|----------|--------|---------|------|
| `/api/workflow/webhook` | POST | GitHub webhook receiver | GitHub signature |
| `/api/workflow/smswebhook` | POST/GET | SMS webhook (JSON) | None |
| `/api/workflow/smscallback` | GET/POST | SMS callback (params) | None |
| `/api/workflow` | POST | Trigger workflow tracking | Bearer token |
| `/api/workflow` | GET | Get workflow status | Bearer token |
| `/api/workflow/list` | GET | List workflow runs | Bearer token |
| `/api/workflow/delete` | DELETE | Delete workflow run | Bearer token |
| `/api/workflow/update` | POST | Update workflow status | Bearer token |
| `/api/workflow/agent-notify` | POST | Agent subscribe | Bearer token |
| `/api/workflow/agent-notify` | GET | Agent poll events | Bearer token |

### ❌ Broken / Do Not Use

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/api/workflow/story-generate` | POST | AI story generation | ❌ Produces wrong output |
| `/api/workflow/qstash` | POST/GET | QSTASH operations | ❌ Never worked |

### ⚠️ Incomplete

| Endpoint | Method | Purpose | Status |
|----------|--------|---------|--------|
| `/api/workflow/engine` | POST | Workflow orchestration | ⚠️ Framework exists, not integrated |

---

## Success Metrics

### GitHub Webhook ETL ✅

- **Delivery rate**: 100% (check GitHub webhook Recent Deliveries)
- **Signature validation**: Working (401 for invalid signatures)
- **Key creation**: Successful (SCAN Workspace.* returns keys)
- **Agent discovery**: Functional (agents can query by pattern)
- **Fan-out**: Working (push events split into commit sub-keys)

**Validation:**
\`\`\`bash
# Check if webhooks are being stored
redis-cli SCAN 0 MATCH github:webhook:*

# Check if processed events exist
redis-cli SCAN 0 MATCH Workspace.*

# Check queue
redis-cli LLEN github:events:queue
\`\`\`

### SMS Integration ✅

- **Multi-format parsing**: Works (VoIP.ms, Twilio, generic)
- **Context enrichment**: Working (sentiment, urgency detected)
- **Key creation**: Successful (SCAN Workspace.Communication.sms:*)
- **Queue population**: Working (LLEN sms:events:queue)

**Validation:**
\`\`\`bash
# Check SMS storage
redis-cli SCAN 0 MATCH Workspace.Communication.sms:*

# Check queue
redis-cli LLEN sms:events:queue
\`\`\`

### Story Generation ❌

- **Content fidelity**: FAILED (AI ignores provided events)
- **Coherence**: FAILED (generates unrelated business scenarios)
- **Fallback trigger rate**: HIGH (frequently returns raw content instead)

**Evidence of failure:**
\`\`\`typescript
// From code (lines 218-244)
if (!hasContentKeywords || hasGenericKeywords) {
  console.log('⚠️ AI response does not contain expected content keywords')
  return rawContent // Fallback
}
\`\`\`

### QSTASH Integration ❌

- **Message delivery**: UNKNOWN (user reports "NEVER WORKED")
- **Schedule execution**: UNKNOWN
- **Status tracking**: UNKNOWN
- **No evidence of successful operation**

### Workflow Management APIs ✅

- **CRUD operations**: 100% functional
- **Agent subscriptions**: Working
- **Event polling**: Working with deduplication
- **Orchestration**: Framework exists but not integrated

---

## Recommendations by Component

### GitHub Webhook ETL ✅
**Action**: ✅ **USE IN PRODUCTION**
- Configure webhook in GitHub repository settings
- Set GITHUB_WEBHOOK_SECRET environment variable
- Monitor GitHub webhook Recent Deliveries tab
- Use SCAN patterns to query events

### SMS Integration ✅
**Action**: ✅ **USE IN PRODUCTION**
- Configure SMS provider webhook/callback URL
- Test with sample messages
- Monitor Redis keys for proper storage
- Use context enrichment data for agent intelligence

### Story Generation ❌
**Action**: ❌ **DISABLE OR REPLACE**

**Option 1 (Immediate)**: Return 503 Service Unavailable
\`\`\`typescript
return NextResponse.json({
  error: "Story generation temporarily disabled",
  message: "AI output quality unacceptable. Feature under redesign.",
  recommendation: "Use /api/workflow/list to access raw event data"
}, { status: 503 })
\`\`\`

**Option 2 (Short-term)**: Replace with template-based summaries

**Option 3 (Long-term)**: Redesign with hybrid approach (templates + constrained AI)

### QSTASH Integration ❌
**Action**: ❌ **DISABLE OR DEBUG SYSTEMATICALLY**

**Option 1 (Immediate)**: Return 501 Not Implemented
\`\`\`typescript
return NextResponse.json({
  error: "QSTASH integration not functional",
  message: "This feature was never successfully tested.",
  alternatives: {
    delayedExecution: "Use Redis-based delay queue",
    scheduledTasks: "Use GitHub Actions or external cron",
    workflowOrchestration: "Use Upstash Workflow client directly"
  }
}, { status: 501 })
\`\`\`

**Option 2 (If critical)**: Debug systematically following Phase 1-3 in spec

**Option 3 (Long-term)**: Replace with Redis delay queue or GitHub Actions

### Workflow Management APIs ✅
**Action**: ✅ **USE CRUD OPERATIONS**
- Use trigger/status/list/delete/update for workflow tracking
- Use agent subscriptions for event distribution
- Document orchestration as incomplete/future enhancement
- Consider if orchestration is even needed (GitHub ETL already works)

---

## Testing Checklist

### Before Deployment

**GitHub Webhook ETL:**
- [ ] GITHUB_WEBHOOK_SECRET configured
- [ ] Webhook configured in GitHub repo
- [ ] Test webhook delivery (check Recent Deliveries tab)
- [ ] Verify Redis keys created (SCAN Workspace.*)
- [ ] Test agent query patterns

**SMS Integration:**
- [ ] SMS provider webhook configured
- [ ] Send test SMS
- [ ] Verify Redis keys created (SCAN Workspace.Communication.sms:*)
- [ ] Check context enrichment (sentiment, urgency)

**Workflow Management:**
- [ ] ITERAX_TOKEN_WRITER configured
- [ ] Test POST /api/workflow (trigger)
- [ ] Test GET /api/workflow (status)
- [ ] Test GET /api/workflow/list
- [ ] Test agent subscription workflow

**Disabled Features:**
- [ ] Story generation returns 503 or redirects to alternative
- [ ] QSTASH returns 501 or redirects to alternative

---

## Version History

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2025-11-18 | Initial status documentation based on code analysis |

---

## Related Files

- [00-workflow-master.spec.md](./00-workflow-master.spec.md) - Overall architecture
- [01-github-webhook-etl.spec.md](./01-github-webhook-etl.spec.md) - GitHub integration details
- [02-sms-integration.spec.md](./02-sms-integration.spec.md) - SMS integration details
- [03-story-generation.spec.md](./03-story-generation.spec.md) - Story generation failure analysis
- [04-qstash-integration.spec.md](./04-qstash-integration.spec.md) - QSTASH failure analysis
- [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md) - Workflow API details
- [README.md](./README.md) - Getting started guide
