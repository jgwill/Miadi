# ✅ Implementation: Milestone Session Tracking & Deduplication

**Date**: 2026-01-16
**Status**: Implemented

---

## 🎯 Changes Made

### 1. Webhook Deduplication

**File**: `Miadi/.github-hooks/milestone_issue_handler`
**Lines**: 34-55

**Implementation**:
- Filesystem-based deduplication using `/tmp/.webhook_dedup_{owner}_{repo}_{issue}_{action}` files
- 10-second deduplication window
- Automatic cleanup of old dedup files (>1 minute)

**Behavior**:
\`\`\`
Event 1 (opened) → Process ✅
Event 2 (opened, <10s later) → Skip (duplicate) ⏭️
Event 3 (opened, >10s later) → Process ✅
\`\`\`

### 2. Milestone Session Registry

**File**: `miette/claude-plan-insights/generate_milestone_context.sh`
**Lines**: 215-275

**Implementation**:
- Session registry at `/a/src/_sessiondata/milestone_sessions/{owner}__{repo}__milestone-{number}.json`
- **Persistent storage** (survives reboots, not cleared like `/tmp`)
- Tracks: `session_id`, `milestone_number`, `milestone_title`, `repo`, `created_at`, `last_issue`, `last_activity`, `issues_processed[]`
- JSON format for easy querying

**Session File Example**:
\`\`\`json
{
  "session_id": "uuid-here",
  "milestone_number": 1,
  "milestone_title": "TraceFlow UI: Embodied Observability",
  "repo": "miadisabelle/trace-750ce987-8ba1-4848-bf7b-922b3c2e68fb-IAIP-MCP",
  "created_at": "2026-01-16T10:00:00.000Z",
  "last_issue": 4,
  "last_activity": "2026-01-16T10:00:00.000Z",
  "issues_processed": [4]
}
\`\`\`

### 3. Session Reuse Logic

**Behavior**:
\`\`\`
Issue #4 (first in milestone) → claude --session-id {new_uuid}
Issue #5 (same milestone) → claude --resume {existing_uuid}
Issue #6 (same milestone) → claude --resume {existing_uuid}
\`\`\`

**Detection**:
- Check if `/a/src/_sessiondata/milestone_sessions/{owner}__{repo}__milestone-{number}.json` exists
- If exists: extract `session_id` and use `--resume`
- If not exists: generate new UUID and use `--session-id`

### 4. Continuation-Aware Prompts

**File**: `miette/claude-plan-insights/generate_milestone_context.sh`
**Lines**: 48-202

**Implementation**:
- **Dynamic prompt generation** based on session state
- First issue → Standard new session prompt
- Subsequent issues → Continuation mode prompt with context

**Continuation Prompt Includes**:
- ⚠️ CONTINUATION MODE banner
- List of previously processed issues
- Instruction to review previous work
- Guidance to create NEW observation container
- Milestone continuity tracking in context files

### 4. Enhanced Resume Scripts

**File**: `miette/claude-plan-insights/logs/RESUME-*.sh`
**Changes**:
- Renamed to include milestone number: `RESUME-{owner}-{repo}-milestone-{num}-issue-{num}-{uuid}-{tlid}.sh`
- Header includes milestone context and session metadata

---

## 🔍 Flow Comparison

### Before (4 Sessions)
\`\`\`
GitHub sends:
├── Event: milestoned #4 → Session 1fefe2a6 ❌
├── Event: milestoned #4 → Session 891370fc ❌
├── Event: opened #4 → Session 4395fb27 ❌
└── Event: opened #4 → Session 5734044f ❌

Result: 4 parallel sessions, context fragmentation
\`\`\`

### After (1 Session)
\`\`\`
GitHub sends:
├── Event: milestoned #4 → Session abc123 ✅
├── Event: milestoned #4 → Skipped (dedup) ⏭️
├── Event: opened #4 → Skipped (dedup) ⏭️
└── Event: opened #4 → Skipped (dedup) ⏭️

Later:
└── Event: opened #5 → Resumes abc123 ♻️

Result: 1 persistent session, continuous context
\`\`\`

---

## 📁 Files Modified

| File | Changes | Lines |
|------|---------|-------|
| `Miadi/.github-hooks/milestone_issue_handler` | Added deduplication | 34-55 |
| `miette/claude-plan-insights/generate_milestone_context.sh` | Added session registry & reuse logic | 215-289 |

---

## 🧪 Testing

**Test Script**: `./test_milestone_handler.sh`

**Scenarios**:
1. ✅ First issue → Creates session file
2. ✅ Duplicate event → Skips processing
3. ✅ Second issue → Reuses session ID
4. ✅ Session metadata updated → `issues_processed` array grows

**Run Test**:
\`\`\`bash
cd /a/src/Miadi/stories/multiverse_3act_2512012121/sessions/150-milestone-issue-handling-sessions
bash test_milestone_handler.sh
\`\`\`

---

## 🔧 Manual Session Management

### View Active Milestone Sessions
\`\`\`bash
ls -la /a/src/_sessiondata/milestone_sessions/
cat /a/src/_sessiondata/milestone_sessions/{owner}__{repo}__milestone-{num}.json | jq .
\`\`\`

### Resume Specific Milestone Session
\`\`\`bash
SESSION_ID=$(jq -r '.session_id' /a/src/_sessiondata/milestone_sessions/miadisabelle__trace-*__milestone-1.json)
claude --resume $SESSION_ID
\`\`\`

### Clear Milestone Session (Force New)
\`\`\`bash
rm /a/src/_sessiondata/milestone_sessions/{owner}__{repo}__milestone-{num}.json
\`\`\`

### View Continuation Context
\`\`\`bash
# Check what issues have been processed
jq '.issues_processed' /a/src/_sessiondata/milestone_sessions/{owner}__{repo}__milestone-{num}.json
\`\`\`

---

## 🎯 Success Criteria

✅ Only 1 Claude session per milestone
✅ Duplicate webhook events deduplicated
✅ Subsequent issues resume existing session
✅ Session metadata tracks all issues processed
✅ Resume scripts reflect milestone context

---

## 🚀 Next Steps (Future Enhancements)

1. **Redis Migration**: Move from filesystem to Redis for distributed systems
2. **Session TTL**: Auto-expire old milestone sessions (e.g., 30 days)
3. **Manual Override**: CLI flag to force new session despite existing registry
4. **Dashboard**: Web UI to view active milestone sessions
5. **Analytics**: Track session duration, issues/session ratio

---

## 📊 Monitoring

**Check Deduplication**:
\`\`\`bash
tail -f /src/logs-webhook-output.log | grep "Duplicate webhook"
\`\`\`

**Check Session Creation**:
\`\`\`bash
tail -f /src/logs-webhook-output.log | grep -E "🆕 Creating|♻️  Resuming"
\`\`\`

**Verify Session Registry**:
\`\`\`bash
watch -n 5 'ls -lh /a/src/_sessiondata/milestone_sessions/ && echo "" && cat /a/src/_sessiondata/milestone_sessions/*.json 2>/dev/null | jq .'
\`\`\`

**Verify Continuation Prompts**:
\`\`\`bash
# When issue #5 arrives for milestone with session
tail -f /src/logs-webhook-output.log | grep "CONTINUATION"
\`\`\`
