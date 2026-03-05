# Vision: Vercel/Local Dual-Mode Webhook & Queue System

**Issue**: #171  
**UUID**: f016dc81-605f-4fd0-8e02-4690675a6b65  
**Date**: 2026-02-12 08:07  
**Status**: 🔮 ENVISIONED - Not Yet Implemented

---

## Current Reality

The MiaDi platform (`/src/Miadi-18/app`) currently has:

### ✅ What Already Exists

**Webhook Reception & Processing:**
- GitHub webhook receiver at `/api/ceremony/webhook/github/route.ts`
- Webhook ETL parser (`lib/github-webhook-etl.ts`) transforms payloads to agent-friendly format
- Local hook system (`.github-hooks/`) executes bash scripts for webhook events
- Redis-based event storage with structured keys (`Workspace.owner.repo:type.id.timestamp`)
- TTL management for webhook data (1 week) and processed stories (30 days)
- Queue system: `github:events:queue` for event IDs

**Local Agent Integration:**
- `miadi-code` terminal agent with three-universe processing (Engineer/Ceremony/Story)
- Can receive webhook payloads via stdin
- Three-universe classification system (Mia/Ava8/Miette perspectives)
- Narrative beat creation and structural tension charting

**QStash Integration (Currently Non-Functional):**
- `/api/workflow/qstash/route.ts` exists but "NEVER WORKED ACCEPTABLY"
- Designed for: delayed execution, cron scheduling, reliable delivery with retries
- Implementation gaps: public URL configuration, signature verification, status tracking

### ❌ What's Missing

**Dual-Mode Operation:**
- No coordination between cloud-hosted (Vercel) and local server instances
- No action queue for offline local agents
- No synchronization mechanism when local comes back online
- No webhook acknowledgment/processing status tracking across environments

**Cloud/Local Coordination:**
- Cloud instance can't queue actions for local agent when offline
- Local agent can't report back to cloud when processing completes
- No shared state management for "who processed what"
- No fallback routing (if local offline, should cloud process it?)

**Webhook Delivery Guarantees:**
- GitHub sends webhook to ONE URL (either cloud or local, not both)
- If local is down, webhook is lost (GitHub retries for ~24h, then stops)
- No relay mechanism from cloud to local
- No persistent queue for "pending local processing"

---

## Desired Outcome: Hybrid Cloud/Local Architecture

### The Vision

