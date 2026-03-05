# QSTASH Integration Specification

**Status**: ❌ INTEGRATION FAILED - NEVER FUNCTIONAL
**Version**: 1.0
**Last Updated**: 2025-11-18
**Implementation**: `/app/api/workflow/qstash/route.ts`

---

## Desired Outcome Definition (Intended, Not Achieved)

### What Users Wanted to Create

Users wanted to create **reliable message queue and scheduling system** that:
- Enables delayed workflow execution (e.g., "process this in 5 minutes")
- Supports cron-based scheduled tasks (e.g., "generate daily summary at 9 AM")
- Provides guaranteed message delivery with retries
- Orchestrates multi-step workflows with time delays
- Integrates with Upstash QSTASH service

### Intended Success Criteria (Not Met)

A successful QSTASH integration would:
1. ❌ **Message delivery** - Published messages reach destination endpoints
2. ❌ **Schedule execution** - Cron jobs trigger at specified times
3. ❌ **Retry logic** - Failed messages automatically retry
4. ❌ **Status tracking** - Can query message/schedule status
5. ❌ **Workflow orchestration** - Delayed steps execute in sequence

**Reality: According to user, "NEVER WORKED ACCEPTABLY." None of these criteria achieved.**

---

## What Was Implemented (Code Exists, Doesn't Work)

### Endpoints That Exist

#### POST /api/workflow/qstash (Multiple Actions)

