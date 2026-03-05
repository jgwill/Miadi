# 📦 Issue Session Workspace Example

**Issue**: jgwill/Miadi#156
**Session ID**: 8d728a93-a1da-4a39-957d-49470f6e11f5
**Purpose**: Example of files created when `STATE=1` and watched issue arrives

---

## What This Demonstrates

When `ISSUE_SESSION_TRACKING_STATE=1` in `Miadi-18/.env` and a GitHub issue webhook arrives for a watched repository:

1. **Session workspace created** at `/src/_sessiondata/{session_id}/`
2. **Metadata tracked** in JSON format
3. **Launch scripts generated** for session management
4. **Context files created** for issue analysis
5. **JSONL hooks recorded** from Claude session activity

This folder shows the **complete file structure** that would be generated.

---

## Flow When STATE=1

\`\`\`
┌─────────────────────────────────────────────────────────────┐
│  1. GitHub Issue Created/Updated in Watched Repo            │
│     jgwill/Miadi#156: "Issue-specific session tracking"     │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  2. Webhook Arrives at Miadi-18                             │
│     POST /api/hooks (from GitHub)                           │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  3. Webhook Receiver Checks STATE Variable                  │
│     if (process.env.ISSUE_SESSION_TRACKING_STATE === '1')   │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  4. Check Watch List Configuration                          │
│     Is jgwill/Miadi in watched_repos.json? → YES            │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  5. Route to Issue Session Handler                          │
│     .github-hooks/issue_session_handler                     │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  6. Check Session Registry                                  │
│     /a/src/_sessiondata/issue_sessions/                     │
│     jgwill__Miadi__issue-156.json exists?                   │
└─────────────────────────────────────────────────────────────┘
        ↓ NO                            ↓ YES
┌──────────────────────┐      ┌──────────────────────┐
│  7a. CREATE MODE     │      │  7b. RESUME MODE     │
│  - Generate UUID     │      │  - Load session_id   │
│  - Create workspace  │      │  - Update metadata   │
│  - Create registry   │      │  - Increment counter │
└──────────────────────┘      └──────────────────────┘
        ↓                                 ↓
┌─────────────────────────────────────────────────────────────┐
│  8. Create/Update Workspace Files                           │
│     /src/_sessiondata/8d728a93-a1da-4a39-957d-49470f6e11f5/ │
│     ├── metadata.json                                       │
│     ├── LAUNCH.sh (create) or RESUME.sh (update)            │
│     ├── _env.sh                                             │
│     └── context/issue-156-{initial|update-N}.md             │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  9. Generate Prompt Based on Mode                           │
│     CREATE: "You are analyzing a NEW ISSUE..."              │
│     RESUME: "CONTINUATION MODE - Update #N..."              │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  10. Launch Claude Session                                  │
│      CREATE: claude --session-id {uuid} -p "{prompt}"       │
│      RESUME: claude --resume {uuid} -p "{prompt}"           │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  11. Claude Hooks Record Activity                           │
│      scripts/claude_hooks/ → _sessiondata/{uuid}/*.jsonl    │
│      - Pre/Post tool use                                    │
│      - User inputs                                          │
│      - Notifications                                        │
└─────────────────────────────────────────────────────────────┘
                            ↓
┌─────────────────────────────────────────────────────────────┐
│  12. Update Session Registry                                │
│      jgwill__Miadi__issue-156.json updated with:            │
│      - last_activity timestamp                              │
│      - updates_processed counter                            │
│      - status: active                                       │
└─────────────────────────────────────────────────────────────┘
\`\`\`

---

## Files in This Example

### Core Session Files

| File | Purpose | When Created |
|------|---------|--------------|
| `metadata.json` | Issue metadata, timestamps, counters | Initial + every update |
| `LAUNCH.sh` | Launch new Claude session | Initial only |
| `RESUME.sh` | Resume existing Claude session | Initial + every update |
| `_env.sh` | Environment variables for session | Initial only |

### Context Files

| File | Purpose | When Created |
|------|---------|--------------|
| `context/issue-156-initial.md` | Initial issue analysis context | Issue created |
| `context/issue-156-update-1.md` | First update context | Issue updated (comment/label/edit) |
| `context/issue-156-update-2.md` | Second update context | Issue updated again |

### Hook Output Files (JSONL)

| File | Purpose | Populated By |
|------|---------|--------------|
| `_claude_Notification.jsonl` | Session notifications | `scripts/claude_hooks/notification_hook.sh` |
| `_claude_PostToolUse.jsonl` | After tool execution events | `scripts/claude_hooks/post_tool_use_hook.sh` |
| `_claude_PreToolUse.jsonl` | Before tool execution events | `scripts/claude_hooks/pre_tool_use_hook.sh` |
| `_claude_user_inputs.jsonl` | User prompt submissions | `scripts/claude_hooks/user_prompt_submit_hook.sh` |

### Session Registry File (Not in workspace)

| File | Location | Purpose |
|------|----------|---------|
| `jgwill__Miadi__issue-156.json` | `/a/src/_sessiondata/issue_sessions/` | Tracks session across updates |

---

## Configuration Files (Not in workspace)

These would be created in the actual implementation:

### 1. Watch List Configuration
**File**: `Miadi/.github-hooks/watched_repos.json`
\`\`\`json
{
  "repos": [
    {
      "owner": "jgwill",
      "repo": "Miadi",
      "enabled": true,
      "created_at": "2026-01-20T12:00:00.000Z"
    }
  ]
}
\`\`\`

### 2. STATE Variable
**File**: `Miadi-18/.env`
\`\`\`bash
# Issue Session Tracking Feature Flag
ISSUE_SESSION_TRACKING_STATE=1

# Existing variables...
KV_REST_API_URL=...
KV_REST_API_TOKEN=...
\`\`\`

### 3. Handler Script
**File**: `Miadi/.github-hooks/issue_session_handler`
- Bash script (similar to `milestone_issue_handler`)
- Checks watch list
- Creates/resumes sessions
- Manages registry

---

## Session Lifecycle Example

### Initial Issue Creation

**Trigger**: `jgwill/Miadi#156` created with title "Issue-specific session tracking"

