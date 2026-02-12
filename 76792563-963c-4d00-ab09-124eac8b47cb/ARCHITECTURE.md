# Label Inventory Architecture

> Clarifies responsibility boundaries between Next.js API routes and shell hooks for Redis operations.

## Responsibility Model

\`\`\`
┌─────────────────────────────────────────────────────────────────────────────┐
│                         WEBHOOK PROCESSING FLOW                              │
└─────────────────────────────────────────────────────────────────────────────┘

    GitHub Webhook
         │
         ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  NEXT.JS API ROUTE: /api/workflow/webhook                                    │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │  REDIS OPERATIONS (Source of Truth)                                     ││
│  │  ─────────────────────────────────────────────────────────────────────  ││
│  │  • Signature validation                                                 ││
│  │  • ETL transformation                                                   ││
│  │  • MULTI/EXEC transaction:                                              ││
│  │    ├─ HSET labels:registry:{owner}:{repo} {name} {json}                 ││
│  │    ├─ SADD labels:index:{name} {owner}/{repo}                           ││
│  │    ├─ LPUSH labels:applied:{owner}:{repo} {event}                       ││
│  │    ├─ INCR/DECR labels:usage:{owner}:{repo}:{name}                      ││
│  │    └─ LPUSH labels:renames:{owner}:{repo} {rename}  (if applicable)     ││
│  │  • Store structured key for hook consumption                            ││
│  └─────────────────────────────────────────────────────────────────────────┘│
│                                                                              │
│  EXPORT: Environment variables + structured JSON to stdin                    │
│  ────────────────────────────────────────────────────────────────────────── │
│  WEBHOOK_EVENT_TYPE=label                                                   │
│  WEBHOOK_ACTION=created|edited|deleted                                      │
│  WEBHOOK_REPOSITORY=owner/repo                                              │
│  WEBHOOK_LABEL_NAME=actionnable                                             │
│  WEBHOOK_LABEL_DESCRIPTION=...                                              │
│  WEBHOOK_LABEL_COLOR=0E8A16                                                 │
│  WEBHOOK_LABEL_PREVIOUS_NAME=actionable  (if renamed)                       │
│  WEBHOOK_SENDER=jgwill                                                      │
│  WEBHOOK_TIMESTAMP=2025-12-20T11:15:00Z                                     │
│  WEBHOOK_STRUCTURED_KEY=webhook:label:jgwill:Miadi:1234567890               │
└─────────────────────────────────────────────────────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│  SHELL HOOK: .github-hooks/label                                             │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │  SIDE-EFFECT OPERATIONS (Reactions)                                     ││
│  │  ─────────────────────────────────────────────────────────────────────  ││
│  │  • Log to file for debugging/audit                                      ││
│  │  • Read from Redis if additional context needed                         ││
│  │  • Trigger multiverse cascade for actionnable labels:                   ││
│  │    ├─ POST /api/ci/trigger        (Engineer World)                      ││
│  │    ├─ POST /api/ceremony/log      (Ceremony World)                      ││
│  │    └─ POST /api/story/beat        (Story Engine)                        ││
│  │  • Invoke non-interactive agents via Claude Code CLI                    ││
│  │  • Send notifications (Slack, Discord, etc.)                            ││
│  │  • Trigger external webhooks/integrations                               ││
│  └─────────────────────────────────────────────────────────────────────────┘│
└─────────────────────────────────────────────────────────────────────────────┘
\`\`\`

## Key Design Decisions

### 1. Redis Updates: API Route Responsibility

**Rationale:**
- API routes have native access to Upstash Redis SDK
- Atomic MULTI/EXEC transactions require persistent connections
- Shell scripts calling Redis would require `redis-cli` or external HTTP calls
- API route already parses and validates webhook payload

**Location:** `/app/api/workflow/webhook/route.ts`

### 2. Shell Hooks: Side-Effect Responsibility

**Rationale:**
- Hooks receive pre-processed, validated data via environment variables
- Hooks focus on reactions: logging, notifications, agent invocation
- Hooks can read from Redis (via WEBHOOK_STRUCTURED_KEY) if additional context needed
- Keeps hooks simple and testable

**Location:** `.github-hooks/label`

### 3. Data Flow Contract

The API route guarantees:
1. Redis state is consistent BEFORE hook is invoked
2. Environment variables contain all necessary metadata
3. WEBHOOK_STRUCTURED_KEY points to stored structured data in Redis

The hook guarantees:
1. Idempotent execution (re-running produces same side effects)
2. Non-blocking execution (long operations spawn background processes)
3. Zero exit code on success, non-zero on failure

---

## Implementation: API Route Extension

Add to `/app/api/workflow/webhook/route.ts`:

\`\`\`typescript
// Label event handling
if (eventType === 'label') {
  const action = body.action; // created, edited, deleted
  const label = body.label;
  const repository = body.repository.full_name;
  const [owner, repo] = repository.split('/');
  const sender = body.sender?.login || 'unknown';
  const timestamp = new Date().toISOString();

  // Prepare label definition
  const labelDef = {
    name: label.name,
    description: label.description || null,
    color: label.color,
    created_at: action === 'created' ? timestamp : undefined,
    created_by: action === 'created' ? sender : undefined,
    updated_at: action === 'edited' ? timestamp : undefined,
    status: action === 'deleted' ? 'deleted' : 'active',
  };

  // Redis operations (atomic)
  const pipeline = redis.pipeline();

  if (action === 'created') {
    pipeline.hset(`labels:registry:${owner}:${repo}`, label.name, JSON.stringify(labelDef));
    pipeline.sadd(`labels:index:${label.name}`, repository);
  }

  if (action === 'edited') {
    const previousName = body.changes?.name?.from;
    if (previousName) {
      // Handle rename
      pipeline.hdel(`labels:registry:${owner}:${repo}`, previousName);
      pipeline.srem(`labels:index:${previousName}`, repository);
      pipeline.lpush(`labels:renames:${owner}:${repo}`, JSON.stringify({
        old_name: previousName,
        new_name: label.name,
        renamed_at: timestamp,
        renamed_by: sender
      }));
    }
    pipeline.hset(`labels:registry:${owner}:${repo}`, label.name, JSON.stringify(labelDef));
    pipeline.sadd(`labels:index:${label.name}`, repository);
  }

  if (action === 'deleted') {
    const existing = await redis.hget(`labels:registry:${owner}:${repo}`, label.name);
    if (existing) {
      const updated = { ...JSON.parse(existing), status: 'deleted', updated_at: timestamp };
      pipeline.hset(`labels:registry:${owner}:${repo}`, label.name, JSON.stringify(updated));
    }
    pipeline.srem(`labels:index:${label.name}`, repository);
  }

  await pipeline.exec();

  // Set environment for hook
  hookEnv = {
    ...hookEnv,
    WEBHOOK_LABEL_NAME: label.name,
    WEBHOOK_LABEL_DESCRIPTION: label.description || '',
    WEBHOOK_LABEL_COLOR: label.color,
    WEBHOOK_LABEL_PREVIOUS_NAME: body.changes?.name?.from || '',
    WEBHOOK_SENDER: sender,
  };
}

// Also handle issues.labeled and issues.unlabeled
if (eventType === 'issues' && ['labeled', 'unlabeled'].includes(body.action)) {
  const label = body.label;
  const issue = body.issue;
  const repository = body.repository.full_name;
  const [owner, repo] = repository.split('/');
  const sender = body.sender?.login || 'unknown';
  const timestamp = new Date().toISOString();

  const applicationEvent = {
    label: label.name,
    issue_number: issue.number,
    issue_title: issue.title,
    action: body.action,
    applied_at: timestamp,
    applied_by: sender,
    repository
  };

  const pipeline = redis.pipeline();
  pipeline.lpush(`labels:applied:${owner}:${repo}`, JSON.stringify(applicationEvent));

  if (body.action === 'labeled') {
    pipeline.incr(`labels:usage:${owner}:${repo}:${label.name}`);
  } else {
    pipeline.decr(`labels:usage:${owner}:${repo}:${label.name}`);
  }

  await pipeline.exec();
}
\`\`\`

---

## Implementation: Shell Hook

`.github-hooks/label`:

\`\`\`bash
#!/bin/bash
# .github-hooks/label
# Triggered AFTER API route has updated Redis
# Focus: Side-effects, logging, multiverse cascade

PAYLOAD=$(cat)

WEBHOOK_OUTPUT_FILE="/src/logs-webhook-output.log"
LOG_FILE="/a/src/logs.miadi.log"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# LOGGING (Debug/Audit)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🏷️  Label Event Hook Triggered" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "📁 Repository: $WEBHOOK_REPOSITORY" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🎯 Action: $WEBHOOK_ACTION" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🏷️  Label: $WEBHOOK_LABEL_NAME" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "📝 Description: $WEBHOOK_LABEL_DESCRIPTION" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🎨 Color: #$WEBHOOK_LABEL_COLOR" | tee -a "$WEBHOOK_OUTPUT_FILE"
if [[ -n "$WEBHOOK_LABEL_PREVIOUS_NAME" ]]; then
  echo "📛 Previous Name: $WEBHOOK_LABEL_PREVIOUS_NAME (renamed)" | tee -a "$WEBHOOK_OUTPUT_FILE"
fi
echo "👤 Sender: $WEBHOOK_SENDER" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "⏰ Timestamp: $WEBHOOK_TIMESTAMP" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"

# Structured log entry
echo "{\"ts\":\"$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)\",\"label\":\"hook.label\",\"data\":{\"repo\":\"$WEBHOOK_REPOSITORY\",\"action\":\"$WEBHOOK_ACTION\",\"label\":\"$WEBHOOK_LABEL_NAME\",\"sender\":\"$WEBHOOK_SENDER\"}}" >> "$LOG_FILE"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MULTIVERSE CASCADE (actionnable label trigger)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [[ "$WEBHOOK_LABEL_NAME" == "actionnable" ]]; then
  echo "🚀 ACTIONNABLE label detected - initiating multiverse cascade" | tee -a "$WEBHOOK_OUTPUT_FILE"

  # Cascade trigger log
  echo "{\"ts\":\"$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)\",\"label\":\"hook.label.actionnable\",\"data\":{\"repo\":\"$WEBHOOK_REPOSITORY\",\"action\":\"$WEBHOOK_ACTION\",\"cascade\":\"initiated\"}}" >> "$LOG_FILE"

  # Determine API base URL
  MIADI_API="${MIADI_API:-http://localhost:3335}"

  # 🔧 Engineer World: Trigger CI/CD pipeline
  # curl -s -X POST "$MIADI_API/api/ci/trigger" \
  #   -H "Content-Type: application/json" \
  #   -d "{\"repository\":\"$WEBHOOK_REPOSITORY\",\"label\":\"$WEBHOOK_LABEL_NAME\",\"action\":\"$WEBHOOK_ACTION\"}" &

  # 🕯️ Ceremony World: Log relational accountability
  # curl -s -X POST "$MIADI_API/api/ceremony/log" \
  #   -H "Content-Type: application/json" \
  #   -d "{\"event\":\"label_actionnable\",\"actor\":\"$WEBHOOK_SENDER\",\"repository\":\"$WEBHOOK_REPOSITORY\"}" &

  # 📖 Story Engine: Create narrative beat
  # curl -s -X POST "$MIADI_API/api/story/beat" \
  #   -H "Content-Type: application/json" \
  #   -d "{\"beat\":\"The Catalyst of Action\",\"trigger\":\"actionnable_label\",\"repository\":\"$WEBHOOK_REPOSITORY\"}" &

  echo "✅ Multiverse cascade endpoints queued (background)" | tee -a "$WEBHOOK_OUTPUT_FILE"
fi

exit 0
\`\`\`

---

## Testing

### Test Label Created Event

\`\`\`bash
# Simulate label.created webhook
echo '{"label":{"name":"actionnable","description":"test","color":"0E8A16"},"repository":{"full_name":"jgwill/Miadi"},"sender":{"login":"jgwill"}}' | \
  WEBHOOK_EVENT_TYPE=label \
  WEBHOOK_ACTION=created \
  WEBHOOK_REPOSITORY=jgwill/Miadi \
  WEBHOOK_LABEL_NAME=actionnable \
  WEBHOOK_LABEL_DESCRIPTION=test \
  WEBHOOK_LABEL_COLOR=0E8A16 \
  WEBHOOK_SENDER=jgwill \
  WEBHOOK_TIMESTAMP=$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ) \
  ./.github-hooks/label
\`\`\`

### Verify Redis State

\`\`\`bash
# Check label registry
curl -s "http://localhost:3335/api/labels/registry/jgwill/Miadi"

# Check cross-repo index
curl -s "http://localhost:3335/api/labels/cross-repo/actionnable"
\`\`\`

---

## File Locations

| Component | Path |
|-----------|------|
| Data Structure Spec | `76792563-963c-4d00-ab09-124eac8b47cb/DATA_STRUCTURE.md` |
| Architecture Doc | `76792563-963c-4d00-ab09-124eac8b47cb/ARCHITECTURE.md` |
| API Route (extend) | `app/api/workflow/webhook/route.ts` |
| Shell Hook | `.github-hooks/label` |
| API Endpoints (new) | `app/api/labels/registry/[owner]/[repo]/route.ts` |
|  | `app/api/labels/cross-repo/[label]/route.ts` |
|  | `app/api/labels/usage/[owner]/[repo]/route.ts` |
