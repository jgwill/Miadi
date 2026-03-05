#!/bin/bash
# Issue Session Launch Script
# Generated: 2026-01-20T12:00:00.000Z
# Session ID: 8d728a93-a1da-4a39-957d-49470f6e11f5
# Issue: jgwill/Miadi#156

set -e

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# SESSION METADATA
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SESSION_ID="8d728a93-a1da-4a39-957d-49470f6e11f5"
ISSUE_NUMBER=156
ISSUE_TITLE="Issue-specific session tracking"
REPO_OWNER="jgwill"
REPO_NAME="Miadi"
REPO_FULL_NAME="jgwill/Miadi"
REPO_WORKSPACE="/workspace/Miadi"
ISSUE_URL="https://github.com/jgwill/Miadi/issues/156"

WORKSPACE_DIR="/src/_sessiondata/$SESSION_ID"
CONTEXT_FILE="$WORKSPACE_DIR/context/issue-${ISSUE_NUMBER}-initial.md"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# ENVIRONMENT SETUP
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Source environment variables
source "$WORKSPACE_DIR/_env.sh"

# Change to workspace
cd "$WORKSPACE_DIR"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🚀 Launching Issue Session"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📋 Issue: $REPO_FULL_NAME#$ISSUE_NUMBER"
echo "📝 Title: $ISSUE_TITLE"
echo "🆔 Session: $SESSION_ID"
echo "📁 Workspace: $WORKSPACE_DIR"
echo "🔗 URL: $ISSUE_URL"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# GENERATE INITIAL PROMPT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PROMPT=$(cat <<EOF
You are analyzing a NEW ISSUE in a watched repository.

**⚠️ NEW ISSUE MODE**
---
**This is the INITIAL analysis** of a watched issue.
**Session ID**: $SESSION_ID
**Issue**: $REPO_FULL_NAME#$ISSUE_NUMBER
---

**Issue Metadata**:
---
- Owner/Repo: $REPO_FULL_NAME
- Issue Number: #$ISSUE_NUMBER
- Title: $ISSUE_TITLE
- Labels: enhancement, documentation
- Created: 2026-01-20T12:00:00.000Z
- State: open
- URL: $ISSUE_URL
- Workspace: $REPO_WORKSPACE
---

## Issue Body

# Issue-Specific Session Tracking

Implement a STATE-driven webhook handler that watches specific repositories and creates/resumes Claude sessions for issue lifecycle management.

## Requirements

1. STATE variable in Miadi-18/.env
2. Watch list configuration
3. Session workspace creation
4. Continuation-aware prompts
5. JSONL hook integration

## Related

- Parent session: 84ad8cf1-54a7-445c-ac7f-a27475105c68 (milestone tracking)
- Mission: /src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md

---

## Your Tasks

### 1. Analyze Issue Requirements

- READ the issue body above carefully
- EXPLORE the repository at \`$REPO_WORKSPACE\`
- IDENTIFY affected components and integration points
- REVIEW related parent session work for patterns

### 2. Create Initial Context File

Create \`$CONTEXT_FILE\` with this structure:

\`\`\`markdown
# Issue Context: $ISSUE_TITLE

## 🎯 Desired Outcome
[What should be achieved when this issue is resolved]

## 📍 Current Reality
[Factual assessment of current codebase state]
- Repository state: [current branch, last commit]
- Related components: [files/systems affected]
- Existing implementation: [what exists]
- Dependencies: [what's needed]

## 🔍 Issue Details
- **Issue Number**: #$ISSUE_NUMBER
- **Repository**: $REPO_FULL_NAME
- **Labels**: enhancement, documentation
- **URL**: $ISSUE_URL
- **Parent Session**: 84ad8cf1-54a7-445c-ac7f-a27475105c68

## 📝 Technical Analysis
[Analyze what needs to be built/changed]

### Integration Points
- [ ] Component 1 - [why relevant]
- [ ] Component 2 - [why relevant]

### Implementation Approach
[Proposed approach]

## ✅ Success Criteria
- [ ] [Specific testable condition]

## 🔗 Related Context
- Mission: /src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md
- Parent: Miadi/stories/multiverse_3act_2512012121/sessions/150-milestone-issue-handling-sessions/
\`\`\`

### 3. Begin Analysis

Start exploring the repository and documenting your findings.

**Working Directory**: $WORKSPACE_DIR
**Repository**: $REPO_WORKSPACE
**Context File**: $CONTEXT_FILE

Begin now.

EOF
)

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# LAUNCH CLAUDE SESSION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

claude --session-id "$SESSION_ID" \
    --dangerously-skip-permissions \
    --model haiku \
    --add-dir "/src /workspace $REPO_WORKSPACE" \
    -p "$PROMPT"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# POST-LAUNCH
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Session Launched"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Check workspace: $WORKSPACE_DIR"
echo "📊 Check hooks: $WORKSPACE_DIR/_claude_*.jsonl"
echo "📊 Check context: $CONTEXT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
