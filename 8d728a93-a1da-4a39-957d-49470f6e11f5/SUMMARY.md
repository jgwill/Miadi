# 📋 Session Summary: Issue-Specific Session Tracking Scaffolding

**Session ID**: 8d728a93-a1da-4a39-957d-49470f6e11f5
**Parent Session**: 84ad8cf1-54a7-445c-ac7f-a27475105c68
**Issue**: jgwill/Miadi#156
**Date**: 2026-01-20
**Status**: ✅ Phase 1 Complete (Documentation & Scaffolding)

---

## 🎯 Mission

Create a STATE-driven webhook handler that watches specific repositories and creates/resumes Claude sessions when issues are created or updated.

**Key Concept**: Extend milestone tracking pattern to individual issue tracking with continuation awareness.

---

## ✅ Completed Work

### 1. Mission Documentation

**File**: `MISSION_251231.md`
- Verbatim user request preserved
- Relationships to other MISSION files documented
- Architecture overview designed
- Access requirements identified

**Relationships Mapped**:
- `/src/mcp-medicine-wheel/MISSION_251231.md`
- `/src/coaia-planning/MISSION_251231.md`
- `/src/Miadi-18/MISSION_251231.md` (primary reference)
- Parent session: 84ad8cf1-54a7-445c-ac7f-a27475105c68

### 2. Context for Future Instances

**File**: `CLAUDE.md`
- Complete understanding of system design
- Session lifecycle diagrams
- Integration points documented
- Comparison to milestone tracking
- Implementation status tracked
- Notes for future instances

### 3. Example Workspace Scaffolding

**Location**: `issue_156_sample_launch_workspace/`

**Complete file set created**:

| File | Purpose | Status |
|------|---------|--------|
| `README.md` | Complete flow explanation with diagrams | ✅ |
| `metadata.json` | Session tracking structure | ✅ |
| `LAUNCH.sh` | Initial session launch script | ✅ |
| `RESUME.sh` | Update/resume session script | ✅ |
| `_env.sh` | Environment variables for session | ✅ |
| `context/issue-156-initial.md` | Initial issue analysis | ✅ |
| `context/issue-156-update-1.md` | Comment update context | ✅ |
| `context/issue-156-update-2.md` | Label update context | ✅ |
| `_claude_Notification.jsonl` | Hook notification examples | ✅ |
| `_claude_PostToolUse.jsonl` | Hook tool use examples | ✅ |
| `_claude_user_inputs.jsonl` | Hook user input examples | ✅ |

---

## 🔍 Architecture Designed

### Flow When STATE=1

