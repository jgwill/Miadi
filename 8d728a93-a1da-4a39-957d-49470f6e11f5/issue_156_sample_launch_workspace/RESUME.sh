#!/bin/bash
# Issue Session Resume Script
# Session ID: 8d728a93-a1da-4a39-957d-49470f6e11f5
# Issue: jgwill/Miadi#156

set -e

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# RESUMPTION METADATA (Updated on each call)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

SESSION_ID="8d728a93-a1da-4a39-957d-49470f6e11f5"
ISSUE_NUMBER=156
ISSUE_TITLE="Issue-specific session tracking"
REPO_OWNER="jgwill"
REPO_NAME="Miadi"
REPO_FULL_NAME="jgwill/Miadi"
REPO_WORKSPACE="/workspace/Miadi"
ISSUE_URL="https://github.com/jgwill/Miadi/issues/156"

# These would be passed as parameters from the handler
UPDATE_NUMBER="${1:-1}"
UPDATE_TYPE="${2:-comment}"  # comment, label, edit, etc.
UPDATE_TIMESTAMP="${3:-$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)}"

WORKSPACE_DIR="/src/_sessiondata/$SESSION_ID"
CONTEXT_FILE="$WORKSPACE_DIR/context/issue-${ISSUE_NUMBER}-update-${UPDATE_NUMBER}.md"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# ENVIRONMENT SETUP
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

source "$WORKSPACE_DIR/_env.sh"
cd "$WORKSPACE_DIR"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "♻️  Resuming Issue Session"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📋 Issue: $REPO_FULL_NAME#$ISSUE_NUMBER"
echo "🆔 Session: $SESSION_ID"
echo "🔄 Update: #$UPDATE_NUMBER ($UPDATE_TYPE)"
echo "⏰ Timestamp: $UPDATE_TIMESTAMP"
echo "📁 Workspace: $WORKSPACE_DIR"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# LOAD PREVIOUS CONTEXT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

PREVIOUS_CONTEXTS=$(ls "$WORKSPACE_DIR/context/" | tr '\n' ', ' | sed 's/,$//')
TOTAL_UPDATES=$UPDATE_NUMBER

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# GENERATE RESUMPTION PROMPT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# This would be dynamically generated based on webhook payload
UPDATE_CONTENT=$(cat <<'UPDATE_EOF'
## Update Details

**Type**: $UPDATE_TYPE
**Timestamp**: $UPDATE_TIMESTAMP

### What Changed

User comment added:
"Let's start with the documentation phase first. Create scaffolds and examples before implementing handlers."

UPDATE_EOF
)

PROMPT=$(cat <<EOF
You are RESUMING work on an active issue.

**⚠️ CONTINUATION MODE**
---
**This is UPDATE #$UPDATE_NUMBER** to an existing issue session.
**Previous updates processed**: $((UPDATE_NUMBER - 1))
**Session ID**: $SESSION_ID
---

**Issue Metadata**:
---
- Owner/Repo: $REPO_FULL_NAME
- Issue Number: #$ISSUE_NUMBER
- Title: $ISSUE_TITLE
- Current State: open
- URL: $ISSUE_URL
- Workspace: $REPO_WORKSPACE
---

**Session History**:
---
- Created: 2026-01-20T12:00:00.000Z
- Last Activity: 2026-01-20T15:45:00.000Z
- Updates Processed: $((UPDATE_NUMBER - 1))
- Previous Contexts: $PREVIOUS_CONTEXTS
---

$UPDATE_CONTENT

---

## Your Tasks (CONTINUATION MODE)

### 1. Review Previous Work

Before analyzing this update:
- CHECK existing context files in \`$WORKSPACE_DIR/context/\`
- UNDERSTAND what has already been documented
- REVIEW any proposed changes in \`$WORKSPACE_DIR/proposed/\`

### 2. Analyze This Update

- READ the update content above
- ASSESS how this affects the issue
- DETERMINE if approach needs adjustment

### 3. Create Update Context File

Create \`$CONTEXT_FILE\` with:

\`\`\`markdown
# Update #$UPDATE_NUMBER: $ISSUE_TITLE

## 🔄 Update Summary
- **Type**: $UPDATE_TYPE
- **Timestamp**: $UPDATE_TIMESTAMP
- **Session**: $SESSION_ID

## 📝 Update Content

[Summary of what changed]

## 🎯 Impact on Issue

[How this update affects the issue resolution]

## 📋 Adjusted Plan

[Any changes to the approach based on this update]

## ✅ Next Steps

- [ ] [Updated action items]

## 🔗 Related Contexts
- Initial: \`context/issue-$ISSUE_NUMBER-initial.md\`
- Previous updates: $PREVIOUS_CONTEXTS
\`\`\`

### 4. Continue Work

Resume working on the issue with this new context.

**Working Directory**: $WORKSPACE_DIR
**Repository**: $REPO_WORKSPACE
**Update Context**: $CONTEXT_FILE
**Previous Contexts**: $PREVIOUS_CONTEXTS

Continue now.

EOF
)

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# RESUME CLAUDE SESSION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

claude --resume "$SESSION_ID" \
    --dangerously-skip-permissions \
    --model haiku \
    --add-dir "/src /workspace $REPO_WORKSPACE" \
    -p "$PROMPT"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# POST-RESUMPTION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Session Resumed"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Total Updates: $TOTAL_UPDATES"
echo "📊 Latest Context: $CONTEXT_FILE"
echo "📊 Check workspace: $WORKSPACE_DIR"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
