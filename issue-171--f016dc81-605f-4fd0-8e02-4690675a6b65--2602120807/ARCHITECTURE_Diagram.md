# Architecture Diagram: Hybrid Cloud/Local Webhook System

\`\`\`
┌─────────────────────────────────────────────────────────────────────────────────┐
│                                 GITHUB                                          │
│                        (Webhook Event Sources)                                  │
│                                                                                 │
│  • Repository Events: issues, PRs, pushes, releases                            │
│  • Configured Webhooks → https://your-domain.vercel.app/api/ceremony/webhook   │
└────────────────────────────────┬────────────────────────────────────────────────┘
                                 │
                                 │ HTTPS POST (single destination)
                                 │ GitHub will retry failures for ~24h
                                 ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                          VERCEL CLOUD INSTANCE                                  │
│                            (Always Online)                                      │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  /api/ceremony/webhook/github (Enhanced)                                │  │
│  │                                                                         │  │
│  │  1. Validate GitHub signature                                          │  │
│  │  2. Store raw webhook → github:webhook:{timestamp}                     │  │
│  │  3. Transform → GitHubWebhookETL                                        │  │
│  │  4. Store agent-friendly → Workspace.{owner}.{repo}:{type}.{id}.{ts}   │  │
│  │  5. Create action → actions:pending:local                               │  │
│  │  6. Check local status → agent:heartbeat:local                          │  │
│  │  7. Execute local hooks (non-blocking)                                  │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  /api/queue/actions (NEW)                                              │  │
│  │                                                                         │  │
│  │  GET  /next          → Return oldest pending action                    │  │
│  │  POST /{id}/complete → Mark action complete, remove from queue         │  │
│  │  POST /{id}/failed   → Mark failed, retry or remove                    │  │
│  │  GET  /pending       → Query pending actions (monitoring)              │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  /api/sync/status (NEW)                                                │  │
│  │                                                                         │  │
│  │  POST /   → Receive heartbeat from local agent                         │  │
│  │  GET  /   → Query cloud/local sync status                              │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
└─────────────────────────────────┬───────────────────────────────────────────────┘
                                  │
                                  │ Redis (Upstash)
                                  │ Shared storage between cloud and local
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                            REDIS (UPSTASH)                                      │
│                         (Shared Coordination Layer)                             │
│                                                                                 │
│  ┌──────────────────────────────────────────────────────────────────────────┐ │
│  │  Webhook Storage (Existing)                                             │ │
│  │                                                                          │ │
│  │  github:webhook:{timestamp} → Raw webhook (TTL: 7 days)                 │ │
│  │  Workspace.{owner}.{repo}:{type}.{id}.{ts} → Agent data (TTL: 30 days)  │ │
│  └──────────────────────────────────────────────────────────────────────────┘ │
│                                                                                 │
│  ┌──────────────────────────────────────────────────────────────────────────┐ │
│  │  Action Queue (NEW)                                                      │ │
│  │                                                                          │ │
│  │  actions:pending:local → Sorted Set (by timestamp)                      │ │
│  │    [                                                                     │ │
│  │      {                                                                   │ │
│  │        actionId: "action_250212080730_abc123",                           │ │
│  │        eventId: "github:webhook:250212080730",                           │ │
│  │        eventType: "issues",                                              │ │
│  │        repository: "jgwill/miadi",                                       │ │
│  │        priority: 0,                                                      │ │
│  │        createdAt: "2026-02-12T08:07:30Z",                                │ │
│  │        attempts: 0,                                                      │ │
│  │        payload: { /* full webhook */ }                                   │ │
│  │      }                                                                   │ │
│  │    ]                                                                     │ │
│  └──────────────────────────────────────────────────────────────────────────┘ │
│                                                                                 │
│  ┌──────────────────────────────────────────────────────────────────────────┐ │
│  │  Action Status (NEW)                                                     │ │
│  │                                                                          │ │
│  │  action:status:{actionId} → {                                            │ │
│  │    status: "pending" | "processing" | "completed" | "failed",           │ │
│  │    assignedTo: "local",                                                  │ │
│  │    processedBy: "miadi-code:instance-42",                                │ │
│  │    startedAt: "2026-02-12T08:07:35Z",                                    │  │
│  │    completedAt: "2026-02-12T08:08:12Z",                                  │  │
│  │    result: { /* processing output */ }                                   │  │
│  │  } (TTL: 7 days)                                                         │  │
│  └──────────────────────────────────────────────────────────────────────────┘ │
│                                                                                 │
│  ┌──────────────────────────────────────────────────────────────────────────┐ │
│  │  Local Heartbeat (NEW)                                                   │ │
│  │                                                                          │ │
│  │  agent:heartbeat:local → {                                               │ │
│  │    instanceId: "miadi-code:office-1",                                    │ │
│  │    status: "online",                                                     │ │
│  │    lastSeen: "2026-02-12T08:09:00Z",                                     │ │
│  │    capabilities: ["three-universe", "narrative-beats"],                  │ │
│  │    queuePosition: 3                                                      │ │
│  │  } (TTL: 5 minutes, refreshed on each heartbeat)                         │ │
│  └──────────────────────────────────────────────────────────────────────────┘ │
│                                                                                 │
└─────────────────────────────────┬───────────────────────────────────────────────┘
                                  │
                                  │ Polling (HTTP) + Redis access
                                  │ Local reads queue, writes status
                                  ▼
┌─────────────────────────────────────────────────────────────────────────────────┐
│                         LOCAL SERVER AGENT                                      │
│                           (miadi-code)                                          │
│                     (May be offline when office closed)                         │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  Queue Poller Service (NEW)                                             │  │
│  │                                                                         │  │
│  │  while (polling) {                                                      │  │
│  │    1. GET /api/queue/actions/next                                       │  │
│  │    2. Receive action → {actionId, eventId, payload}                     │  │
│  │    3. Mark processing in Redis                                          │  │
│  │    4. Process through three-universe lens                               │  │
│  │    5. Create narrative beats, structural charts                         │  │
│  │    6. POST /api/queue/actions/{actionId}/complete                       │  │
│  │    7. Wait 5 seconds, repeat                                            │  │
│  │  }                                                                      │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  Heartbeat Sender (NEW)                                                 │  │
│  │                                                                         │  │
│  │  setInterval(() => {                                                    │  │
│  │    POST /api/sync/status                                                │  │
│  │    {                                                                    │  │
│  │      instanceId: "miadi-code:office-1",                                 │  │
│  │      status: "online",                                                  │  │
│  │      capabilities: ["three-universe", "narrative-beats"]                │  │
│  │    }                                                                    │  │
│  │  }, 60000) // Every minute                                              │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  Three-Universe Processor (Existing, Enhanced)                          │  │
│  │                                                                         │  │
│  │  ┌────────────────────────────────────────────────────────────────┐    │  │
│  │  │  🔧 Engineer (Mia)                                             │    │  │
│  │  │  • Technical classification                                    │    │  │
│  │  │  • Priority determination                                      │    │  │
│  │  │  • API impact analysis                                         │    │  │
│  │  └────────────────────────────────────────────────────────────────┘    │  │
│  │                                                                         │  │
│  │  ┌────────────────────────────────────────────────────────────────┐    │  │
│  │  │  🙏 Ceremony (Ava8)                                            │    │  │
│  │  │  • Relational implications                                     │    │  │
│  │  │  • Seven-generation impact                                     │    │  │
│  │  │  • K'é relationship mapping                                    │    │  │
│  │  └────────────────────────────────────────────────────────────────┘    │  │
│  │                                                                         │  │
│  │  ┌────────────────────────────────────────────────────────────────┐    │  │
│  │  │  📚 Story Engine (Miette)                                      │    │  │
│  │  │  • Narrative function (inciting incident, climax, etc.)        │    │  │
│  │  │  • Act positioning                                             │    │  │
│  │  │  • Character arc tracking                                      │    │  │
│  │  └────────────────────────────────────────────────────────────────┘    │  │
│  │                                                                         │  │
│  │  → Creates narrative beats, structural tension charts                  │  │
│  │  → Stores in local + syncs to cloud Redis                              │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐  │
│  │  Local Webhook Hooks (Existing)                                        │  │
│  │                                                                         │  │
│  │  .github-hooks/                                                         │  │
│  │    issues       → Execute on issue events                               │  │
│  │    push         → Execute on push events                                │  │
│  │    *            → Execute on all events                                 │  │
│  │                                                                         │  │
│  │  • Receives full webhook via stdin                                      │  │
│  │  • Can invoke narrative-bridge, create charts, etc.                     │  │
│  └─────────────────────────────────────────────────────────────────────────┘  │
│                                                                                 │
└─────────────────────────────────────────────────────────────────────────────────┘
\`\`\`

## Flow Diagrams

### Flow 1: Local Agent Online (Real-Time Processing)

\`\`\`
Time: T0
GitHub → Webhook → Vercel Cloud
                   ↓
                   1. Validate & Store
                   2. Create action in queue
                   3. Check local heartbeat
                   4. Local is ONLINE (last seen <2 min)
                   ↓
Time: T0 + 5s
Local → Poll queue → GET /api/queue/actions/next
                     ↓
                     Receive action {actionId, payload}
                     ↓
Time: T0 + 7s
Local → Process through three-universe lens
        ↓
        Create narrative beats
        Store structural charts
        ↓
Time: T0 + 45s
Local → POST /api/queue/actions/{actionId}/complete
        ↓
        Cloud removes action from queue
        Marks status as "completed"
        ↓
Done ✅
\`\`\`

**Total Latency**: ~45 seconds from webhook to completion

### Flow 2: Local Agent Offline (Queue Accumulation)

\`\`\`
Time: T0
GitHub → Webhook → Vercel Cloud
                   ↓
                   1. Validate & Store
                   2. Create action in queue
                   3. Check local heartbeat
                   4. Local is OFFLINE (last seen >2 min OR no heartbeat)
                   ↓
                   Action stays in queue: actions:pending:local
                   Status: "pending"
                   ↓
Time: T0 + 1 hour
Another webhook arrives
                   ↓
                   Another action added to queue
                   Queue size: 2
                   ↓
Time: T0 + 2 hours
More webhooks arrive
                   ↓
                   Queue size: 15
                   All marked "pending"
                   ↓
Time: T0 + 8 hours (Office opens, local comes online)
Local → POST /api/sync/status
        {status: "online", instanceId: "miadi-code:office-1"}
        ↓
        Cloud recognizes local is back
        ↓
Time: T0 + 8 hours + 5s
Local → Poll queue → GET /api/queue/actions/next
                     ↓
                     Receive oldest action (T0)
                     ↓
Local → Process action
        POST /api/queue/actions/{actionId}/complete
        ↓
Time: T0 + 8 hours + 50s
Local → Poll queue → GET /api/queue/actions/next
        ↓
        Receive next action (T0 + 1 hour)
        ↓
        Repeat until queue empty
        ↓
Time: T0 + 8 hours + 15 minutes
Queue cleared ✅
All 15 actions processed
\`\`\`

**Result**: No webhooks lost, all processed when local available

### Flow 3: Action Failure & Retry

\`\`\`
Time: T0
Local → Process action
        ↓
        ❌ Error: narrative-bridge unavailable
        ↓
        POST /api/queue/actions/{actionId}/failed
        {willRetry: true, error: "Connection refused"}
        ↓
        Cloud increments attempts: 1
        Re-adds to queue with delay (1 minute)
        Status: "failed" → "pending"
        ↓
Time: T0 + 1 minute
Local → Poll queue → GET /api/queue/actions/next
                     ↓
                     Receive same action (retry)
                     ↓
Local → Process action
        ↓
        ❌ Error again: narrative-bridge still down
        ↓
        Cloud increments attempts: 2
        Re-adds to queue with delay (1 minute)
        ↓
Time: T0 + 2 minutes
Local → Poll queue → GET /api/queue/actions/next
                     ↓
                     Receive same action (retry)
                     ↓
Local → Process action
        ↓
        ✅ Success: narrative-bridge back up
        ↓
        POST /api/queue/actions/{actionId}/complete
        ↓
        Cloud removes from queue
        Status: "completed"
        ↓
Done ✅
\`\`\`

**Result**: Automatic retry on transient failures, max 3 attempts

---

## Data Flow

### Webhook → Redis → Local → Redis (Full Cycle)

\`\`\`
┌────────────────┐
│ GitHub Webhook │
└───────┬────────┘
        │ Raw JSON payload
        ▼
┌────────────────────────────────────────────────────┐
│ Vercel: /api/ceremony/webhook/github               │
│                                                     │
│ • Validate signature                                │
│ • Parse payload                                     │
└────────┬───────────────────────────────────────────┘
         │
         ├─────────────────────────────────────────────┐
         │                                             │
         ▼                                             ▼
┌────────────────────────┐                 ┌──────────────────────┐
│ Redis: Raw Webhook     │                 │ GitHubWebhookETL     │
│                        │                 │                      │
│ github:webhook:{ts}    │                 │ Transform payload    │
│ TTL: 7 days            │                 │ to agent-friendly    │
└────────────────────────┘                 └──────────┬───────────┘
                                                      │
                                                      ▼
                                           ┌───────────────────────┐
                                           │ Redis: Agent Data     │
                                           │                       │
                                           │ Workspace.{owner}.    │
                                           │   {repo}:{type}.{id}  │
                                           │ TTL: 30 days          │
                                           └──────────┬────────────┘
                                                      │
                                                      ▼
                                           ┌───────────────────────┐
                                           │ Redis: Action Queue   │
                                           │                       │
                                           │ actions:pending:local │
                                           │ + action:status:{id}  │
                                           └──────────┬────────────┘
                                                      │
                                                      │ Polling
                                                      ▼
                                           ┌───────────────────────┐
                                           │ Local: Queue Poller   │
                                           │                       │
                                           │ GET /api/queue/       │
                                           │   actions/next        │
                                           └──────────┬────────────┘
                                                      │
                                                      ▼
                                           ┌───────────────────────┐
                                           │ Local: Three-Universe │
                                           │ Processing            │
                                           │                       │
                                           │ • Engineer (Mia)      │
                                           │ • Ceremony (Ava8)     │
                                           │ • Story (Miette)      │
                                           └──────────┬────────────┘
                                                      │
                                                      ▼
                                           ┌───────────────────────┐
                                           │ Local: Output         │
                                           │                       │
                                           │ • Narrative beats     │
                                           │ • Structural charts   │
                                           │ • Processing result   │
                                           └──────────┬────────────┘
                                                      │
                                                      ▼
                                           ┌───────────────────────┐
                                           │ Redis: Result Storage │
                                           │                       │
                                           │ ncp:beat:{id}         │
                                           │ stc:chart:{id}        │
                                           │ action:status:{id}    │
                                           │   → "completed"       │
                                           └───────────────────────┘
\`\`\`

---

## Key Design Decisions

### 1. Why Redis for Coordination?

**Already in use**: Platform uses Upstash Redis for all storage
**Persistent queue**: Sorted sets provide reliable queue with ordering
**Shared state**: Both cloud and local can access same data
**TTL support**: Automatic cleanup of old actions

### 2. Why Polling Instead of Pub/Sub?

**Upstash limitation**: REST API doesn't support native pub/sub
**Simplicity**: Polling is easier to implement and debug
**Resilience**: Polling works even if connection interrupted
**Acceptable latency**: 5-second poll interval is fast enough

### 3. Why Heartbeat System?

**Online detection**: Cloud needs to know if local is alive
**Routing logic**: Determines whether to queue or fail fast
**Monitoring**: Dashboard can show local status
**TTL-based**: Automatic offline detection if heartbeat stops

### 4. Why Action Queue Not Event Queue?

**Granularity**: Actions are processing tasks, not just events
**Status tracking**: Can track "pending", "processing", "completed"
**Retry logic**: Failed actions can be re-queued
**Priority**: Actions can have priority, events are all equal

### 5. Why Not Fix QStash?

**Unknown root cause**: QStash "NEVER WORKED ACCEPTABLY"
**Complexity**: QStash requires public URLs, signature verification, callbacks
**Control**: Queue system gives full control over retry logic and timing
**Cost**: Redis-based queue uses existing infrastructure

---

## Security Considerations

### GitHub Webhook Validation

- ✅ Already implemented: Signature verification with `x-hub-signature-256`
- ✅ Prevents replay attacks and spoofing

### API Authentication

- ⚠️ **Current**: Writer token (`ITERAX_TOKEN_WRITER`) required for actions
- ⚠️ **Local access**: Local agent needs same token as cloud
- ⚠️ **Risk**: Token stored in local environment

**Recommendation**: Use separate tokens for cloud and local, with different permissions.

### Action Queue Access

- ⚠️ **Current**: Anyone with Redis access can read/modify queue
- ⚠️ **Local only**: Only local agent should process queue

**Recommendation**: Add `assignedTo` field to actions, validate in `/api/queue/actions/next`.

### Heartbeat Spoofing

- ⚠️ **Risk**: Malicious actor could send fake heartbeats
- ⚠️ **Impact**: Could prevent real local agent from being detected

**Recommendation**: Require authentication for heartbeat endpoint.

---

## Monitoring Queries

### Check Queue Health

\`\`\`bash
# Queue size
redis-cli ZCARD actions:pending:local

# Oldest action
redis-cli ZRANGE actions:pending:local 0 0 WITHSCORES

# Actions by status
redis-cli KEYS "action:status:*" | xargs redis-cli MGET | jq '.status' | sort | uniq -c

# Local agent status
redis-cli GET agent:heartbeat:local
\`\`\`

### Performance Metrics

\`\`\`bash
# Average processing time
redis-cli KEYS "action:status:*" | while read key; do
  redis-cli HGET $key completedAt
  redis-cli HGET $key startedAt
done | jq -s 'map(select(. != null)) | map(. / 1000) | add / length'

# Success rate
redis-cli KEYS "action:status:*" | while read key; do
  redis-cli HGET $key status
done | jq -s 'map(select(. == "completed")) | length'
\`\`\`

---

**Last Updated**: 2026-02-12  
**Next**: Implementation planning for Phase 1