\`\`\`
GitHub Issue Event (watched repo)
    ↓
Miadi-18 Webhook Receiver (/app/api/hooks/)
    ↓
Check ISSUE_SESSION_TRACKING_STATE
    ↓ (if STATE=1)
Check Watch List (watched_repos.json)
    ↓ (if repo watched)
Issue Session Handler
    ↓
Session Registry Check
    ├─ New → Create workspace + Launch Claude
    └─ Exists → Resume Claude with update context
    ↓
JSONL Hooks Record Activity
    ↓
Update Registry Metadata
\`\`\`

### Key Components

**STATE Variable**:
- Location: `Miadi-18/.env`
- Name: `ISSUE_SESSION_TRACKING_STATE=1`
- Purpose: Feature flag to enable/disable system

**Watch List**:
- Location: `Miadi/.github-hooks/watched_repos.json`
- Structure: Array of {owner, repo, enabled}
- Supports patterns: `trace-*` for multiple repos

**Session Registry**:
- Location: `/a/src/_sessiondata/issue_sessions/`
- Naming: `{owner}__{repo}__issue-{num}.json`
- Tracks: session_id, timestamps, updates_processed

**Workspace**:
- Location: `/src/_sessiondata/{session_id}/`
- Contains: metadata, scripts, context, hooks, proposed
- Persistent across reboots

---

## 📊 Pattern Comparison

| Aspect | Milestone Tracking | Issue Tracking |
|--------|-------------------|----------------|
| **Trigger** | Issue added to milestone | Issue created/updated in watched repo |
| **Scope** | Multiple issues | Single issue |
| **Registry Key** | `{owner}__{repo}__milestone-{num}` | `{owner}__{repo}__issue-{num}` |
| **Session Reuse** | All issues in milestone | Only that specific issue |
| **Use Case** | Project/epic tracking | Focused issue development |
| **Feature Flag** | None (always on) | STATE variable (opt-in) |

**Shared Patterns**:
- Session registry in persistent location ✅
- Deduplication of webhook events ✅
- Continuation-aware prompts ✅
- Metadata tracking ✅
- Resume scripts generation ✅

---

## 📁 Deliverables

### Documentation (3 files)

1. **MISSION_251231.md**
   - Verbatim user request
   - Relationships to other missions
   - Architecture overview
   - Access requirements

2. **CLAUDE.md**
   - Complete context for future instances
   - Session lifecycle diagrams
   - Integration points
   - Implementation roadmap

3. **SUMMARY.md** (this file)
   - Complete summary of work
   - Deliverables checklist
   - Next steps

### Example Workspace (11 files)

**Root Files**:
- README.md (flow explanation)
- metadata.json (structure)
- LAUNCH.sh (create mode)
- RESUME.sh (update mode)
- _env.sh (environment)

**Context Files** (3):
- issue-156-initial.md
- issue-156-update-1.md
- issue-156-update-2.md

**Hook Examples** (3):
- _claude_Notification.jsonl
- _claude_PostToolUse.jsonl
- _claude_user_inputs.jsonl

---

## 🎯 Next Steps

### Phase 2: Handler Implementation (Future Session)

**Files to Create**:
1. `Miadi/.github-hooks/issue_session_handler`
   - Bash script (model after milestone_issue_handler)
   - Check watch list
   - Create/resume sessions
   - Manage registry

2. `Miadi/.github-hooks/watched_repos.json`
   - Watch list configuration
   - repo patterns support

3. `Miadi-18/.env` update
   - Add `ISSUE_SESSION_TRACKING_STATE=1`

4. `Miadi-18/app/api/hooks/route.ts` update
   - Check STATE variable
   - Route to issue handler if enabled

### Phase 3: Testing & Validation (Future Session)

**Test Scenarios**:
- Create issue in watched repo → Session created
- Update issue → Session resumed
- Webhook deduplication working
- JSONL hooks recording
- Metadata tracking accurate

---

## 💡 Key Insights

### Why This Matters

**Before** (Milestone Tracking Only):
- One session per milestone
- All issues resume same session
- Good for epic-level work
- Less granular per-issue

**After** (Issue Tracking Added):
- One session per watched issue
- Updates resume that specific session
- Good for focused issue work
- Full granularity

**Together**:
- Use milestone tracking for epics
- Use issue tracking for watched repos
- Both systems coexist
- STATE variable controls issue tracking

### Design Decisions

**Persistent Storage**:
- `/a/src/_sessiondata/` survives reboots
- Not `/tmp` (learned from parent session)

**Feature Flag**:
- STATE variable for opt-in
- Doesn't affect existing systems
- Can be disabled without breaking anything

**Watch List**:
- Explicit configuration
- Not all repos tracked
- Supports patterns for flexibility

**Continuation Prompts**:
- Mode-aware (CREATE vs RESUME)
- Lists previous updates
- Links to previous contexts
- Maintains narrative coherence

---

## 🔗 References

**Mission Files**:
- This session: `/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md`
- Miadi-18: `/src/Miadi-18/MISSION_251231.md`
- Parent session: Miadi/stories/multiverse_3act_2512012121/sessions/150-milestone-issue-handling-sessions/

**Integration Points**:
- Webhook receiver: `Miadi-18/app/api/hooks/route.ts`
- Hook handlers: `Miadi/.github-hooks/`
- JSONL hooks: `scripts/claude_hooks/`
- Session storage: `/a/src/_sessiondata/`

**Example Workspace**:
- `/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/issue_156_sample_launch_workspace/`

---

## ✅ Success Metrics

**Phase 1 Goals** (This Session):
- ✅ Mission documented with relationships
- ✅ CLAUDE.md created for future instances
- ✅ Complete example workspace scaffolded
- ✅ Architecture designed and documented
- ✅ All necessary files created

**Ready For**:
- Phase 2 implementation by future instance
- Testing with real issues
- Integration with existing systems

---

**Session Complete**: 2026-01-20
**Status**: Documentation & scaffolding done
**Next**: Implementation (future session with access to Miadi-18)
