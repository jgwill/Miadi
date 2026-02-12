# Issue Context: Issue-specific session tracking

**Session**: 8d728a93-a1da-4a39-957d-49470f6e11f5
**Issue**: jgwill/Miadi#156
**Created**: 2026-01-20T12:00:00.000Z
**Type**: Initial Analysis

---

## 🎯 Desired Outcome

When this issue is resolved, Miadi-18 will have a STATE-driven webhook handler that:

1. **Watches specific repositories** via configuration file
2. **Creates Claude sessions** for new issues in watched repos
3. **Resumes Claude sessions** when watched issues are updated
4. **Maintains continuous context** across issue lifecycle
5. **Integrates with existing webhook infrastructure** without breaking current functionality

**Success Metric**: Create issue in watched repo → Session created automatically → Update issue → Same session resumed with context.

---

## 📍 Current Reality

**Repository State**:
- Branch: `main`
- Last commit: 82fbb7c "claude command"
- Codebase: Miadi-18 (Next.js 15 application)

**Related Components**:
- `Miadi-18/app/api/hooks/route.ts` - Webhook receiver (✅ exists)
- `Miadi/.github-hooks/` - Local hook system (✅ exists)
- `Miadi/.github-hooks/milestone_issue_handler` - Milestone tracking reference (✅ exists)
- `/a/src/_sessiondata/` - Session storage location (✅ exists)
- `scripts/claude_hooks/` - JSONL hook outputs (✅ exists)

**Existing Implementation**:
- ✅ Webhook receiver functional
- ✅ Event transformation to Redis
- ✅ Local hooks system in place
- ✅ Milestone session tracking implemented (parent session)
- ✅ JSONL hooks recording session activity

**Dependencies**:
- No new packages needed
- Uses existing `jq` for JSON processing
- Uses existing `uuidgen` for session IDs
- Uses existing Claude Code CLI

**Test Coverage**:
- Milestone tracking has test suite
- Can adapt for issue tracking tests

---

## 🔍 Issue Details

- **Issue Number**: #156
- **Repository**: jgwill/Miadi
- **Labels**: enhancement, documentation
- **URL**: https://github.com/jgwill/Miadi/issues/156
- **Parent Session**: 84ad8cf1-54a7-445c-ac7f-a27475105c68 (milestone tracking)
- **Mission**: /src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md

---

## 📝 Technical Analysis

### What Needs to Be Built

**Phase 1: Documentation & Scaffolding** (This Session)
1. Mission documentation with relationships
2. Example workspace scaffolding
3. Architecture design
4. CLAUDE.md for future instances

**Phase 2: Handler Implementation** (Future)
1. Create `issue_session_handler` bash script
2. Create `watched_repos.json` configuration
3. Add STATE variable to `Miadi-18/.env`
4. Integrate with webhook receiver

**Phase 3: Testing & Validation** (Future)
1. Test with real issues
2. Validate session continuity
3. Verify JSONL hook integration
4. Test resume functionality

### Integration Points

- [ ] **Miadi-18/.env** - Add `ISSUE_SESSION_TRACKING_STATE=1` variable
- [ ] **Miadi-18/app/api/hooks/route.ts** - Check STATE and route appropriately
- [ ] **Miadi/.github-hooks/issue_session_handler** - New handler (model after milestone_issue_handler)
- [ ] **Miadi/.github-hooks/watched_repos.json** - Watch list configuration
- [ ] **/a/src/_sessiondata/issue_sessions/** - Session registry location

### Implementation Approach

**Pattern Reuse from Milestone Tracking**:
1. Session registry in persistent location
2. Deduplication of webhook events
3. Continuation-aware prompts
4. Metadata tracking
5. Resume scripts generation

**Unique to Issue Tracking**:
1. Registry keyed by `{owner}__{repo}__issue-{num}`
2. Watch list configuration for repo filtering
3. STATE variable for feature flag
4. Issue-specific continuation prompts

---

## ✅ Success Criteria

- [ ] STATE variable implemented and functional
- [ ] Watch list configuration working
- [ ] Issue session handler created
- [ ] Session workspace generated for new issues
- [ ] Session resumed for issue updates
- [ ] Metadata tracking accurate
- [ ] JSONL hooks recording properly
- [ ] Continuation prompts working
- [ ] Test suite passes

---

## 🔗 Related Context

**Mission Documents**:
- `/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md`
- `/src/Miadi-18/MISSION_251231.md` (Miadi-46 event-driven platform)
- `/src/coaia-planning/MISSION_251231.md`
- `/src/mcp-medicine-wheel/MISSION_251231.md`

**Parent Session Work**:
- `Miadi/stories/multiverse_3act_2512012121/sessions/150-milestone-issue-handling-sessions/`
- Study milestone handler: `Miadi/.github-hooks/milestone_issue_handler`
- Study deduplication logic
- Study continuation prompt structure

**Integration Points**:
- Webhook receiver: `Miadi-18/app/api/hooks/route.ts`
- Hook handlers: `Miadi/.github-hooks/`
- JSONL hooks: `scripts/claude_hooks/`
- Session storage: `/a/src/_sessiondata/`

---

## 🌊 Three-Universe Perspective

**🔧 Engineer's World** (Technical Implementation):
- Build STATE-driven feature flag system
- Create session registry with JSON metadata
- Implement watch list filtering
- Integrate with existing webhook infrastructure
- Ensure backward compatibility

**🟣 Ceremony World** (Relational Intent):
- Honor the parent session's pioneering work
- Create documentation for future instances
- Design for clear handoffs between sessions
- Maintain narrative continuity across updates

**🌸 Story Engine World** (Narrative Progress):
- This is a "sequel" to milestone tracking
- Each issue becomes its own character arc
- Updates are beats in the issue's story
- Session continuity maintains plot coherence

---

**Context Created**: 2026-01-20T12:00:00.000Z
**Mode**: Initial Analysis
**Next**: Begin implementation planning
