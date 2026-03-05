# Implementation Guide: Hybrid Cloud/Local Webhook System

**For**: Local Agent (`miadi-code` or similar)  
**Purpose**: Step-by-step guide to implement the envisioned webhook/queue integration  
**Status**: 📋 Ready to Execute

---

## Overview

This guide walks through implementing a dual-mode webhook system where:
- **Vercel cloud** (always online) receives ALL GitHub webhooks
- **Local agent** (may be offline) processes webhooks when available
- **Redis queue** coordinates between cloud and local, ensuring no webhook is lost

---

## Prerequisites

Before starting:

- [ ] Vercel deployment with existing webhook receiver (`/api/ceremony/webhook/github`)
- [ ] Upstash Redis instance (already in use for webhook storage)
- [ ] Local agent environment (`miadi-code` or equivalent) with Redis access
- [ ] Environment variables configured (see Configuration section)

---

## Phase 1: Action Queue Infrastructure (Cloud Only)

**Goal**: Store webhook actions in persistent queue that survives local offline periods.

### Step 1.1: Create Action Queue API Routes

**File**: `/app/api/queue/actions/route.ts`

\`\`\`typescript
import { NextRequest, NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})

export async function GET(request: NextRequest) {
  const { searchParams } = new URL(request.url)
  const action = searchParams.get('action') || 'pending'

  if (action === 'pending') {
    // Get all pending actions
    const actions = await redis.zrange('actions:pending:local', 0, -1, {
      withScores: true
    })

    const count = await redis.zcard('actions:pending:local')

    return NextResponse.json({
      count,
      actions: actions.map((item, idx) => {
        if (idx % 2 === 0) {
          return JSON.parse(item as string)
        }
        return null
      }).filter(Boolean),
      timestamp: new Date().toISOString()
    })
  }

  return NextResponse.json({ error: 'Unknown action' }, { status: 400 })
}
\`\`\`

**File**: `/app/api/queue/actions/next/route.ts`

\`\`\`typescript
import { NextRequest, NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})

export async function GET(request: NextRequest) {
  // Get oldest pending action (lowest score = oldest timestamp)
  const actions = await redis.zrange('actions:pending:local', 0, 0)

  if (actions.length === 0) {
    return NextResponse.json({
      message: 'No pending actions',
      action: null
    })
  }

  const action = JSON.parse(actions[0] as string)

  // Mark as processing
  await redis.set(`action:status:${action.actionId}`, {
    ...action,
    status: 'processing',
    startedAt: new Date().toISOString()
  }, { ex: 604800 }) // 7 days

  return NextResponse.json({
    action,
    timestamp: new Date().toISOString()
  })
}
\`\`\`

**File**: `/app/api/queue/actions/[actionId]/complete/route.ts`

\`\`\`typescript
import { NextRequest, NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})

interface RouteContext {
  params: Promise<{ actionId: string }>
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  const { actionId } = await context.params
  const body = await request.json()

  // Get current action status
  const currentStatus = await redis.get(`action:status:${actionId}`)

  if (!currentStatus) {
    return NextResponse.json(
      { error: 'Action not found' },
      { status: 404 }
    )
  }

  // Mark as completed
  await redis.set(`action:status:${actionId}`, {
    ...(currentStatus as object),
    status: 'completed',
    completedAt: new Date().toISOString(),
    result: body.result || {}
  }, { ex: 604800 })

  // Remove from pending queue
  const actions = await redis.zrange('actions:pending:local', 0, -1)
  for (const actionStr of actions) {
    const action = JSON.parse(actionStr as string)
    if (action.actionId === actionId) {
      await redis.zrem('actions:pending:local', actionStr)
      break
    }
  }

  return NextResponse.json({
    message: 'Action completed',
    actionId,
    timestamp: new Date().toISOString()
  })
}
\`\`\`

**File**: `/app/api/queue/actions/[actionId]/failed/route.ts`

\`\`\`typescript
import { NextRequest, NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})

interface RouteContext {
  params: Promise<{ actionId: string }>
}

export async function POST(
  request: NextRequest,
  context: RouteContext
) {
  const { actionId } = await context.params
  const body = await request.json()

  // Get current action from queue
  const actions = await redis.zrange('actions:pending:local', 0, -1)
  let currentAction = null

  for (const actionStr of actions) {
    const action = JSON.parse(actionStr as string)
    if (action.actionId === actionId) {
      currentAction = action
      // Remove from queue temporarily
      await redis.zrem('actions:pending:local', actionStr)
      break
    }
  }

  if (!currentAction) {
    return NextResponse.json(
      { error: 'Action not found in queue' },
      { status: 404 }
    )
  }

  // Increment attempts
  currentAction.attempts = (currentAction.attempts || 0) + 1

  const maxRetries = parseInt(process.env.QUEUE_MAX_RETRIES || '3')

  if (currentAction.attempts >= maxRetries) {
    // Max retries reached, mark as permanently failed
    await redis.set(`action:status:${actionId}`, {
      ...currentAction,
      status: 'failed',
      error: body.error || 'Unknown error',
      failedAt: new Date().toISOString()
    }, { ex: 604800 })

    return NextResponse.json({
      message: 'Action failed permanently (max retries)',
      actionId,
      attempts: currentAction.attempts,
      timestamp: new Date().toISOString()
    })
  }

  // Re-queue with delay
  const retryDelay = parseInt(process.env.QUEUE_RETRY_DELAY || '60')
  const retryAt = Date.now() + (retryDelay * 1000)

  await redis.zadd('actions:pending:local', {
    score: retryAt,
    member: JSON.stringify(currentAction)
  })

  await redis.set(`action:status:${actionId}`, {
    ...currentAction,
    status: 'pending',
    lastError: body.error || 'Unknown error',
    retryAt: new Date(retryAt).toISOString()
  }, { ex: 604800 })

  return NextResponse.json({
    message: 'Action re-queued for retry',
    actionId,
    attempts: currentAction.attempts,
    retryAt: new Date(retryAt).toISOString(),
    timestamp: new Date().toISOString()
  })
}
\`\`\`

### Step 1.2: Enhance Webhook Receiver

**File**: `/app/api/ceremony/webhook/github/route.ts` (modify existing)

Add this logic after storing the webhook (around line 50):

\`\`\`typescript
// After existing webhook storage and ETL processing...

// NEW: Create action for queue
const actionId = `action_${timestamp}_${crypto.randomUUID().split('-')[0]}`

// Determine priority
function determinePriority(agentData: any): number {
  if (agentData.issue?.labels?.some((l: string) => 
    l.includes('critical') || l.includes('security')
  )) {
    return 2 // Urgent
  }
  if (agentData.action === 'opened' || agentData.action === 'merged') {
    return 1 // High
  }
  return 0 // Normal
}

const priority = determinePriority(agentFriendlyData)

// Add to action queue
await redis.zadd('actions:pending:local', {
  score: Date.now(),
  member: JSON.stringify({
    actionId,
    eventId,
    eventType,
    repository: agentFriendlyData.repository.fullName,
    priority,
    createdAt: new Date().toISOString(),
    attempts: 0,
    payload: body
  })
})

// Store action status
await redis.set(`action:status:${actionId}`, {
  actionId,
  eventId,
  status: 'pending',
  assignedTo: 'local',
  createdAt: new Date().toISOString()
}, { ex: 604800 }) // 7 days

// Update response to include action info
return NextResponse.json({
  message: 'Webhook received',
  eventId,
  actionId,  // NEW
  structuredKey,
  queuedForLocal: true,  // NEW
  timestamp: new Date().toISOString()
})
\`\`\`

### Step 1.3: Test Queue Functionality

\`\`\`bash
# 1. Trigger a webhook (use test endpoint or real GitHub)
curl -X POST http://localhost:3000/api/ceremony/webhook/github 
  -H "Content-Type: application/json" 
  -H "x-github-event: issues" 
  -d @test-webhook.json

# Expected response:
# {
#   "eventId": "github:webhook:250212123000",
#   "actionId": "action_250212123000_abc123",
#   "queuedForLocal": true
# }

# 2. Check pending actions
curl http://localhost:3000/api/queue/actions?action=pending

# Expected response:
# {
#   "count": 1,
#   "actions": [{
#     "actionId": "action_250212123000_abc123",
#     "eventType": "issues",
#     "status": "pending"
#   }]
# }

# 3. Get next action
curl http://localhost:3000/api/queue/actions/next

# Expected response:
# {
#   "action": {
#     "actionId": "action_250212123000_abc123",
#     "payload": {...}
#   }
# }

# 4. Mark complete
curl -X POST http://localhost:3000/api/queue/actions/action_250212123000_abc123/complete 
  -H "Content-Type: application/json" 
  -d '{"result": {"processed": true}}'

# Expected response:
# {
#   "message": "Action completed",
#   "actionId": "action_250212123000_abc123"
# }

# 5. Verify queue empty
curl http://localhost:3000/api/queue/actions?action=pending

# Expected: count: 0
\`\`\`

**Success Criteria for Phase 1**:
- ✅ Webhooks create actions in queue
- ✅ Actions can be retrieved via `/next` endpoint
- ✅ Actions can be marked complete/failed
- ✅ Failed actions retry with delay
- ✅ Max retries prevents infinite loops

---

## Phase 2: Heartbeat & Status Tracking

**Goal**: Track whether local agent is online/offline.

### Step 2.1: Create Status API

**File**: `/app/api/sync/status/route.ts`

\`\`\`typescript
import { NextRequest, NextResponse } from 'next/server'
import { Redis } from '@upstash/redis'

const redis = new Redis({
  url: process.env.KV_REST_API_URL!,
  token: process.env.KV_REST_API_TOKEN!
})

export async function POST(request: NextRequest) {
  const body = await request.json()
  const { instanceId, status, capabilities, queuePosition } = body

  if (!instanceId) {
    return NextResponse.json(
      { error: 'instanceId required' },
      { status: 400 }
    )
  }

  // Store heartbeat
  await redis.set('agent:heartbeat:local', {
    instanceId,
    status: status || 'online',
    lastSeen: new Date().toISOString(),
    capabilities: capabilities || [],
    queuePosition: queuePosition || 0
  }, { ex: 300 }) // 5 minutes TTL

  // Get pending actions count
  const pendingCount = await redis.zcard('actions:pending:local')

  return NextResponse.json({
    acknowledged: true,
    cloudStatus: 'healthy',
    pendingActions: pendingCount,
    lastHeartbeat: new Date().toISOString()
  })
}

export async function GET(request: NextRequest) {
  // Get local agent status
  const localStatus = await redis.get('agent:heartbeat:local') as any

  // Check if online (last seen < 2 minutes ago)
  const localOnline = localStatus && 
    (Date.now() - new Date(localStatus.lastSeen).getTime() < 120000)

  // Get cloud stats
  const pendingCount = await redis.zcard('actions:pending:local')
  const totalWebhooks = await redis.keys('github:webhook:*')

  return NextResponse.json({
    local: {
      online: localOnline,
      lastSeen: localStatus?.lastSeen || null,
      instanceId: localStatus?.instanceId || null,
      capabilities: localStatus?.capabilities || []
    },
    cloud: {
      online: true,
      pendingQueue: pendingCount,
      totalWebhooksStored: totalWebhooks.length
    },
    timestamp: new Date().toISOString()
  })
}
\`\`\`

### Step 2.2: Update Webhook Receiver (Check Local Status)

In `/app/api/ceremony/webhook/github/route.ts`, add before creating action:

\`\`\`typescript
// Check if local agent is online
const localStatus = await redis.get('agent:heartbeat:local') as any
const localOnline = localStatus && 
  (Date.now() - new Date(localStatus.lastSeen).getTime() < 120000)

// ... then create action as before ...

// Update response to include local status
return NextResponse.json({
  message: 'Webhook received',
  eventId,
  actionId,
  structuredKey,
  localStatus: localOnline ? 'online' : 'offline',  // NEW
  queuedForLocal: true,
  timestamp: new Date().toISOString()
})
\`\`\`

### Step 2.3: Test Heartbeat

\`\`\`bash
# 1. Check status before heartbeat
curl http://localhost:3000/api/sync/status

# Expected: local.online = false

# 2. Send heartbeat
curl -X POST http://localhost:3000/api/sync/status 
  -H "Content-Type: application/json" 
  -H "x-github-event: issues" 
  -d '{
    "instanceId": "miadi-code:test",
    "status": "online",
    "capabilities": ["three-universe", "narrative-beats"]
  }'

# Expected: acknowledged = true

# 3. Check status after heartbeat
curl http://localhost:3000/api/sync/status

# Expected: local.online = true, instanceId = "miadi-code:test"

# 4. Wait 2 minutes, check again
sleep 120
curl http://localhost:3000/api/sync/status

# Expected: local.online = false (heartbeat expired)
\`\`\`

**Success Criteria for Phase 2**:
- ✅ Heartbeat endpoint accepts status updates
- ✅ Status endpoint reports online/offline correctly
- ✅ TTL expires heartbeat after 5 minutes
- ✅ Webhook receiver checks local status

---

## Phase 3: Local Queue Poller

**Goal**: Local agent polls queue and processes actions.

### Step 3.1: Create Queue Poller (Local)

**File**: `miadi-code/lib/queue-poller.ts` (or equivalent in your local agent)

\`\`\`typescript
import { Redis } from '@upstash/redis'

interface ActionQueueItem {
  actionId: string
  eventId: string
  eventType: string
  repository: string
  priority: number
  createdAt: string
  attempts: number
  payload: any
}

export class QueuePoller {
  private redis: Redis
  private polling: boolean = false
  private instanceId: string
  private apiBaseUrl: string

  constructor() {
    this.redis = new Redis({
      url: process.env.KV_REST_API_URL!,
      token: process.env.KV_REST_API_TOKEN!
    })

    this.instanceId = `miadi-code:${process.env.HOSTNAME || 'local'}:${Date.now()}`
    this.apiBaseUrl = process.env.API_BASE_URL || 'http://localhost:3000'
  }

  async start() {
    console.log(`🌌 Queue Poller starting: ${this.instanceId}`)
    this.polling = true

    // Start heartbeat
    this.sendHeartbeat()
    setInterval(() => this.sendHeartbeat(), 60000) // Every minute

    // Start polling
    while (this.polling) {
      try {
        await this.pollNext()
      } catch (error) {
        console.error('❌ Polling error:', error)
      }

      // Wait before next poll
      await new Promise(resolve => setTimeout(resolve, 5000)) // 5 seconds
    }
  }

  async stop() {
    console.log(`🌌 Queue Poller stopping: ${this.instanceId}`)
    this.polling = false

    // Send offline status
    await this.sendHeartbeat('offline')
  }

  private async sendHeartbeat(status: 'online' | 'offline' = 'online') {
    try {
      const response = await fetch(`${this.apiBaseUrl}/api/sync/status`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          instanceId: this.instanceId,
          status,
          capabilities: ['three-universe', 'narrative-beats', 'stc-charting'],
          queuePosition: 0 // TODO: track local queue size
        })
      })

      if (!response.ok) {
        console.error('❌ Heartbeat failed:', await response.text())
      }
    } catch (error) {
      console.error('❌ Heartbeat error:', error)
    }
  }

  private async pollNext() {
    // Get next action from cloud queue
    const response = await fetch(`${this.apiBaseUrl}/api/queue/actions/next`, {
      method: 'GET'
    })

    if (!response.ok) {
      console.error('❌ Poll failed:', await response.text())
      return
    }

    const data = await response.json()

    if (!data.action) {
      // No pending actions
      return
    }

    const action: ActionQueueItem = data.action

    console.log(`📬 Processing action: ${action.actionId} (${action.eventType})`)

    try {
      // Process action through three-universe lens
      const result = await this.processAction(action)

      // Mark complete
      await fetch(`${this.apiBaseUrl}/api/queue/actions/${action.actionId}/complete`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          result,
          processedBy: this.instanceId
        })
      })

      console.log(`✅ Completed action: ${action.actionId}`)
    } catch (error) {
      console.error(`❌ Failed action: ${action.actionId}`, error)

      // Mark failed
      await fetch(`${this.apiBaseUrl}/api/queue/actions/${action.actionId}/failed`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          error: String(error),
          processedBy: this.instanceId
        })
      })
    }
  }

  private async processAction(action: ActionQueueItem): Promise<any> {
    // TODO: Implement your three-universe processing here
    // This is where you'd call narrative-bridge, create beats, etc.

    console.log(`🔧 Engineer perspective: ${action.eventType}`)
    console.log(`🙏 Ceremony perspective: Relational implications...`)
    console.log(`📚 Story perspective: Narrative function...`)

    // Simulate processing
    await new Promise(resolve => setTimeout(resolve, 2000))

    return {
      universePerspectives: {
        engineer: 'Technical analysis complete',
        ceremony: 'Relational implications assessed',
        storyEngine: 'Narrative function determined'
      },
      narrativeBeats: [],
      structuralCharts: []
    }
  }
}
\`\`\`

### Step 3.2: Integrate Poller into Local Agent

**File**: `miadi-code/src/index.ts` (or your main entry point)

\`\`\`typescript
import { QueuePoller } from './lib/queue-poller'

const queueMode = process.env.QUEUE_MODE === 'true'

if (queueMode) {
  console.log('🌌 Starting in queue mode...')
  
  const poller = new QueuePoller()
  
  // Graceful shutdown
  process.on('SIGINT', async () => {
    console.log('🌌 Shutting down...')
    await poller.stop()
    process.exit(0)
  })

  poller.start()
} else {
  // Normal interactive mode
  console.log('🌌 Starting in interactive mode...')
  // ... existing code ...
}
\`\`\`

### Step 3.3: Test End-to-End

\`\`\`bash
# Terminal 1: Start local agent with queue mode
cd miadi-code
QUEUE_MODE=true API_BASE_URL=http://localhost:3000 npm start

# Expected output:
# 🌌 Queue Poller starting: miadi-code:local:1234567890
# 🌌 Heartbeat sent

# Terminal 2: Trigger webhook
curl -X POST http://localhost:3000/api/ceremony/webhook/github 
  -H "Content-Type: application/json" 
  -H "x-github-event: issues" 
  -d @test-webhook.json

# Terminal 1 should show:
# 📬 Processing action: action_250212123000_abc123 (issues)
# 🔧 Engineer perspective: issues
# 🙏 Ceremony perspective: Relational implications...
# 📚 Story perspective: Narrative function...
# ✅ Completed action: action_250212123000_abc123

# Terminal 2: Check status
curl http://localhost:3000/api/sync/status

# Expected:
# {
#   "local": {
#     "online": true,
#     "instanceId": "miadi-code:local:1234567890"
#   },
#   "cloud": {
#     "pendingQueue": 0
#   }
# }
\`\`\`

**Success Criteria for Phase 3**:
- ✅ Local agent sends heartbeat every minute
- ✅ Local agent polls queue every 5 seconds
- ✅ Actions processed through three-universe lens
- ✅ Completed actions removed from queue
- ✅ Failed actions retry with delay

---

## Configuration

### Environment Variables (Cloud - Vercel)

\`\`\`bash
# Existing (already configured)
KV_REST_API_URL=https://your-redis-instance.upstash.io
KV_REST_API_TOKEN=your_redis_token
GITHUB_WEBHOOK_SECRET=your_webhook_secret

# New for queue system
QUEUE_ENABLED=true
QUEUE_MAX_RETRIES=3
QUEUE_RETRY_DELAY=60               # seconds
LOCAL_AGENT_TIMEOUT=120            # seconds (heartbeat timeout)
\`\`\`

### Environment Variables (Local Agent)

\`\`\`bash
# Existing (must match cloud)
KV_REST_API_URL=https://your-redis-instance.upstash.io
KV_REST_API_TOKEN=your_redis_token

# New for queue polling
QUEUE_MODE=true                    # Enable queue polling
QUEUE_POLL_INTERVAL=5              # seconds
API_BASE_URL=http://localhost:3000 # Cloud API URL (or production URL)
INSTANCE_ID=miadi-code:office-1    # Unique identifier (optional, auto-generated)
\`\`\`

---

## Monitoring

### Check Queue Health

\`\`\`bash
# Queue size
curl http://localhost:3000/api/queue/actions?action=pending | jq '.count'

# Oldest pending action
curl http://localhost:3000/api/queue/actions?action=pending | jq '.actions[0].createdAt'

# Local agent status
curl http://localhost:3000/api/sync/status | jq '.local'
\`\`\`

### Common Issues

**Problem**: Actions not being processed

\`\`\`bash
# Check if local is online
curl http://localhost:3000/api/sync/status

# If offline:
# - Check local agent is running
# - Check QUEUE_MODE=true
# - Check API_BASE_URL is correct
\`\`\`

**Problem**: Actions stuck in "processing"

\`\`\`bash
# This means local crashed during processing
# Actions will time out and retry

# Manual fix: mark as failed
curl -X POST http://localhost:3000/api/queue/actions/STUCK_ACTION_ID/failed 
  -H "Content-Type: application/json" 
  -d '{"error": "Manual reset"}'
\`\`\`

**Problem**: Queue growing unbounded

\`\`\`bash
# Check processing rate
curl http://localhost:3000/api/queue/actions?action=pending | jq '.count'

# If queue is large:
# - Check local agent is processing
# - Check for errors in local logs
# - May need to scale (multiple agents)
\`\`\`

---

## Next Steps

After implementing Phases 1-3:

### Optional Phase 4: Real-Time Optimization

Instead of polling every 5 seconds, implement faster notification:

- WebSocket connection from local to cloud
- Server-Sent Events (SSE) for real-time updates
- Reduce latency from webhook → processing

### Optional Phase 5: Monitoring Dashboard

Create admin UI to visualize:

- Queue depth over time
- Local agent uptime
- Processing success rate
- Action latency metrics

### Optional Phase 6: Multiple Local Agents

Support multiple local instances:

- Each with unique instance ID
- Round-robin or priority-based assignment
- Load balancing across agents

---

## Rollback

If issues occur, disable queue system:

**Cloud**:
\`\`\`bash
# Set env var
QUEUE_ENABLED=false

# Redeploy
vercel --prod
\`\`\`

**Local**:
\`\`\`bash
# Stop queue mode
QUEUE_MODE=false npm start

# Or run in interactive mode
npm start
\`\`\`

**Clear queue if needed**:
\`\`\`typescript
// Run in Redis CLI or script
await redis.del('actions:pending:local')
await redis.keys('action:status:*').then(keys =>
  Promise.all(keys.map(k => redis.del(k)))
)
\`\`\`

---

## Success Metrics

After full implementation:

1. **Zero Webhook Loss**: All webhooks stored and queued
2. **Fast Processing**: <60 seconds median latency (webhook → processed)
3. **High Uptime**: >95% of actions processed by local agent
4. **Resilience**: Queue recovers within 1 hour of local coming online

---

## Support

For questions or issues:

1. Check `VISION_VercelWebhookIntegration.md` for architecture details
2. Check `ARCHITECTURE_Diagram.md` for flow diagrams
3. Review Redis keys manually to debug state
4. Check local agent logs for processing errors

---

**Last Updated**: 2026-02-12  
**Status**: 📋 Ready to Execute  
**Next**: Start with Phase 1, test thoroughly before moving to Phase 2
