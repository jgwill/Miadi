# Label Inventory Data Structure

> Tracks repository label creation, modification, deletion, and label-to-issue applications across GitHub webhooks with multiverse orchestration.

## Overview

**Captured Webhook Events:**

| Event Type | Action | Description |
|------------|--------|-------------|
| `label` | `created` | New label definition added to repo |
| `label` | `edited` | Label name/description/color changed |
| `label` | `deleted` | Label removed from repo |
| `issues` | `labeled` | Label attached to issue |
| `issues` | `unlabeled` | Label removed from issue |

---

## Redis Key Schema

### 1. Label Registry (per repository)

\`\`\`
Key Pattern: labels:registry:{owner}:{repo}
Type: HASH
TTL: None (persistent)

Fields:
  {label_name} → JSON string containing label metadata
\`\`\`

**Example:**
\`\`\`redis
HSET labels:registry:jgwill:Miadi "actionnable" '{"name":"actionnable","description":"implies that in context of webhook, the Miadi handler will trigger automated non-interactive agents","color":"0E8A16","created_at":"2025-12-20T11:15:00Z","created_by":"jgwill","updated_at":null,"status":"active"}'
\`\`\`

**Lifecycle Operations:**
- **Created:** `HSET labels:registry:{owner}:{repo} {name} {json}`
- **Edited:** `HGET` → modify → `HSET` (update `updated_at`, track name changes)
- **Deleted:** `HSET` with `status: "deleted"` (soft delete for history preservation)

---

### 2. Label Application Log (append-only)

\`\`\`
Key Pattern: labels:applied:{owner}:{repo}
Type: LIST (LPUSH for newest first)
TTL: 90 days (configurable)

Elements: JSON strings of application events
\`\`\`

**Example:**
\`\`\`redis
LPUSH labels:applied:jgwill:Miadi '{"label":"actionnable","issue_number":142,"issue_title":"Implement webhook label tracking","action":"labeled","applied_at":"2025-12-20T11:20:00Z","applied_by":"github-actions[bot]"}'
\`\`\`

---

### 3. Label Usage Counter

\`\`\`
Key Pattern: labels:usage:{owner}:{repo}:{label_name}
Type: STRING (integer counter)
TTL: None

Value: Count of times label currently applied (decremented on unlabel)
\`\`\`

**Operations:**
- **labeled:** `INCR labels:usage:{owner}:{repo}:{label_name}`
- **unlabeled:** `DECR labels:usage:{owner}:{repo}:{label_name}`

---

### 4. Cross-Repo Label Index

\`\`\`
Key Pattern: labels:index:{label_name}
Type: SET
TTL: None

Members: Repository slugs using this label
\`\`\`

**Example:**
\`\`\`redis
SADD labels:index:actionnable "jgwill/Miadi" "jgwill/iterax" "jgwill/ocos"
\`\`\`

**Operations:**
- **Label created:** `SADD labels:index:{label_name} {owner}/{repo}`
- **Label deleted:** `SREM labels:index:{label_name} {owner}/{repo}`

---

### 5. Label Rename History

\`\`\`
Key Pattern: labels:renames:{owner}:{repo}
Type: LIST
TTL: None

Elements: JSON rename events (tracks name changes for historical correlation)
\`\`\`

**Example:**
\`\`\`redis
LPUSH labels:renames:jgwill:Miadi '{"old_name":"actionable","new_name":"actionnable","renamed_at":"2025-12-20T12:00:00Z","renamed_by":"jgwill"}'
\`\`\`

---

### 6. Event Processing Queue (transactional)

\`\`\`
Key Pattern: labels:queue:pending
Type: LIST (RPUSH/LPOP for FIFO)
TTL: None

Purpose: Decouple webhook receipt from processing for consistency
\`\`\`

---

## Data Models (TypeScript)

\`\`\`typescript
// Label definition from webhook
interface LabelDefinition {
  name: string;
  description: string | null;
  color: string;           // 6-char hex without #
  created_at: string;      // ISO 8601
  created_by: string;      // GitHub username
  updated_at: string | null;
  status: 'active' | 'deleted';
  previous_names?: string[]; // Track renames
}

// Label application event
interface LabelApplicationEvent {
  label: string;
  issue_number: number;
  issue_title: string;
  action: 'labeled' | 'unlabeled';
  applied_at: string;      // ISO 8601
  applied_by: string;      // GitHub username
  repository: string;      // owner/repo
}

// Label lifecycle event (for edits/deletes)
interface LabelLifecycleEvent {
  event_type: 'created' | 'edited' | 'deleted';
  label_name: string;
  previous_name?: string;  // For renames
  previous_description?: string;
  previous_color?: string;
  timestamp: string;
  actor: string;
  repository: string;
}

// Repository label inventory (computed view)
interface RepoLabelInventory {
  repository: string;
  labels: LabelDefinition[];
  total_applications: number;
  last_updated: string;
}

// Cross-repo label summary
interface CrossRepoLabelSummary {
  label_name: string;
  repositories: string[];
  total_repos: number;
  total_applications: number;
}
\`\`\`

---

## Webhook Event Structures

### Event 1: Label Created

**GitHub Event Type:** `label`
**Action:** `created`

\`\`\`json
{
  "action": "created",
  "label": {
    "id": 1234567890,
    "node_id": "LA_kwDOBk...",
    "url": "https://api.github.com/repos/jgwill/Miadi/labels/actionnable",
    "name": "actionnable",
    "description": "implies that in context of webhook, the Miadi handler will trigger automated non-interactive agents",
    "color": "0E8A16",
    "default": false
  },
  "repository": {
    "full_name": "jgwill/Miadi"
  },
  "sender": {
    "login": "jgwill"
  }
}
\`\`\`

### Event 2: Label Edited (renamed)

**GitHub Event Type:** `label`
**Action:** `edited`

\`\`\`json
{
  "action": "edited",
  "label": {
    "name": "actionnable",
    "description": "updated description",
    "color": "0E8A16"
  },
  "changes": {
    "name": {
      "from": "actionable"
    }
  },
  "repository": {
    "full_name": "jgwill/Miadi"
  },
  "sender": {
    "login": "jgwill"
  }
}
\`\`\`

### Event 3: Label Deleted

**GitHub Event Type:** `label`
**Action:** `deleted`

\`\`\`json
{
  "action": "deleted",
  "label": {
    "name": "deprecated-label",
    "description": "...",
    "color": "CCCCCC"
  },
  "repository": {
    "full_name": "jgwill/Miadi"
  },
  "sender": {
    "login": "jgwill"
  }
}
\`\`\`

### Event 4: Label Applied to Issue

**GitHub Event Type:** `issues`
**Action:** `labeled`

\`\`\`json
{
  "action": "labeled",
  "issue": {
    "number": 142,
    "title": "Implement webhook label tracking",
    "labels": [
      {"name": "actionnable", "color": "0E8A16"}
    ]
  },
  "label": {
    "name": "actionnable",
    "description": "...",
    "color": "0E8A16"
  },
  "repository": {
    "full_name": "jgwill/Miadi"
  },
  "sender": {
    "login": "github-actions[bot]"
  }
}
\`\`\`

### Event 5: Label Removed from Issue

**GitHub Event Type:** `issues`
**Action:** `unlabeled`

\`\`\`json
{
  "action": "unlabeled",
  "issue": {
    "number": 142,
    "title": "Implement webhook label tracking"
  },
  "label": {
    "name": "actionnable"
  },
  "repository": {
    "full_name": "jgwill/Miadi"
  },
  "sender": {
    "login": "jgwill"
  }
}
\`\`\`

---

## Event Processing Logic

### Processing Pipeline

\`\`\`
┌─────────────────────────────────────────────────────────────────┐
│  GitHub Webhook                                                  │
└──────────────────────────┬──────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  /api/workflow/webhook                                          │
│  ├─ Validate signature                                          │
│  ├─ Parse event type + action                                   │
│  └─ RPUSH to labels:queue:pending                               │
└──────────────────────────┬──────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  Queue Processor (atomic operations)                            │
│  ├─ LPOP from labels:queue:pending                              │
│  ├─ Route by event_type + action                                │
│  ├─ Execute Redis MULTI transaction                             │
│  └─ Trigger .github-hooks/label                                 │
└─────────────────────────────────────────────────────────────────┘
\`\`\`

### Action Handlers

**`label.created`:**
\`\`\`
MULTI
  HSET labels:registry:{owner}:{repo} {name} {json}
  SADD labels:index:{name} {owner}/{repo}
EXEC
→ trigger .github-hooks/label
\`\`\`

**`label.edited`:**
\`\`\`
MULTI
  HGET labels:registry:{owner}:{repo} {old_name}
  HDEL labels:registry:{owner}:{repo} {old_name}  # if renamed
  HSET labels:registry:{owner}:{repo} {new_name} {updated_json}
  SREM labels:index:{old_name} {owner}/{repo}     # if renamed
  SADD labels:index:{new_name} {owner}/{repo}     # if renamed
  LPUSH labels:renames:{owner}:{repo} {rename_event}
EXEC
\`\`\`

**`label.deleted`:**
\`\`\`
MULTI
  HGET labels:registry:{owner}:{repo} {name}
  HSET labels:registry:{owner}:{repo} {name} {json_with_status_deleted}
  SREM labels:index:{name} {owner}/{repo}
EXEC
\`\`\`

**`issues.labeled`:**
\`\`\`
MULTI
  LPUSH labels:applied:{owner}:{repo} {event_json}
  INCR labels:usage:{owner}:{repo}:{label_name}
EXEC
→ check if label == "actionnable" → trigger multiverse cascade
\`\`\`

**`issues.unlabeled`:**
\`\`\`
MULTI
  LPUSH labels:applied:{owner}:{repo} {event_json}
  DECR labels:usage:{owner}:{repo}:{label_name}
EXEC
\`\`\`

---

## Data Consistency Guarantees

### Atomic Operations
- All multi-key updates wrapped in Redis `MULTI/EXEC`
- Queue-based processing ensures sequential event handling
- Idempotent handlers (re-processing same event produces same state)

### Rename Correlation
- `labels:renames:{owner}:{repo}` maintains full rename chain
- Historical `labels:applied` entries retain original label name (point-in-time accuracy)
- Query layer can resolve `current_name` via rename history

### Soft Deletes
- Deleted labels marked `status: "deleted"` rather than removed
- Preserves ability to query historical usage
- `labels:index` updates immediately (cross-repo queries reflect current state)

---

## API Endpoints

### Registry

**GET `/api/labels/registry/{owner}/{repo}`**
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "labels": [
    {"name": "actionnable", "description": "...", "color": "0E8A16", "status": "active"}
  ],
  "count": 15
}
\`\`\`

### Usage Statistics

**GET `/api/labels/usage/{owner}/{repo}`**
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "usage": {
    "actionnable": 12,
    "bug": 45,
    "enhancement": 23
  }
}
\`\`\`

### Cross-Repo Index

**GET `/api/labels/cross-repo/{label_name}`**
\`\`\`json
{
  "label": "actionnable",
  "repositories": ["jgwill/Miadi", "jgwill/iterax"],
  "total_repos": 2,
  "total_applications": 27
}
\`\`\`

### Application History

**GET `/api/labels/applications/{owner}/{repo}?limit=50&label=actionnable`**
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "events": [
    {
      "label": "actionnable",
      "issue_number": 142,
      "issue_title": "Implement webhook label tracking",
      "action": "labeled",
      "applied_at": "2025-12-20T11:20:00Z",
      "applied_by": "github-actions[bot]"
    }
  ],
  "total": 1
}
\`\`\`

### Rename History

**GET `/api/labels/renames/{owner}/{repo}`**
\`\`\`json
{
  "repository": "jgwill/Miadi",
  "renames": [
    {"old_name": "actionable", "new_name": "actionnable", "renamed_at": "2025-12-20T12:00:00Z"}
  ]
}
\`\`\`

---

## Hook Script Environment Variables

For `.github-hooks/label`:

| Variable | Description |
|----------|-------------|
| `WEBHOOK_EVENT_TYPE` | `label` |
| `WEBHOOK_ACTION` | `created`, `edited`, `deleted` |
| `WEBHOOK_REPOSITORY` | `owner/repo` |
| `WEBHOOK_LABEL_NAME` | Current label name |
| `WEBHOOK_LABEL_DESCRIPTION` | Label description |
| `WEBHOOK_LABEL_COLOR` | 6-char hex |
| `WEBHOOK_LABEL_PREVIOUS_NAME` | Previous name (if renamed) |
| `WEBHOOK_SENDER` | GitHub username of actor |
| `WEBHOOK_TIMESTAMP` | ISO 8601 |

---

## Structural Tension: Actionnable Label

**Current Reality:** Issue exists, awaiting processing
**Desired Outcome:** Automated agent handles the issue without human intervention

### Resolution Flow (Multiverse Cascade)

\`\`\`
                              ┌─────────────────┐
                              │  Label Applied  │
                              │  "actionnable"  │
                              └────────┬────────┘
                                       ▼
                              ┌─────────────────┐
                              │  Hook Triggers  │
                              │ .github-hooks   │
                              └────────┬────────┘
                                       ▼
                              ┌─────────────────┐
                              │  Agent Invoked  │
                              │ Non-Interactive │
                              └────────┬────────┘
                                       │
           ┌───────────────────────────┼───────────────────────────┐
           ▼                           ▼                           ▼
┌─────────────────────┐   ┌─────────────────────┐   ┌─────────────────────┐
│  🔧 ENGINEER WORLD  │   │  🕯️ CEREMONY WORLD  │   │  📖 STORY ENGINE    │
├─────────────────────┤   ├─────────────────────┤   ├─────────────────────┤
│ • CI/CD Pipeline    │   │ • Sacred Pause for  │   │ • Narrative Beat:   │
│   Initiated         │   │   Human Review      │   │   "Catalyst of      │
│ • Service Deploy    │   │   (if threshold)    │   │   Action"           │
│   Triggered         │   │ • Relational        │   │ • Plot Point:       │
│ • Config Updates    │   │   Metric Updated    │   │   "Automated        │
│   Applied           │   │ • Accountability    │   │   Intervention"     │
│ • Test Suite Run    │   │   Log Entry         │   │ • Character Arc:    │
│ • Build Artifact    │   │ • Healing Circle    │   │   Agent as Ally     │
│   Generated         │   │   (if failure)      │   │ • Meta-Episode      │
└──────────┬──────────┘   └──────────┬──────────┘   └──────────┬──────────┘
           │                         │                         │
           └───────────────────────────────────────────────────┘
                                     │
                                     ▼
                           ┌─────────────────────┐
                           │ RESOLUTION REGISTRY │
                           ├─────────────────────┤
                           │ • Issue State → ✓   │
                           │ • Label Removed     │
                           │ • Trace Logged      │
                           │ • Story Arc Updated │
                           └─────────────────────┘
\`\`\`

### Universe-Specific Triggers

**🔧 Engineer World:**
\`\`\`typescript
interface EngineerWorldAction {
  pipeline_id?: string;        // CI/CD run ID
  deployment_target?: string;  // service/environment
  artifacts?: string[];        // generated build outputs
  test_results?: {
    passed: number;
    failed: number;
    skipped: number;
  };
}
\`\`\`

**🕯️ Ceremony World:**
\`\`\`typescript
interface CeremonyWorldAction {
  sacred_pause_triggered: boolean;  // human review checkpoint
  relational_metric: string;        // accountability measure
  healing_required: boolean;        // failure recovery protocol
  participants?: string[];          // humans notified/involved
}
\`\`\`

**📖 Story Engine World:**
\`\`\`typescript
interface StoryEngineAction {
  narrative_beat: string;           // "The Catalyst of Action"
  plot_element: 'inciting_incident' | 'rising_action' | 'climax' | 'resolution';
  character_role: 'protagonist' | 'ally' | 'mentor' | 'catalyst';
  episode_id?: string;              // linked story episode
  meta_narrative?: string;          // overarching theme
}
\`\`\`

---

## High-Level Orchestration

### Multiverse Hook Integration

\`\`\`
┌──────────────────────────────────────────────────────────────────────────┐
│                        WEBHOOK ORCHESTRATION LAYER                        │
├──────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  .github-hooks/label                                                     │
│       │                                                                  │
│       ├──► Redis Transaction (labels:registry, labels:index, etc.)      │
│       │                                                                  │
│       └──► [actionnable detected?]                                       │
│                  │                                                       │
│                  ├──► POST /api/ceremony/agent/invoke                    │
│                  │         │                                             │
│                  │         ├──► Engineer Universe: /api/ci/trigger       │
│                  │         ├──► Ceremony Universe: /api/ceremony/pause   │
│                  │         └──► Story Universe: /api/story/beat          │
│                  │                                                       │
│                  └──► Langfuse Trace: coaia_fuse_trace_create            │
│                              │                                           │
│                              └──► Observation per universe               │
│                                                                          │
└──────────────────────────────────────────────────────────────────────────┘
\`\`\`

### Agent Dispatch Logic (in hook)

\`\`\`bash
# .github-hooks/label (excerpt)
if [[ "$WEBHOOK_LABEL_NAME" == "actionnable" && "$WEBHOOK_ACTION" == "created" ]]; then
  # 🔧 Engineer World: Trigger technical pipeline
  curl -X POST "$MIADI_API/api/ci/trigger" \
    -H "Content-Type: application/json" \
    -d '{"repository":"'"$WEBHOOK_REPOSITORY"'","label":"actionnable"}'

  # 🕯️ Ceremony World: Log relational accountability
  curl -X POST "$MIADI_API/api/ceremony/log" \
    -H "Content-Type: application/json" \
    -d '{"event":"agent_triggered","actor":"'"$WEBHOOK_SENDER"'"}'

  # 📖 Story Engine: Create narrative beat
  curl -X POST "$MIADI_API/api/story/beat" \
    -H "Content-Type: application/json" \
    -d '{"beat":"The Catalyst of Action","trigger":"actionnable_label"}'
fi
\`\`\`

---

## Cross-Repo Label Index: Usage Scenarios

### Scenario 1: Organization-Wide Policy Enforcement

When `security-review-required` label exists across multiple repos:
\`\`\`redis
SMEMBERS labels:index:security-review-required
# Returns: ["jgwill/Miadi", "jgwill/iterax", "jgwill/ocos"]
\`\`\`
**Use:** Generate compliance report showing which repos require security reviews before merge.

### Scenario 2: Cross-Repo Automation Cascade

When `actionnable` label triggers agent in `jgwill/Miadi`:
\`\`\`
1. Agent checks: SMEMBERS labels:index:actionnable
2. Finds related repos with same label
3. Cross-references issues in those repos
4. Creates linked sub-issues or updates dependency graph
\`\`\`

### Scenario 3: Multiverse Synchronization

Story Engine queries cross-repo index to find narrative threads:
\`\`\`typescript
// Find all repos participating in "security-narrative" arc
const repos = await redis.smembers('labels:index:security-narrative');
for (const repo of repos) {
  const recentApplications = await redis.lrange(`labels:applied:${repo}`, 0, 10);
  // Weave narrative from cross-repo label applications
}
\`\`\`

### Scenario 4: Ceremonial Accountability Audit

Ceremony World generates relational audit by scanning cross-repo usage:
\`\`\`typescript
const auditLabels = ['needs-human-review', 'sacred-pause', 'healing-required'];
for (const label of auditLabels) {
  const repos = await redis.smembers(`labels:index:${label}`);
  // Aggregate usage counts across repos for relational metrics
}
\`\`\`

---

This creates a webhook-driven automation pipeline where the `actionnable` label serves as the trigger for autonomous agent execution across all three universes of the multiverse.