\`\`\`
┌──────────────────────────────────────────────────────────────────────────┐
│                        GITHUB WEBHOOK SOURCES                            │
│  (Repository A, Repository B, Repository C...)                           │
└────────────────┬─────────────────────────────────────────────────────────┘
                 │ Webhooks always go to cloud (public, reliable)
                 ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                    VERCEL CLOUD INSTANCE (Always On)                     │
│                                                                          │
│  • Receives ALL GitHub webhooks (primary receiver)                      │
│  • Stores in Redis with event IDs and TTL                               │
│  • Adds to persistent action queue: `actions:pending:local`             │
│  • Executes immediate processing (if configured)                        │
│  • Broadcasts webhook to subscribers via Redis pub/sub                  │
│                                                                          │
│  Components:                                                             │
│  - /api/ceremony/webhook/github (existing)                              │
│  - /api/queue/actions (NEW - action queue management)                   │
│  - /api/sync/status (NEW - local agent heartbeat tracking)              │
└────────────────┬─────────────────────────────────────────────────────────┘
                 │
                 │ Redis pub/sub + Action Queue
                 │
                 ▼
┌──────────────────────────────────────────────────────────────────────────┐
│                   LOCAL SERVER AGENT (miadi-code)                        │
│                  (May be offline during office hours)                    │
│                                                                          │
│  • Subscribes to Redis pub/sub channel: `webhooks:live`                 │
│  • Polls action queue when online: GET /api/queue/actions/next          │
│  • Processes webhooks through three-universe lens                       │
│  • Stores local narrative beats and charts                              │
│  • Reports completion: POST /api/queue/actions/{id}/complete            │
│  • Syncs narrative output back to cloud Redis                           │
│                                                                          │
│  Components:                                                             │
│  - miadi-code webhook processor (existing, enhance)                     │
│  - queue polling service (NEW)                                          │
│  - sync client for narrative output (NEW)                               │
└──────────────────────────────────────────────────────────────────────────┘
\`\`\`

### How It Works

#### Scenario 1: Local Agent Online

\`\`\`
1. GitHub → POST webhook to Vercel cloud
2. Cloud receives, stores in Redis with event ID
3. Cloud publishes to `webhooks:live` channel (real-time)
4. Local agent subscribed to channel, receives notification immediately
5. Local processes through three-universe lens
6. Local stores narrative beats locally + sends to cloud
7. Local marks action complete: POST /api/queue/actions/{id}/complete
8. Cloud removes from pending queue
\`\`\`

**Result**: Near real-time processing, local gets priority.

#### Scenario 2: Local Agent Offline (Office Closed)

\`\`\`
1. GitHub → POST webhook to Vercel cloud
2. Cloud receives, stores in Redis with event ID
3. Cloud publishes to `webhooks:live` channel (no subscribers)
4. Cloud adds to persistent queue: `actions:pending:local` with timestamp
5. (Optional) Cloud executes fallback processing if configured
6. Queue persists until local comes online
\`\`\`

**Later, when local comes online:**

\`\`\`
7. Local agent starts, sends heartbeat: POST /api/sync/status
8. Cloud recognizes local is back
9. Local polls queue: GET /api/queue/actions/next
10. Cloud returns oldest pending action
11. Local processes, marks complete
12. Repeat until queue empty
\`\`\`

**Result**: No webhook lost, local processes when available, cloud can provide fallback.

#### Scenario 3: Dual Processing (Both Environments)

\`\`\`
1. GitHub → POST webhook to Vercel cloud
2. Cloud processes immediately (Engineer perspective for technical triage)
3. Cloud also queues for local (Ceremony perspective for relational analysis)
4. Local processes when online, adds Ceremony narrative layer
5. Both perspectives stored in Redis under same event ID
\`\`\`

**Result**: Complementary processing, cloud handles urgency, local adds depth.

---

## Technical Architecture

### Redis Schema (Shared Between Cloud and Local)

\`\`\`typescript
// Webhook event storage (existing)
"github:webhook:{timestamp}" → {
  type: string,
  payload: object,
  timestamp: string
}
TTL: 7 days (EH_WEBHOOK_GITHUB_TTL)

// Agent-friendly processed data (existing)
"Workspace.{owner}.{repo}:{type}.{id}.{timestamp}" → {
  originalEventId: string,
  agentData: AgentFriendlyGitHubEvent,
  processedAt: string,
  workflow: string
}
TTL: 30 days (EH_STORY_TTL)

// Action queue (NEW)
"actions:pending:local" → Sorted Set [
  score: timestamp,
  member: JSON.stringify({
    actionId: string,        // Unique action ID
    eventId: string,         // Original github:webhook:{timestamp}
    eventType: string,       // issues, push, pull_request, etc.
    repository: string,      // owner/repo
    priority: number,        // 0=normal, 1=high, 2=urgent
    createdAt: string,
    attempts: number,
    payload: object          // Full webhook payload
  })
]

// Action status tracking (NEW)
"action:status:{actionId}" → {
  actionId: string,
  eventId: string,
  status: "pending" | "processing" | "completed" | "failed",
  assignedTo: "cloud" | "local" | "both",
  startedAt?: string,
  completedAt?: string,
  processedBy?: string,    // Agent instance identifier
  result?: object,         // Processing result
  error?: string
}
TTL: 7 days

// Local agent heartbeat (NEW)
"agent:heartbeat:local" → {
  instanceId: string,       // Unique local instance ID
  status: "online" | "offline",
  lastSeen: string,
  capabilities: string[],   // ["three-universe", "narrative-beats", "stc-charting"]
  queuePosition: number     // How many actions in local queue
}
TTL: 5 minutes (refresh on each heartbeat)

// Pub/sub channels (NEW)
"webhooks:live"             // Real-time webhook broadcasts
"actions:assigned:local"    // Action assignments to local
"actions:completed:local"   // Completion notifications from local
\`\`\`

### API Endpoints (NEW)

#### `/api/queue/actions` - Action Queue Management

\`\`\`typescript
// GET /api/queue/actions/next
// Returns next pending action for local agent
{
  actionId: "action_250212080730_abc123",
  eventId: "github:webhook:250212080730",
  eventType: "issues",
  repository: "jgwill/miadi",
  priority: 0,
  createdAt: "2026-02-12T08:07:30Z",
  payload: { /* full webhook payload */ }
}

// POST /api/queue/actions/{actionId}/complete
// Local reports action completion
{
  actionId: "action_250212080730_abc123",
  status: "completed",
  result: {
    universePerspectives: { /* Mia/Ava8/Miette */ },
    narrativeBeats: [ /* created beats */ ],
    structuralCharts: [ /* created charts */ ]
  },
  processedBy: "local:miadi-code:instance-42"
}

// POST /api/queue/actions/{actionId}/failed
// Local reports action failure
{
  actionId: "action_250212080730_abc123",
  status: "failed",
  error: "Failed to connect to narrative-bridge",
  willRetry: true
}

// GET /api/queue/actions/pending
// Query pending actions (for monitoring)
{
  count: 42,
  actions: [ /* list of pending */ ],
  oldestAction: "2026-02-11T15:30:00Z"
}
\`\`\`

#### `/api/sync/status` - Local Agent Heartbeat

\`\`\`typescript
// POST /api/sync/status
// Local sends heartbeat every 60 seconds
{
  instanceId: "miadi-code:instance-42",
  status: "online",
  capabilities: ["three-universe", "narrative-beats", "stc-charting"],
  queuePosition: 3  // How many actions local has queued
}

// Response:
{
  acknowledged: true,
  cloudStatus: "healthy",
  pendingActions: 5,  // How many in cloud queue waiting for local
  lastHeartbeat: "2026-02-12T08:07:30Z"
}

// GET /api/sync/status
// Query current sync status
{
  local: {
    online: true,
    lastSeen: "2026-02-12T08:07:30Z",
    instanceId: "miadi-code:instance-42"
  },
  cloud: {
    online: true,
    activeWebhooks: 12,
    pendingQueue: 5
  }
}
\`\`\`

### Webhook Receiver Enhancement

Modify `/api/ceremony/webhook/github/route.ts`:

\`\`\`typescript
export async function POST(request: NextRequest) {
  // ... existing validation ...

  // Store webhook (existing)
  const eventId = `github:webhook:${timestamp}`
  await redis.set(eventId, { type: eventType, payload: body, timestamp }, { ex: webhookTTL })

  // Transform to agent-friendly (existing)
  const agentData = GitHubWebhookETL.transform(eventType, body)
  const structuredKey = GitHubWebhookETL.createStructuredKey(agentData)
  await redis.set(structuredKey, { originalEventId: eventId, agentData, ... }, { ex: storyTTL })

  // NEW: Check if local agent is online
  const localStatus = await redis.get("agent:heartbeat:local")
  const localOnline = localStatus?.status === "online" && 
                      (Date.now() - new Date(localStatus.lastSeen).getTime() < 120000) // 2 min

  // NEW: Publish to real-time channel (for online local)
  await redis.publish("webhooks:live", JSON.stringify({
    eventId,
    eventType,
    repository: agentData.repository.fullName,
    structuredKey,
    priority: determinePriority(agentData)
  }))

  // NEW: Add to persistent queue (for offline local or backup)
  const actionId = `action_${timestamp}_${crypto.randomUUID().split('-')[0]}`
  await redis.zadd("actions:pending:local", {
    score: Date.now(),
    member: JSON.stringify({
      actionId,
      eventId,
      eventType,
      repository: agentData.repository.fullName,
      priority: determinePriority(agentData),
      createdAt: new Date().toISOString(),
      attempts: 0,
      payload: body
    })
  })

  // NEW: Store action status
  await redis.set(`action:status:${actionId}`, {
    actionId,
    eventId,
    status: localOnline ? "processing" : "pending",
    assignedTo: "local",
    createdAt: new Date().toISOString()
  }, { ex: 604800 }) // 7 days

  // Execute local hooks (existing, non-blocking)
  GitHubWebhookHooks.executeHooks(eventType, eventId, structuredKey, agentData)

  return NextResponse.json({
    message: "Webhook received",
    eventId,
    actionId,  // NEW
    structuredKey,
    localStatus: localOnline ? "online" : "offline",  // NEW
    queuedForLocal: true  // NEW
  })
}

function determinePriority(agentData: AgentFriendlyGitHubEvent): number {
  // Urgent: security issues, critical bugs
  if (agentData.issue?.labels?.some(l => l.includes('critical') || l.includes('security'))) {
    return 2
  }
  // High: actionable issues, PR merges
  if (agentData.action === 'opened' || agentData.action === 'merged') {
    return 1
  }
  // Normal: everything else
  return 0
}
\`\`\`

### Local Agent Enhancement (`miadi-code`)

#### Queue Polling Service (NEW)

\`\`\`typescript
// miadi-code/lib/queue-poller.ts
import { Redis } from '@upstash/redis'

export class QueuePoller {
  private redis: Redis
  private polling: boolean = false
  private instanceId: string
  
  constructor() {
    this.redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!
    })
    this.instanceId = `miadi-code:${process.env.HOSTNAME || 'local'}:${Date.now()}`
  }

  async start() {
    this.polling = true
    
    // Start heartbeat
    this.sendHeartbeat()
    setInterval(() => this.sendHeartbeat(), 60000) // Every minute
    
    // Start polling
    while (this.polling) {
      try {
        await this.pollNext()
      } catch (error) {
        console.error('Polling error:', error)
      }
      
      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, 5000)) // 5 seconds
    }
  }

  async stop() {
    this.polling = false
    await this.redis.set('agent:heartbeat:local', {
      instanceId: this.instanceId,
      status: 'offline',
      lastSeen: new Date().toISOString()
    }, { ex: 300 })
  }

  private async sendHeartbeat() {
    await this.redis.set('agent:heartbeat:local', {
      instanceId: this.instanceId,
      status: 'online',
      lastSeen: new Date().toISOString(),
      capabilities: ['three-universe', 'narrative-beats', 'stc-charting'],
      queuePosition: 0 // TODO: track local queue size
    }, { ex: 300 }) // 5 minutes TTL
  }

  private async pollNext() {
    // Get oldest pending action
    const actions = await this.redis.zrange('actions:pending:local', 0, 0)
    
    if (actions.length === 0) {
      return // No pending actions
    }

    const action = JSON.parse(actions[0] as string)
    
    // Mark as processing
    await this.redis.set(`action:status:${action.actionId}`, {
      ...action,
      status: 'processing',
      startedAt: new Date().toISOString(),
      processedBy: this.instanceId
    }, { ex: 604800 })

    // Process through three-universe lens
    try {
      const result = await this.processWebhook(action)
      
      // Mark complete
      await this.redis.set(`action:status:${action.actionId}`, {
        actionId: action.actionId,
        eventId: action.eventId,
        status: 'completed',
        completedAt: new Date().toISOString(),
        processedBy: this.instanceId,
        result
      }, { ex: 604800 })

      // Remove from queue
      await this.redis.zrem('actions:pending:local', actions[0] as string)

      // Publish completion
      await this.redis.publish('actions:completed:local', JSON.stringify({
        actionId: action.actionId,
        status: 'completed'
      }))

      console.log(`✅ Completed action: ${action.actionId}`)
    } catch (error) {
      // Mark failed, increment attempts
      action.attempts += 1
      
      if (action.attempts >= 3) {
        // Max retries, mark as failed
        await this.redis.set(`action:status:${action.actionId}`, {
          actionId: action.actionId,
          status: 'failed',
          error: String(error),
          processedBy: this.instanceId
        }, { ex: 604800 })
        
        await this.redis.zrem('actions:pending:local', actions[0] as string)
      } else {
        // Retry later
        await this.redis.zadd('actions:pending:local', {
          score: Date.now() + 60000, // 1 minute delay
          member: JSON.stringify(action)
        })
      }

      console.error(`❌ Failed action: ${action.actionId}`, error)
    }
  }

  private async processWebhook(action: any) {
    // Existing three-universe processing
    // Call narrative-bridge, create beats, etc.
    // Return processing result
    return {
      universePerspectives: { /* ... */ },
      narrativeBeats: [ /* ... */ ],
      structuralCharts: [ /* ... */ ]
    }
  }
}
\`\`\`

#### Real-Time Subscriber (NEW)

\`\`\`typescript
// miadi-code/lib/webhook-subscriber.ts
import { Redis } from '@upstash/redis'

export class WebhookSubscriber {
  private redis: Redis
  private subscriber: Redis
  
  constructor() {
    this.redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!
    })
    // Note: Upstash Redis doesn't support native pub/sub in REST API
    // Would need to use Redis connection or polling approach
  }

  async subscribe() {
    // Alternative: Poll for new webhooks
    setInterval(async () => {
      const recentWebhooks = await this.redis.zrange(
        'actions:pending:local',
        0,
        -1,
        { byScore: true, min: Date.now() - 60000 } // Last minute
      )
      
      for (const webhook of recentWebhooks) {
        await this.handleWebhook(JSON.parse(webhook as string))
      }
    }, 5000) // Poll every 5 seconds
  }

  private async handleWebhook(action: any) {
    console.log(`📬 Received webhook: ${action.eventType} for ${action.repository}`)
    // Process immediately if online
  }
}
\`\`\`

---

## Implementation Phases

### Phase 1: Action Queue Infrastructure (Cloud)

**Goal**: Store webhook actions in persistent queue

**Tasks**:
1. Create Redis schema for action queue
2. Implement `/api/queue/actions` endpoint
3. Modify webhook receiver to add actions to queue
4. Add action status tracking

**Files to Create**:
- `/app/api/queue/actions/route.ts` - Queue management API
- `/app/api/queue/actions/next/route.ts` - Get next action
- `/app/api/queue/actions/[actionId]/complete/route.ts` - Mark complete
- `/app/api/queue/actions/[actionId]/failed/route.ts` - Mark failed
- `/lib/action-queue.ts` - Queue helper functions

**Files to Modify**:
- `/app/api/ceremony/webhook/github/route.ts` - Add queue logic
- `/lib/github-webhook-etl.ts` - Add priority determination

**Testing**:
\`\`\`bash
# 1. Trigger webhook
curl -X POST http://localhost:3000/api/ceremony/webhook/github 
  -H "Content-Type: application/json" 
  -d '{"action": "opened", "issue": {...}}'

# 2. Verify action queued
curl http://localhost:3000/api/queue/actions/pending

# 3. Get next action
curl http://localhost:3000/api/queue/actions/next
\`\`\`

### Phase 2: Heartbeat & Status (Cloud + Local)

**Goal**: Track local agent online/offline status

**Tasks**:
1. Create `/api/sync/status` endpoint
2. Implement heartbeat Redis schema
3. Build local heartbeat sender
4. Add status checking to webhook receiver

**Files to Create**:
- `/app/api/sync/status/route.ts` - Status API
- `/miadi-code/lib/heartbeat.ts` - Heartbeat sender

**Files to Modify**:
- `/app/api/ceremony/webhook/github/route.ts` - Check local status

**Testing**:
\`\`\`bash
# Local sends heartbeat
curl -X POST http://localhost:3000/api/sync/status 
  -H "Content-Type: application/json" 
  -d '{"instanceId": "local", "status": "online"}'

# Check status
curl http://localhost:3000/api/sync/status
\`\`\`

### Phase 3: Queue Polling (Local)

**Goal**: Local agent polls and processes queued actions

**Tasks**:
1. Build queue poller service
2. Integrate with existing three-universe processing
3. Add action completion reporting
4. Implement retry logic

**Files to Create**:
- `/miadi-code/lib/queue-poller.ts` - Queue polling service
- `/miadi-code/lib/action-processor.ts` - Process queued actions

**Files to Modify**:
- `/miadi-code/src/index.ts` - Start poller on launch

**Testing**:
\`\`\`bash
# Start miadi-code with queue poller
miadi-code --queue-mode

# Trigger webhook (cloud)
# Verify local processes it
# Check completion status
\`\`\`

### Phase 4: Real-Time Pub/Sub (Optional Enhancement)

**Goal**: Real-time webhook delivery when local online

**Tasks**:
1. Implement Redis pub/sub alternative (polling-based)
2. Add real-time webhook notification
3. Optimize for immediate processing

**Note**: Upstash Redis REST API doesn't support native pub/sub. Alternatives:
- Polling-based (check for new actions every 5 seconds)
- WebSocket connection to cloud (custom implementation)
- Server-Sent Events (SSE) from cloud to local

### Phase 5: Monitoring Dashboard

**Goal**: Visual monitoring of queue and agent status

**Tasks**:
1. Create admin dashboard page
2. Show pending actions, local status, processing history
3. Add manual action triggering
4. Display sync health

**Files to Create**:
- `/app/admin/queue/page.tsx` - Queue dashboard
- `/app/api/admin/queue/stats/route.ts` - Queue statistics

---

## Configuration

### Environment Variables (Cloud - Vercel)

\`\`\`bash
# Existing
KV_REST_API_URL=https://...
KV_REST_API_TOKEN=xxx
GITHUB_WEBHOOK_SECRET=xxx
EH_WEBHOOK_GITHUB_TTL=604800      # 7 days
EH_STORY_TTL=2592000               # 30 days

# New
QUEUE_ENABLED=true
QUEUE_MAX_RETRIES=3
QUEUE_RETRY_DELAY=60               # seconds
LOCAL_AGENT_TIMEOUT=120            # seconds (heartbeat timeout)
FALLBACK_PROCESSING=false          # Should cloud process if local offline?
\`\`\`

### Environment Variables (Local - miadi-code)

\`\`\`bash
# Existing
KV_REST_API_URL=https://...        # Same as cloud
KV_REST_API_TOKEN=xxx              # Same as cloud

# New
QUEUE_POLL_INTERVAL=5              # seconds
QUEUE_MODE=true                    # Enable queue polling
INSTANCE_ID=miadi-code:office-1    # Unique instance identifier
HEARTBEAT_INTERVAL=60              # seconds
\`\`\`

---

## Migration Strategy

### For Existing Deployments

1. **Deploy Phase 1 (Queue Infrastructure)** - No breaking changes
   - Webhook receiver enhanced to queue actions
   - Actions accumulate in Redis
   - Existing webhook processing continues

2. **Test in Production** - Verify queueing works
   - Monitor Redis queue: `actions:pending:local`
   - Confirm actions have correct structure

3. **Deploy Phase 2 (Heartbeat)** - Still non-breaking
   - Status endpoint available
   - No local agents yet, so always shows "offline"

4. **Deploy Local Agent (Phase 3)** - Local only
   - Install queue poller in local miadi-code
   - Start processing queued actions
   - Existing webhooks continue to work

5. **Monitor & Iterate** - Validate full flow
   - Check action completion rates
   - Verify no lost webhooks
   - Tune polling intervals and timeouts

### Rollback Plan

If issues occur:

\`\`\`bash
# Disable queueing (cloud)
QUEUE_ENABLED=false

# Stop local queue poller (local)
QUEUE_MODE=false

# Clear queue if needed (cloud)
redis-cli ZREMRANGEBYRANK actions:pending:local 0 -1
\`\`\`

Existing webhook processing continues without queue system.

---

## Success Metrics

After full implementation, we should see:

1. **Zero Webhook Loss**
   - All webhooks stored in Redis
   - Queue size never grows unbounded
   - No GitHub retry attempts

2. **Local Processing Coverage**
   - >95% of actions processed by local agent
   - <5 minute median latency (queue → processed)
   - <3 retry attempts per action

3. **Online/Offline Resilience**
   - Queue accumulates when local offline
   - Clears within 1 hour of local coming online
   - No stuck actions (>24 hours pending)

4. **Monitoring Visibility**
   - Real-time queue depth visible
   - Local status tracked with <2 minute staleness
   - Processing history available for audit

---

## Future Enhancements

### Multiple Local Agents

Support multiple local agents (office, home, backup):

\`\`\`typescript
// Each agent has unique instance ID
"agent:heartbeat:office-1"
"agent:heartbeat:home-1"
"agent:heartbeat:backup-1"

// Queue supports assignment
"actions:assigned:office-1"
"actions:assigned:home-1"
\`\`\`

### Priority Queue

Different queues by priority:

\`\`\`typescript
"actions:pending:local:urgent"   // Priority 2
"actions:pending:local:high"     // Priority 1
"actions:pending:local:normal"   // Priority 0
\`\`\`

### QStash Alternative

Replace failed QStash with queue system:

\`\`\`typescript
// Delayed execution via queue
await queueAction(action, { delay: 300 }) // 5 minutes

// Cron scheduling via recurring queue items
await scheduleAction(action, { cron: "0 9 * * *" })
\`\`\`

### Cross-Repository Coordination

Queue actions across multiple repositories:

\`\`\`typescript
// Repository-specific queues
"actions:pending:repo:jgwill/miadi"
"actions:pending:repo:jgwill/coaia"

// Local agent subscribes to multiple
\`\`\`

---

## References

**Related Files**:
- `MISSION_251231.md` - Platform mission and three-universe framework
- `COORDINATION_MerryPoppingParasol.md` - NATS integration coordination (related concept)
- `ROADMAP.md` - Platform roadmap and feature priorities
- `/rispecs/edgehub-ava/workflow-engine/04-qstash-integration.spec.md` - QStash failure analysis

**Key Concepts**:
- Three-Universe Processing (Engineer/Ceremony/Story)
- Structural Tension Charting
- Narrative Context Protocol (NCP)
- Agent-to-Agent (A2A) Communication

**Existing Integrations**:
- GitHub Webhooks
- Redis (Upstash)
- miadi-code Terminal Agent
- Narrative Bridge API

---

## Questions for Implementer

Before starting implementation, clarify:

1. **Primary Goal**: Is the goal to never lose webhooks, or to enable local processing, or both?

2. **Fallback Strategy**: If local is offline for >24 hours, should cloud take over processing?

3. **Queue Persistence**: How long should actions stay in queue before being considered "stale"?

4. **Local Priority**: Should local always get first chance, or can cloud process certain event types immediately?

5. **Multiple Locals**: Will there ever be >1 local agent instance, or always exactly one?

6. **Monitoring**: Is admin dashboard required in Phase 1, or can it wait?

7. **QStash**: Should we attempt to fix QStash, or replace it with queue system entirely?

---

**Last Updated**: 2026-02-12  
**Status**: 🔮 Vision Document - Ready for Planning  
**Next Step**: Review with team, answer questions, prioritize phases