**Actions**:
1. ✅ Generate UUID: `8d728a93-a1da-4a39-957d-49470f6e11f5`
2. ✅ Create workspace at `/src/_sessiondata/8d728a93-a1da-4a39-957d-49470f6e11f5/`
3. ✅ Write `metadata.json` with initial data
4. ✅ Generate `LAUNCH.sh` and `RESUME.sh`
5. ✅ Create `_env.sh` with environment
6. ✅ Create `context/issue-156-initial.md`
7. ✅ Register session in `/a/src/_sessiondata/issue_sessions/jgwill__Miadi__issue-156.json`
8. ✅ Launch Claude with initial prompt
9. ✅ JSONL hooks start recording

### First Update (Comment Added)

**Trigger**: User adds comment "Let's start with documentation phase"

**Actions**:
1. ✅ Lookup registry: Find session `8d728a93-a1da-4a39-957d-49470f6e11f5`
2. ✅ Update `metadata.json`: `updates_processed: 1`, new timestamp
3. ✅ Create `context/issue-156-update-1.md` with comment
4. ✅ Update registry: `last_activity`, `updates_processed`
5. ✅ Resume Claude with continuation prompt
6. ✅ JSONL hooks continue recording

### Second Update (Label Added)

**Trigger**: Label "documentation" added

**Actions**:
1. ✅ Lookup registry: Find session `8d728a93-a1da-4a39-957d-49470f6e11f5`
2. ✅ Update `metadata.json`: `updates_processed: 2`
3. ✅ Create `context/issue-156-update-2.md` with label change
4. ✅ Update registry: `last_activity`, `updates_processed`
5. ✅ Resume Claude with continuation prompt
6. ✅ JSONL hooks continue recording

---

## Comparison to Milestone Tracking

| Aspect | Milestone Tracking | Issue Tracking |
|--------|-------------------|----------------|
| **Trigger** | Issue added to milestone | Issue created/updated in watched repo |
| **Scope** | Multiple issues, one milestone | Single issue, multiple updates |
| **Registry Key** | `{owner}__{repo}__milestone-{num}` | `{owner}__{repo}__issue-{num}` |
| **Session Reuse** | All issues in milestone | Only that specific issue |
| **Workspace** | Shared across milestone issues | Dedicated to single issue |
| **Use Case** | Project/epic tracking | Focused issue development |

---

## Integration with Existing Systems

### Webhook Infrastructure (Miadi-18)
- Already receives GitHub webhooks at `/app/api/hooks/`
- Already transforms events to Redis
- **New**: Add STATE check and routing logic

### Local Hooks System
- Already has `.github-hooks/` for event processing
- Already has milestone handler as reference
- **New**: Add `issue_session_handler` (similar pattern)

### JSONL Recording
- Already has `scripts/claude_hooks/` for session tracking
- Already writes to `_sessiondata/{session_id}/*.jsonl`
- **New**: No changes needed, works automatically

### Session Management
- Already has session launch patterns
- Already has resume functionality
- **New**: Add issue-specific prompts and context

---

## Testing This Flow

**Manual Test**:
1. Set `ISSUE_SESSION_TRACKING_STATE=1` in `Miadi-18/.env`
2. Add `jgwill/Miadi` to `watched_repos.json`
3. Create test issue in GitHub
4. Observe workspace creation
5. Add comment to issue
6. Observe session resume
7. Check JSONL files for recorded activity

**Validation**:
- ✅ Workspace created with UUID
- ✅ Registry file exists
- ✅ Metadata accurate
- ✅ Launch script works
- ✅ Resume script reuses session
- ✅ Context files generated
- ✅ JSONL hooks recording

---

## Next Steps for Implementation

1. **Create Handler**: `Miadi/.github-hooks/issue_session_handler`
2. **Create Watch List**: `Miadi/.github-hooks/watched_repos.json`
3. **Add STATE Variable**: Update `Miadi-18/.env`
4. **Modify Webhook Receiver**: Add STATE check and routing in `/app/api/hooks/route.ts`
5. **Test**: Create test issue and verify flow
6. **Document**: Update main CLAUDE.md with feature

---

**Example Workspace Created**: 2026-01-20
**Based on Issue**: jgwill/Miadi#156
**Session ID**: 8d728a93-a1da-4a39-957d-49470f6e11f5
**Ready for**: Implementation reference
