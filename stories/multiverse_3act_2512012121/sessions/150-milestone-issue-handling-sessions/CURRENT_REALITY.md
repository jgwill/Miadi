# 🔍 Current Reality: Milestone Issue Handling

**Date**: 2026-01-16
**Repo**: miadisabelle/trace-750ce987-8ba1-4848-bf7b-922b3c2e68fb-IAIP-MCP
**Case**: Issue #4 triggered 4 separate Claude sessions

---

## 📊 What Happened

When milestone #1 was created with issue #4, **4 Claude sessions started simultaneously** around `2026-01-10 15:01:24 UTC`.

**Evidence**:
\`\`\`
RESUME-issue-4-PRERUN-1fefe2a6-8d09-40ae-9f75-ae59dfb4fd1e-2601101003.sh
RESUME-issue-4-PRERUN-891370fc-5c6d-4878-94dc-bf17cf958dcb-2601101004.sh
RESUME-issue-4-PRERUN-4395fb27-cb07-468a-a4ba-cefc23600376-2601101005.sh
RESUME-issue-4-PRERUN-5734044f-e30d-471c-b421-956825eab705-2601101005.sh
\`\`\`

All created on `Jan 11 09:39` (same timestamp, different session UUIDs).

---

## 🔬 Root Cause Analysis

### Log Evidence

From `/a/src/logs.miadi.log`:

\`\`\`json
{"ts":"2026-01-10T15:01:24.262Z","action":"milestoned","issue":4}
{"ts":"2026-01-10T15:01:24.281Z","action":"milestoned","issue":4}
{"ts":"2026-01-10T15:01:24.865Z","action":"opened","issue":4}
{"ts":"2026-01-10T15:01:24.962Z","action":"opened","issue":4}
\`\`\`

**Four webhook events within 700ms**:
- 2× `milestoned` events (duplicates)
- 2× `opened` events (duplicates)

### Flow Chain

\`\`\`
GitHub Webhook → /api/workflow/webhook → .github-hooks/milestone_issue_handler
                                        ↓
                              generate_milestone_context.sh (spawned in background)
                                        ↓
                              NEW Claude session with unique UUID
\`\`\`

Each webhook event triggered the full chain → 4 separate Claude sessions.

---

## ⚠️ Problems Identified

| Problem | Impact | Location |
|---------|--------|----------|
| **No session tracking** | Can't detect if milestone already has active session | No tracking mechanism exists |
| **No deduplication** | Duplicate webhook events spawn multiple sessions | `milestone_issue_handler:29-32` |
| **Per-issue sessions** | Creates session for each issue, not milestone | `generate_milestone_context.sh:219` |
| **No session reuse** | New UUID generated every time | `generate_milestone_context.sh:216` |

### Current Behavior (Incorrect)
\`\`\`
Milestone #1
├── Issue #4 → Session A (uuid-1)
├── Issue #5 → Session B (uuid-2)  ← New session
└── Issue #6 → Session C (uuid-3)  ← New session
\`\`\`

### Desired Behavior
\`\`\`
Milestone #1 → Session A (persistent uuid)
├── Issue #4 processed in Session A
├── Issue #5 --resume Session A     ← Reuse existing session
└── Issue #6 --resume Session A     ← Reuse existing session
\`\`\`

---

## 🎯 What Should Exist (Desired State)

### 1. Milestone Session Registry

**Storage**: Redis or filesystem flag
**Key Pattern**: `milestone_session:{owner}:{repo}:{milestone_number}`
**Value**: JSON with session metadata

\`\`\`json
{
  "session_id": "uuid-for-milestone-1",
  "milestone_number": 1,
  "milestone_title": "TraceFlow UI: Embodied Observability",
  "repo": "miadisabelle/trace-750ce987-8ba1-4848-bf7b-922b3c2e68fb-IAIP-MCP",
  "created_at": "2026-01-10T15:01:24.262Z",
  "last_issue": 4,
  "issues_processed": [4]
}
\`\`\`

### 2. Session Creation Logic

\`\`\`bash
# Before spawning Claude session:
REGISTRY_KEY="milestone_session:${REPO_OWNER}:${REPO_NAME}:${MILESTONE_NUMBER}"

# Check if milestone session exists
if redis-cli EXISTS "$REGISTRY_KEY"; then
    # Milestone session exists → --resume
    EXISTING_SESSION_ID=$(redis-cli GET "$REGISTRY_KEY" | jq -r '.session_id')
    claude --resume $EXISTING_SESSION_ID ...
else
    # First issue for milestone → create new session
    NEW_SESSION_ID=$(uuidgen)
    redis-cli SET "$REGISTRY_KEY" "{\"session_id\":\"$NEW_SESSION_ID\",...}"
    claude --session-id $NEW_SESSION_ID ...
fi
\`\`\`

### 3. Deduplication Window

**Problem**: GitHub sends duplicate webhook events
**Solution**: Track recent events with TTL

\`\`\`bash
# Deduplication key with 5-second TTL
DEDUP_KEY="webhook_dedup:${REPO_OWNER}:${REPO_NAME}:${ISSUE_NUMBER}:${WEBHOOK_ACTION}"

if redis-cli SET "$DEDUP_KEY" "1" EX 5 NX; then
    # First event → proceed
    process_webhook
else
    # Duplicate within 5 seconds → skip
    echo "Skipping duplicate webhook event"
    exit 0
fi
\`\`\`

---

## 📁 Files Involved

| Path | Purpose | Issue |
|------|---------|-------|
| `Miadi/.github-hooks/milestone_issue_handler` | Webhook entry point | No deduplication check |
| `miette/claude-plan-insights/generate_milestone_context.sh` | Orchestrator | Always creates new session (line 216) |
| `miette/claude-plan-insights/logs/RESUME-*.sh` | Session resume scripts | 4 created for same issue |

---

## 🚀 Next Steps (Intention)

### Phase 1: Session Registry
1. Create milestone session tracking mechanism (Redis or filesystem)
2. Check for existing session before spawning Claude
3. Use `--resume` for subsequent issues in same milestone

### Phase 2: Deduplication
1. Add deduplication check in `milestone_issue_handler`
2. Track webhook events with 5-second TTL
3. Skip duplicate events

### Phase 3: Testing
1. Create test milestone with 2 issues
2. Verify only 1 session spawned
3. Verify second issue resumes first session

---

## 🔗 Related Components

- **Webhook system**: `Miadi/.github-hooks/`
- **Session tracking**: `_sessiondata/` directory structure
- **Redis**: Available via Upstash (KV_REST_API_URL)
- **Logs**: `/src/logs-webhook-output.log`, `/a/src/logs.miadi.log`
