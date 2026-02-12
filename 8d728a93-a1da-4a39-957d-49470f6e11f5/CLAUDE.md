---
issue: jgwill/Miadi#156
---

# 📘 Claude Context: Issue-Specific Session Tracking

**Session ID**: 8d728a93-a1da-4a39-957d-49470f6e11f5
**Parent Session**: 84ad8cf1-54a7-445c-ac7f-a27475105c68
**Issue**: jgwill/Miadi#156
**Date**: 2026-01-20

---

## What This Session Is Building

An **issue-specific session tracking system** that watches designated repositories and creates/resumes Claude sessions when issues are created or updated.

**Key Difference from Milestone Tracking**:
- **Milestone tracking**: One session per milestone, multiple issues resume same session
- **Issue tracking** (this): One session per watched issue, updates resume that specific session

---

## The STATE Variable Pattern

**Location**: `Miadi-18/.env`
**Variable**: `ISSUE_SESSION_TRACKING_STATE=1`

When enabled (STATE=1):
- Webhook receiver checks watched repos list
- New/updated issues in watched repos trigger session creation/resumption
- Session workspace created in `/src/_sessiondata/<session_id>/`
- JSONL hooks from `scripts/claude_hooks/` recorded in session folder

---

## Session Lifecycle

### 1. Issue Created in Watched Repo
\`\`\`
jgwill/Miadi#156 created
    ↓
Webhook arrives at /app/api/hooks/
    ↓
Check STATE variable
    ↓ (if STATE=1)
Check if owner/repo in watch list
    ↓ (if watched)
Issue Session Handler triggered
    ↓
Create session workspace
    ↓
Launch Claude with issue context
\`\`\`

### 2. Issue Updated in Watched Repo
\`\`\`
jgwill/Miadi#156 updated
    ↓
Webhook arrives
    ↓
STATE=1 check → Watched repo check
    ↓
Find existing session for issue #156
    ↓
Resume Claude with update context
    ↓
Update session metadata
\`\`\`

---

## Workspace Structure

Each issue session gets its own workspace:

\`\`\`
/src/_sessiondata/8d728a93-a1da-4a39-957d-49470f6e11f5/
├── metadata.json              # Issue metadata, timestamps, status
├── LAUNCH.sh                  # Initial session launch script
├── RESUME.sh                  # Resume script for updates
├── _env.sh                    # Environment variables for session
├── _claude_Notification.jsonl # Hook outputs from session
├── _claude_PostToolUse.jsonl
├── _claude_PreToolUse.jsonl
├── _claude_user_inputs.jsonl
├── context/
│   ├── issue-156-initial.md   # Initial issue context
│   └── issue-156-update-*.md  # Update contexts
└── proposed/                  # Agent's proposed changes
    └── (files created during session)
\`\`\`

---

## Integration Points

### Webhook Receiver
**File**: `Miadi-18/app/api/hooks/route.ts`
- Receives GitHub webhooks
- Checks STATE variable
- Routes to issue_session_handler if enabled

### Issue Session Handler
**File**: `Miadi/.github-hooks/issue_session_handler`
- Checks watch list configuration
- Creates/updates session registry
- Launches/resumes Claude sessions
- Manages session metadata

### Session Registry
**Location**: `/a/src/_sessiondata/issue_sessions/`
**Structure**: `{owner}__{repo}__issue-{number}.json`

Example: `jgwill__Miadi__issue-156.json`
\`\`\`json
{
  "session_id": "8d728a93-a1da-4a39-957d-49470f6e11f5",
  "issue_number": 156,
  "owner": "jgwill",
  "repo": "Miadi",
  "issue_title": "Issue-specific session tracking",
  "created_at": "2026-01-20T12:00:00.000Z",
  "last_activity": "2026-01-20T15:30:00.000Z",
  "updates_processed": 3,
  "status": "active"
}
\`\`\`

### Watch List Configuration
**File**: `Miadi/.github-hooks/watched_repos.json`
\`\`\`json
{
  "repos": [
    {
      "owner": "jgwill",
      "repo": "Miadi",
      "enabled": true
    },
    {
      "owner": "miadisabelle",
      "repo": "trace-*",
      "pattern": true,
      "enabled": true
    }
  ]
}
\`\`\`

---

## Prompts

### Initial Session Prompt
When issue first created, Claude receives:
\`\`\`
You are analyzing a NEW ISSUE in a watched repository.

**Issue Metadata**:
- Owner/Repo: jgwill/Miadi
- Issue Number: #156
- Title: [Issue Title]
- Labels: [Labels]
- Created: [Timestamp]

**Issue Body**:
[Full issue content]

**Your Tasks**:
1. Analyze issue requirements
2. Create context file in ./context/
3. Propose initial approach
4. Ask clarifying questions if needed
\`\`\`

### Update/Resume Prompt
When issue updated, Claude receives:
\`\`\`
You are RESUMING work on an active issue.

**CONTINUATION MODE**
- This is an UPDATE to existing issue #156
- Previous session: 8d728a93-a1da-4a39-957d-49470f6e11f5
- Updates processed: 2

**What Changed**:
[Diff or new comment/label/description]

**Your Tasks**:
1. Review previous context files
2. Analyze the update
3. Adjust approach if needed
4. Continue work
\`\`\`

---

## Relationship to Milestone Tracking

This builds on patterns from parent session (84ad8cf1-54a7-445c-ac7f-a27475105c68):

**Shared Patterns**:
- Session registry in persistent location
- Deduplication of webhook events
- Continuation-aware prompts
- Metadata tracking
- Resume scripts generation

**Differences**:
- Milestone: Groups issues under milestone
- Issue: Tracks individual issues independently
- Milestone: Resumes for any issue in milestone
- Issue: Resumes only for updates to that specific issue

---

## Files to Review

**Parent Session Work**:
- `Miadi/stories/multiverse_3act_2512012121/sessions/150-milestone-issue-handling-sessions/`
- Study milestone handler pattern
- Understand deduplication logic
- Learn continuation prompt structure

**Mission Context**:
- `mcp-medicine-wheel/MISSION_251231.md`
- `coaia-planning/MISSION_251231.md`
- `Miadi-18/MISSION_251231.md` ← Primary reference

**Integration Points**:
- `Miadi-18/app/api/hooks/` - Webhook receiver
- `Miadi/.github-hooks/` - Hook handlers
- `scripts/claude_hooks/` - JSONL hook outputs

---

## Example Workspace

**Reference**: `./issue_156_sample_launch_workspace/`

This folder contains scaffolded examples of all files that would be created when STATE=1 and an issue arrives. Study it to understand the complete flow.

---

## Implementation Status

**Phase 1**: ✅ Documentation & Scaffolding (This Session)
- Mission documented
- Relationships mapped
- Example workspace created
- Architecture designed

**Phase 2**: 📋 Handler Implementation (Future)
- Create issue_session_handler
- Integrate with webhook receiver
- Add STATE variable
- Create watch list configuration

**Phase 3**: 📋 Testing & Validation (Future)
- Test with real issues
- Validate session continuity
- Verify JSONL hook integration
- Test resume functionality

---

## Notes for Future Instances

**Critical Understanding**:
- This is NOT replacing milestone tracking
- This is ADDING issue-level granularity
- Both systems can coexist
- STATE variable enables/disables this feature

**Key Design Decision**:
- One workspace per watched issue
- JSONL hooks from `scripts/claude_hooks/` stored in workspace
- Session metadata tracks all updates
- Registry uses `{owner}__{repo}__issue-{num}` pattern

**Why This Matters**:
- Allows focused work on specific issues
- Maintains context across issue lifecycle
- Integrates with existing webhook infrastructure
- Leverages proven milestone tracking patterns

---

**Last Updated**: 2026-01-20
**Next Instance Should**: Review example workspace, understand flow, implement handlers