**1. Publish (Immediate or Delayed Message)**
\`\`\`http
POST /api/workflow/qstash
Content-Type: application/json

{
  "action": "publish",
  "destination": "https://your-domain.com/api/workflow/engine",
  "body": {"eventId": "example:event:123", "action": "process"},
  "delay": 300  // Optional: delay in seconds (5 minutes)
}
\`\`\`

**Intended Response:**
\`\`\`json
{
  "action": "publish",
  "messageId": "msg_abc123xyz",
  "destination": "https://your-domain.com/api/workflow/engine",
  "delayed": true,
  "timestamp": "2025-11-18T14:30:42Z"
}
\`\`\`

**2. Schedule (Cron-Based Recurring)**
\`\`\`http
POST /api/workflow/qstash
Content-Type: application/json

{
  "action": "schedule",
  "destination": "https://your-domain.com/api/workflow/story-generate",
  "cron": "0 9 * * *",  // Daily at 9 AM
  "body": {"topic": "daily-summary", "perspective": "unified"}
}
\`\`\`

**Intended Response:**
\`\`\`json
{
  "action": "schedule",
  "scheduleId": "sched_def456",
  "destination": "https://your-domain.com/api/workflow/story-generate",
  "cron": "0 9 * * *",
  "timestamp": "2025-11-18T14:30:42Z"
}
\`\`\`

**3. Batch (Multiple Messages)**
\`\`\`http
POST /api/workflow/qstash
Content-Type: application/json

{
  "action": "batch",
  "messages": [
    {
      "destination": "https://your-domain.com/api/workflow/notify",
      "body": {"agent": "Mia", "event": "issue.opened"}
    },
    {
      "destination": "https://your-domain.com/api/workflow/notify",
      "body": {"agent": "Miette", "event": "pr.merged"},
      "delay": 60
    }
  ]
}
\`\`\`

**Intended Response:**
\`\`\`json
{
  "action": "batch",
  "messageIds": ["msg_1", "msg_2"],
  "count": 2,
  "timestamp": "2025-11-18T14:30:42Z"
}
\`\`\`

**4. Status (Configuration Info)**
\`\`\`http
POST /api/workflow/qstash
Content-Type: application/json

{
  "action": "status"
}
\`\`\`

**Intended Response:**
\`\`\`json
{
  "qstash": {
    "configured": true,
    "baseUrl": "https://qstash.upstash.io/v2",
    "defaultDestination": "http://localhost:3333"
  },
  "workflows": {
    "storyGeneration": "http://localhost:3333/api/workflow/story-generate",
    "agentNotification": "http://localhost:3333/api/workflow/agent-notify",
    "eventProcessing": "http://localhost:3333/api/workflow/engine"
  },
  "examples": { /* ... */ },
  "timestamp": "2025-11-18T14:30:42Z"
}
\`\`\`

#### GET /api/workflow/qstash (Info)

Returns capability documentation and usage examples.

### Implementation Details

**QSTASH Client Wrapper:**
\`\`\`typescript
const QSTASH_CONFIG = {
  baseUrl: 'https://qstash.upstash.io/v2',
  token: process.env.QSTASH_TOKEN,
  defaultDestination: process.env.API_BASE_URL || 'http://localhost:3333'
}

async function qstashRequest(endpoint: string, options: RequestInit) {
  const response = await fetch(`${QSTASH_CONFIG.baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${QSTASH_CONFIG.token}`,
      'Content-Type': 'application/json',
      ...options.headers
    }
  })

  if (!response.ok) {
    const error = await response.text()
    throw new Error(`QStash API error: ${response.status} - ${error}`)
  }

  return response.json()
}
\`\`\`

**Publish Implementation:**
\`\`\`typescript
case 'publish':
  const publishEndpoint = delay
    ? `/publish/${destination}?delay=${delay}s`
    : `/publish/${destination}`

  const result = await qstashRequest(publishEndpoint, {
    method: 'POST',
    body: JSON.stringify(messageBody)
  })

  return NextResponse.json({
    action: 'publish',
    messageId: result.messageId,
    destination,
    delayed: !!delay,
    timestamp: new Date().toISOString()
  })
\`\`\`

**Schedule Implementation:**
\`\`\`typescript
case 'schedule':
  const scheduleResult = await qstashRequest(`/schedules/${destination}`, {
    method: 'POST',
    headers: {
      'Upstash-Cron': cron
    },
    body: JSON.stringify(messageBody)
  })

  return NextResponse.json({
    action: 'schedule',
    scheduleId: scheduleResult.scheduleId,
    destination,
    cron,
    timestamp: new Date().toISOString()
  })
\`\`\`

**Batch Implementation:**
\`\`\`typescript
case 'batch':
  const batchMessages = messages.map(msg => ({
    destination: msg.destination,
    body: JSON.stringify(msg.body),
    ...(msg.delay && { delay: `${msg.delay}s` })
  }))

  const batchResult = await qstashRequest('/batch', {
    method: 'POST',
    body: JSON.stringify(batchMessages)
  })

  return NextResponse.json({
    action: 'batch',
    messageIds: batchResult,
    count: messages.length,
    timestamp: new Date().toISOString()
  })
\`\`\`

---

## Why This Implementation Failed

### Unknown Root Cause

**User states:** "NEVER WORKED ACCEPTABLY"

**Possible failure points:**

#### 1. Configuration Issues

**QSTASH_TOKEN not set or invalid:**
\`\`\`typescript
if (!QSTASH_CONFIG.token) {
  return NextResponse.json(
    { error: 'QStash token not configured' },
    { status: 500 }
  )
}
\`\`\`

- Token may be missing from environment variables
- Token may have expired
- Token may have wrong permissions (read-only vs. publish)

**Destination URLs unreachable:**
\`\`\`typescript
defaultDestination: process.env.API_BASE_URL || 'http://localhost:3333'
\`\`\`

- `localhost:3333` won't work from QSTASH servers (not publicly accessible)
- `API_BASE_URL` may be set to internal/private URL
- Destination endpoints may require authentication QSTASH can't provide

**Example:**
\`\`\`
QSTASH tries to POST to: http://localhost:3333/api/workflow/engine
↓
localhost from QSTASH's perspective = QSTASH's own server, not your app
↓
Connection refused / 404 / timeout
↓
Message never delivered
\`\`\`

#### 2. Endpoint Authentication

**Destination endpoints require bearer token:**
\`\`\`typescript
// From workflow/engine/route.ts, workflow/update/route.ts, etc.
function validateWriterToken(request: Request): boolean {
  const authHeader = request.headers.get("Authorization")
  const token = authHeader.substring(7)
  return token === process.env.ITERAX_TOKEN_WRITER
}
\`\`\`

**QSTASH can send custom headers, but may not be configured:**
\`\`\`typescript
// Would need to pass headers in QSTASH request:
await qstashRequest('/publish/...', {
  method: 'POST',
  headers: {
    'Authorization': `Bearer ${process.env.ITERAX_TOKEN_WRITER}` // NOT IMPLEMENTED
  },
  body: JSON.stringify(messageBody)
})
\`\`\`

**If destination endpoint returns 401, QSTASH marks message as failed.**

#### 3. QSTASH Signature Verification

**QSTASH signs requests for security:**
- Sends `Upstash-Signature` header
- Destination endpoint should verify signature
- Our endpoints don't verify QSTASH signatures

**Result:** Endpoints may accept QSTASH messages but can't verify they're authentic.

#### 4. Error Handling / Debugging Gaps

**No logging of QSTASH responses:**
\`\`\`typescript
const result = await qstashRequest(publishEndpoint, { ... })
// Returns result.messageId, but no logging of:
// - Whether QSTASH accepted message
// - When message will be delivered
// - How to check delivery status
\`\`\`

**No webhook receiver for QSTASH callbacks:**
- QSTASH can send delivery status webhooks
- We don't have endpoint to receive them
- Can't track whether messages actually delivered

**No message status queries:**
- QSTASH provides `/v2/messages/{messageId}` endpoint
- We don't query it to check delivery
- No way to debug failed deliveries

#### 5. Workflow Orchestration Never Connected

**QSTASH integration exists in isolation:**
- Workflow engine (`/api/workflow/engine`) doesn't call QSTASH
- Story generation doesn't use QSTASH scheduling
- Agent notification doesn't use QSTASH for async delivery

**Example disconnect:**
\`\`\`typescript
// In workflow/engine/route.ts
case 'start':
  const workflowId = `wfr_${workflowType}_${Date.now()}`

  // Stores workflow in Redis
  await redis.set(`workflow:run:${workflowId}`, ...)

  // BUT: Doesn't schedule actual execution via QSTASH
  // Should do:
  // await qstashPublish({
  //   destination: `/api/workflow/engine`,
  //   body: { action: 'execute', workflowId },
  //   delay: 0
  // })
\`\`\`

**Result:** QSTASH endpoint works in isolation but isn't integrated into actual workflows.

---

## What's Missing for This to Work

### 1. Public Endpoint Configuration

**QSTASH needs publicly accessible URLs:**

\`\`\`bash
# Must be public HTTPS URL
API_BASE_URL=https://your-actual-domain.com

# NOT localhost:
# API_BASE_URL=http://localhost:3333  ❌
\`\`\`

**Or use QSTASH URL signing for localhost (development):**
- QSTASH can tunnel to localhost via ngrok-style integration
- Requires QSTASH CLI setup

### 2. Destination Endpoint Authentication

**Pass bearer token to destination:**

\`\`\`typescript
case 'publish':
  const result = await qstashRequest(publishEndpoint, {
    method: 'POST',
    headers: {
      // Add authorization for destination endpoint
      'Upstash-Forward-Authorization': `Bearer ${process.env.ITERAX_TOKEN_WRITER}`
    },
    body: JSON.stringify(messageBody)
  })
\`\`\`

QSTASH forwards `Upstash-Forward-*` headers to destination as regular headers.

### 3. QSTASH Signature Verification

**Create webhook endpoint to receive QSTASH messages:**

\`\`\`typescript
// /app/api/workflow/qstash-receiver/route.ts
import { verifySignature } from "@upstash/qstash"

export async function POST(request: Request) {
  const signature = request.headers.get("Upstash-Signature")
  const body = await request.text()

  // Verify message came from QSTASH
  const isValid = await verifySignature({
    signature,
    body,
    signingKey: process.env.QSTASH_SIGNING_KEY
  })

  if (!isValid) {
    return new Response("Invalid signature", { status: 401 })
  }

  // Process message
  const data = JSON.parse(body)
  // ... handle workflow execution ...

  return new Response("OK", { status: 200 })
}
\`\`\`

**Configure QSTASH to send to this receiver:**
\`\`\`typescript
const result = await qstashRequest('/publish/https://your-domain.com/api/workflow/qstash-receiver', {
  method: 'POST',
  body: JSON.stringify(workflowData)
})
\`\`\`

### 4. Delivery Status Webhooks

**Create callback endpoint for QSTASH delivery status:**

\`\`\`typescript
// /app/api/workflow/qstash-callback/route.ts
export async function POST(request: Request) {
  const event = await request.json()

  // event structure:
  // {
  //   messageId: "msg_abc123",
  //   status: "delivered" | "failed",
  //   response: { /* destination's response */ }
  // }

  // Log or store delivery status
  await redis.set(`qstash:status:${event.messageId}`, {
    status: event.status,
    response: event.response,
    timestamp: new Date().toISOString()
  })

  return new Response("OK", { status: 200 })
}
\`\`\`

**Configure QSTASH to send callbacks:**
\`\`\`typescript
const result = await qstashRequest('/publish/https://destination.com/endpoint', {
  method: 'POST',
  headers: {
    'Upstash-Callback': 'https://your-domain.com/api/workflow/qstash-callback'
  },
  body: JSON.stringify(messageBody)
})
\`\`\`

### 5. Integration with Workflow Engine

**Actually use QSTASH for async execution:**

\`\`\`typescript
// In /app/api/workflow/engine/route.ts
case 'start':
  const workflowId = `wfr_${workflowType}_${Date.now()}`

  // Store workflow definition
  await redis.set(`workflow:run:${workflowId}`, {
    workflowId,
    type: workflowType,
    status: 'scheduled',
    startedAt: new Date().toISOString(),
    definition: workflow
  })

  // Schedule execution via QSTASH
  const qstashResult = await fetch(`${process.env.API_BASE_URL}/api/workflow/qstash`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': `Bearer ${process.env.ITERAX_TOKEN_WRITER}`
    },
    body: JSON.stringify({
      action: 'publish',
      destination: `${process.env.API_BASE_URL}/api/workflow/qstash-receiver`,
      body: {
        action: 'execute-workflow',
        workflowId
      },
      delay: 0 // Immediate, or set delay for scheduled start
    })
  })

  return NextResponse.json({
    workflowId,
    status: 'scheduled',
    qstashMessageId: qstashResult.messageId
  })
\`\`\`

### 6. Error Handling and Observability

**Log QSTASH interactions:**

\`\`\`typescript
async function qstashRequest(endpoint: string, options: RequestInit) {
  console.log('🔄 QSTASH Request:', {
    endpoint: `${QSTASH_CONFIG.baseUrl}${endpoint}`,
    method: options.method,
    headers: options.headers,
    bodyPreview: options.body?.substring(0, 200)
  })

  const response = await fetch(`${QSTASH_CONFIG.baseUrl}${endpoint}`, {
    ...options,
    headers: {
      'Authorization': `Bearer ${QSTASH_CONFIG.token}`,
      'Content-Type': 'application/json',
      ...options.headers
    }
  })

  if (!response.ok) {
    const error = await response.text()
    console.error('❌ QSTASH Error:', {
      status: response.status,
      error,
      endpoint
    })
    throw new Error(`QStash API error: ${response.status} - ${error}`)
  }

  const result = await response.json()
  console.log('✅ QSTASH Success:', {
    result,
    endpoint
  })

  return result
}
\`\`\`

**Query message status:**

\`\`\`typescript
// Add to GET /api/workflow/qstash
case 'message-status':
  const messageId = searchParams.get('messageId')

  const status = await qstashRequest(`/v2/messages/${messageId}`, {
    method: 'GET'
  })

  return NextResponse.json({
    messageId,
    status,
    timestamp: new Date().toISOString()
  })
\`\`\`

---

## Testing Strategy (If Attempting to Fix)

### Phase 1: Basic Connectivity

\`\`\`bash
# 1. Verify QSTASH_TOKEN is valid
curl https://qstash.upstash.io/v2/topics \
  -H "Authorization: Bearer $QSTASH_TOKEN"
# Should return 200 OK

# 2. Test simple publish to public endpoint (e.g., webhook.site)
# Get test URL from webhook.site
curl https://qstash.upstash.io/v2/publish/https://webhook.site/YOUR-UNIQUE-ID \
  -H "Authorization: Bearer $QSTASH_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"test": "hello from qstash"}'
# Check webhook.site - should receive POST

# 3. If step 2 works, QSTASH itself is functional
\`\`\`

### Phase 2: Local Development Setup

\`\`\`bash
# Use ngrok or similar to expose localhost
ngrok http 3333
# Returns: https://abc123.ngrok.io

# Update environment
API_BASE_URL=https://abc123.ngrok.io

# Test QSTASH → localhost
curl https://qstash.upstash.io/v2/publish/https://abc123.ngrok.io/api/workflow/qstash-receiver \
  -H "Authorization: Bearer $QSTASH_TOKEN" \
  -H "Content-Type: application/json" \
  -d '{"action": "test"}'
# Check server logs - should receive POST
\`\`\`

### Phase 3: End-to-End Integration

\`\`\`typescript
// Test script
async function testQSTASH() {
  // 1. Trigger workflow via QSTASH
  const response = await fetch('http://localhost:3333/api/workflow/qstash', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      action: 'publish',
      destination: `${process.env.API_BASE_URL}/api/workflow/qstash-receiver`,
      body: { test: 'workflow-execution' }
    })
  })

  const { messageId } = await response.json()
  console.log('Message sent:', messageId)

  // 2. Wait for delivery (check logs or status endpoint)
  await new Promise(resolve => setTimeout(resolve, 5000))

  // 3. Verify message was processed
  // Check Redis for workflow:run:* or logs
}
\`\`\`

---

## Alternative Approaches

### Option 1: Abandon QSTASH, Use Redis-Based Delay Queue

**Implement simple delay queue with Redis:**

\`\`\`typescript
// Publish delayed message
async function publishDelayed(destination: string, body: any, delaySeconds: number) {
  const executeAt = Date.now() + (delaySeconds * 1000)
  const messageId = `delayed:${executeAt}:${Date.now()}`

  await redis.zadd('delayed:messages', {
    score: executeAt,
    member: JSON.stringify({
      messageId,
      destination,
      body,
      executeAt
    })
  })

  return messageId
}

// Background worker (cron job every minute)
async function processDelayedMessages() {
  const now = Date.now()

  // Get messages due for execution
  const dueMessages = await redis.zrangebyscore('delayed:messages', 0, now)

  for (const msg of dueMessages) {
    const { destination, body } = JSON.parse(msg)

    // Execute
    await fetch(destination, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    })

    // Remove from queue
    await redis.zrem('delayed:messages', msg)
  }
}
\`\`\`

**Pros:**
- ✅ No external dependencies
- ✅ Uses existing Redis
- ✅ Simple to debug

**Cons:**
- ❌ No retry logic (must implement)
- ❌ Requires background worker
- ❌ Not as robust as QSTASH

### Option 2: Use Upstash Workflow Client Directly

**Already imported in `/app/api/workflow/route.ts`:**

\`\`\`typescript
import { Client } from "@upstash/workflow"

const workflowClient = new Client({
  token: process.env.QSTASH_TOKEN || "",
})
\`\`\`

**This is Upstash Workflow, not QSTASH directly:**
- Higher-level abstraction
- Built on QSTASH
- Designed for multi-step workflows

**Current usage:**
\`\`\`typescript
const result = await workflowClient.trigger({
  url,
  body: workflowBody,
  headers,
  workflowRunId,
  retries: 3,
})
\`\`\`

**This may be working** - distinct from `/api/workflow/qstash` endpoint failure.

### Option 3: Use GitHub Actions for Scheduled Tasks

**For cron-based workflows:**

\`\`\`yaml
# .github/workflows/daily-story.yml
name: Daily Story Generation
on:
  schedule:
    - cron: '0 9 * * *'  # 9 AM daily

jobs:
  generate-story:
    runs-on: ubuntu-latest
    steps:
      - name: Trigger story generation
        run: |
          curl -X POST https://your-domain.com/api/workflow/story-generate \
            -H "Authorization: Bearer ${{ secrets.ITERAX_TOKEN_WRITER }}" \
            -H "Content-Type: application/json" \
            -d '{"topic": "daily-summary", "perspective": "unified"}'
\`\`\`

**Pros:**
- ✅ Free (within GitHub limits)
- ✅ Reliable cron execution
- ✅ No additional infrastructure

**Cons:**
- ❌ Only for scheduled tasks (not delayed)
- ❌ Coupled to GitHub
- ❌ 5-minute minimum interval

---

## Recommended Path Forward

### Short-Term: Document Failure, Disable Endpoint

\`\`\`typescript
export async function POST(request: NextRequest) {
  return NextResponse.json(
    {
      error: "QSTASH integration not functional",
      message: "This feature was never successfully tested. Use alternative scheduling methods.",
      alternatives: {
        delayedExecution: "Implement Redis-based delay queue (see 04-qstash-integration.spec.md)",
        scheduledTasks: "Use GitHub Actions or external cron service",
        workflowOrchestration: "Use Upstash Workflow client directly (already in use)"
      }
    },
    { status: 501 } // Not Implemented
  )
}
\`\`\`

### Long-Term: Fix or Replace

**If QSTASH is critical:**
1. **Debug configuration** (Phases 1-3 above)
2. **Implement signature verification**
3. **Add delivery webhooks**
4. **Integrate with workflow engine**
5. **Test end-to-end**

**If QSTASH is optional:**
1. **Abandon QSTASH endpoint**
2. **Use Upstash Workflow client** (already working?)
3. **Implement Redis delay queue** for simple cases
4. **Use GitHub Actions** for scheduled tasks

---

## Related Specifications

- [00-workflow-master.spec.md](./00-workflow-master.spec.md) - Overall workflow engine
- [03-story-generation.spec.md](./03-story-generation.spec.md) - Another failure case
- [05-workflow-management-api.spec.md](./05-workflow-management-api.spec.md) - Working workflow APIs

---

## Conclusion

The QSTASH integration **never achieved working state**, likely due to:
- ❌ Configuration issues (token, destination URLs)
- ❌ Missing authentication for destination endpoints
- ❌ Lack of signature verification
- ❌ No delivery status tracking
- ❌ Not integrated with actual workflows
- ❌ Insufficient testing/debugging

**Current state:** Endpoint exists with complete API wrapper, but according to user "NEVER WORKED ACCEPTABLY."

**Recommended action:**
1. **Short-term:** Disable endpoint, return 501 Not Implemented
2. **Medium-term:** Debug systematically (Phases 1-3) or abandon
3. **Long-term:** Use alternatives (Upstash Workflow, Redis queue, GitHub Actions)

**Key insight:** Having API wrapper code ≠ having working integration. This feature has no evidence of successful message delivery. Either invest in proper debugging or replace with simpler alternatives.

**Status: ❌ FAILED - Fix with significant effort or replace with alternatives.**
