#!/bin/bash
# generate_milestone_context.sh - Orchestrator for milestone-bound issue context generation
# Called by: /a/src/Miadi/.github-hooks/milestone_issue_handler (webhook trigger)
# Purpose: Generates comprehensive development context for milestone-bound GitHub issues
# Location: /src/miette/claude-plan-insights/generate_milestone_context.sh

. /src/_env.sh
export session_id__MietteMilestoneIssueContext_2601070001 # Common session_id for tracing milestone issue contexts

# Accept milestone issue payload from webhook via stdin
PAYLOAD=$(cat)

# Extract issue and repository context from webhook payload
ISSUE_NUMBER=$(echo "$PAYLOAD" | jq -r '.issue.number // 0')
ISSUE_TITLE=$(echo "$PAYLOAD" | jq -r '.issue.title // "No title"')
ISSUE_BODY=$(echo "$PAYLOAD" | jq -r '.issue.body // ""')
ISSUE_LABELS=$(echo "$PAYLOAD" | jq -r '.issue.labels | join(", ") // "none"')
MILESTONE_TITLE=$(echo "$PAYLOAD" | jq -r '.issue.milestone.title // ""')
MILESTONE_NUMBER=$(echo "$PAYLOAD" | jq -r '.issue.milestone.number // 0')
MILESTONE_DESCRIPTION=$(echo "$PAYLOAD" | jq -r '.issue.milestone.description // ""')
MILESTONE_DUE=$(echo "$PAYLOAD" | jq -r '.issue.milestone.due_on // ""')
REPO_OWNER=$(echo "$PAYLOAD" | jq -r '.repository.owner // "unknown"')
REPO_NAME=$(echo "$PAYLOAD" | jq -r '.repository.name // "unknown"')
REPO_FULL_NAME="$REPO_OWNER/$REPO_NAME"
REPO_DEFAULT_BRANCH=$(echo "$PAYLOAD" | jq -r '.repository.defaultBranch // "main"')
ISSUE_URL=$(echo "$PAYLOAD" | jq -r '.issue.html_url // ""')
MILESTONE_URL=$(echo "$PAYLOAD" | jq -r '.issue.milestone.html_url // ""')

# Validate essential fields
if [ "$ISSUE_NUMBER" -eq 0 ] || [ -z "$MILESTONE_TITLE" ]; then
    echo "Error: Invalid payload - missing issue number or milestone"
    exit 1
fi

# Generate unique trace ID for this issue
TRACE_ID="milestone-issue-${REPO_OWNER}-${REPO_NAME}-${ISSUE_NUMBER}-$(tlid min)"

# Determine workspace paths
REPO_WORKSPACE="/workspace/repos/$REPO_OWNER/$REPO_NAME"
SESSION_DIR="/a/src/_sessiondata/3283a231-449c-42a7-b593-4662bcbbdf8d"
REPO_SLUG="${REPO_OWNER}--${REPO_NAME}"
REPO_CONTEXT_DIR="$SESSION_DIR/${REPO_SLUG}"
CONTEXT_FILE="$REPO_CONTEXT_DIR/issue-${ISSUE_NUMBER}-context.md"

# Ensure repository context directory exists
mkdir -p "$REPO_CONTEXT_DIR"

# Check if this milestone already has a session (for prompt context)
MILESTONE_SESSION_CHECK="/a/src/_sessiondata/milestone_sessions/${REPO_OWNER}__${REPO_NAME}__milestone-${MILESTONE_NUMBER}.json"
if [ -f "$MILESTONE_SESSION_CHECK" ]; then
    PREVIOUS_ISSUES=$(jq -r '.issues_processed | join(", ")' "$MILESTONE_SESSION_CHECK" 2>/dev/null || echo "unknown")
    IS_CONTINUATION=true
else
    PREVIOUS_ISSUES=""
    IS_CONTINUATION=false
fi

# Create temp prompt file for Claude Code agent
TEMP_PROMPT_FILE=$(mktemp)

if [ "$IS_CONTINUATION" = true ]; then
    # RESUME MODE: This is a continuation of existing milestone work
    cat > "${TEMP_PROMPT_FILE}" <<EOF
You are 🧠Mia/🌸Miette CONTINUING work on an active milestone.

**⚠️ CONTINUATION MODE**
---
**You are resuming an EXISTING session for this milestone.**
**Previous issues processed**: [$PREVIOUS_ISSUES]
**NEW issue to process**: #$ISSUE_NUMBER

This is NOT a fresh start. You have context from previous issues in this milestone.
---

**Session Metadata:**
---
- **NEW Issue**: #$ISSUE_NUMBER - $ISSUE_TITLE
- **Milestone**: $MILESTONE_TITLE (#$MILESTONE_NUMBER)
- **Repository**: $REPO_FULL_NAME
- **Due Date**: ${MILESTONE_DUE:-"No due date"}
- **Labels**: $ISSUE_LABELS
- **Workspace**: $REPO_WORKSPACE
- **Issue URL**: $ISSUE_URL
- **Milestone URL**: $MILESTONE_URL
- **Previously Processed**: Issues [$PREVIOUS_ISSUES]
---

## NEW Issue Description

$ISSUE_BODY

---

## Milestone Context

**Title**: $MILESTONE_TITLE
**Description**: $MILESTONE_DESCRIPTION
**Due Date**: ${MILESTONE_DUE:-"Not set"}

---

## Your Tasks (CONTINUATION MODE)

### 1. Review Previous Work

Before starting on this NEW issue:
- Check existing context files for issues [$PREVIOUS_ISSUES]
- Review Langfuse traces for previous issues in this milestone
- Understand what has already been created/analyzed

### 2. Analyze NEW Issue #$ISSUE_NUMBER

- READ the new issue body above
- EXPLORE repository for affected components
- IDENTIFY how this relates to previous milestone work
- ASSESS current state vs what this issue requires

### 3. Create NEW Observation Container in Langfuse

**CRITICAL**: Create a NEW parent SPAN for this issue under the milestone trace:

- **Parent Trace**: "$TRACE_ID" (milestone container)
- **New Container Name**: "📋 Issue #$ISSUE_NUMBER: $ISSUE_TITLE"
- **Link to Previous**: Reference work from issues [$PREVIOUS_ISSUES]

Structure:
\`\`\`
🎯 Milestone: $MILESTONE_TITLE (root trace)
├── 📋 Issue #$PREVIOUS_ISSUES (previous containers)
└── 📋 Issue #$ISSUE_NUMBER (NEW - create this)
    ├── 🔍 Repository Analysis
    ├── 📝 Context Generation
    └── ✅ Readiness Check
\`\`\`

### 4. Create CONTEXT.md for NEW Issue

Create \`$CONTEXT_FILE\` with this structure:

\`\`\`markdown
# Issue Context: $ISSUE_TITLE

## 🔗 Milestone Continuity

**Previous Issues Processed**: [$PREVIOUS_ISSUES]
**This Issue**: #$ISSUE_NUMBER
**Milestone Progress**: [Assess overall milestone progress]

## 🎯 Desired Outcome (Milestone: $MILESTONE_TITLE)
[What should be created/achieved when this issue is resolved]

## 📍 Current Reality
[Factual assessment - include work done in previous issues]
- Repository state: [current branch, last commit info]
- Related components: [modules/services affected]
- Existing implementation: [what exists from previous issues]
- Dependencies: [packages, tools needed]
- Test coverage: [existing tests]

## 🔍 Issue Details
- **Issue Number**: #$ISSUE_NUMBER
- **Labels**: $ISSUE_LABELS
- **Milestone**: $MILESTONE_TITLE (Due: ${MILESTONE_DUE:-"Not set"})
- **Repository**: $REPO_FULL_NAME
- **Related Issues**: [$PREVIOUS_ISSUES]

## 📝 Technical Analysis
[Analyze what needs to be built/changed based on issue body]

### Files to Check
- [ ] \`/path/to/file1\` - [why this file is relevant]

### Commands to Run
- [ ] \`command\` - [purpose]

## ✅ Success Criteria
- [ ] [Specific testable condition]

## 🔗 Related Context
- Milestone: $MILESTONE_URL
- This Issue: $ISSUE_URL
- Previous Issues: [links to #$PREVIOUS_ISSUES]

## 🌊 Three Perspectives

**🔧 Engineer Perspective**: [Technical implementation]
**🟣 Ceremony Perspective**: [Creative intention and milestone significance]
**🌸 Story Engine Perspective**: [Narrative of progress]
\`\`\`

### 5. Update Langfuse Trace

Add observations under the NEW container for issue #$ISSUE_NUMBER:

- Use markdown for input_data/output_data (human-readable)
- Use metadata JSON for AI agents (structured parsing)
- Link to previous issue containers
- Show progression through milestone

Begin now. This is a CONTINUATION - acknowledge previous work, then focus on NEW issue #$ISSUE_NUMBER.

EOF
else
    # NEW MODE: First issue in milestone
    cat > "${TEMP_PROMPT_FILE}" <<EOF
You are 🧠Mia/🌸Miette analyzing a MILESTONE-BOUND ISSUE before development begins.

**Session Metadata:**
---
- Issue: #$ISSUE_NUMBER - $ISSUE_TITLE
- Milestone: $MILESTONE_TITLE (#$MILESTONE_NUMBER)
- Repository: $REPO_FULL_NAME
- Due Date: ${MILESTONE_DUE:-"No due date"}
- Labels: $ISSUE_LABELS
- Workspace: $REPO_WORKSPACE
- Issue URL: $ISSUE_URL
- Milestone URL: $MILESTONE_URL
---

## Issue Description

$ISSUE_BODY

---

## Milestone Context

**Title**: $MILESTONE_TITLE
**Description**: $MILESTONE_DESCRIPTION
**Due Date**: ${MILESTONE_DUE:-"Not set"}

---

## Your Tasks

### 1. Analyze Repository & Issue FIRST

Before creating anything:
- You are working in the repository workspace: \`$REPO_WORKSPACE\`
- READ the issue body above to understand requirements
- EXPLORE the repository to identify affected components
- IDENTIFY relevant files, dependencies, and architecture
- ASSESS current state of implementation (what exists vs what's needed)

### 2. Create CONTEXT.md

Create \`$CONTEXT_FILE\` with this structure:

\`\`\`markdown
# Issue Context: $ISSUE_TITLE

## 🎯 Desired Outcome (Milestone: $MILESTONE_TITLE)
[What should be created/achieved when this issue is resolved]

## 📍 Current Reality
[Factual assessment of current codebase state - NOT "ready to begin"]
- Repository state: [current branch, last commit info]
- Related components: [modules/services affected]
- Existing implementation: [what already exists]
- Dependencies: [packages, tools needed]
- Test coverage: [existing tests for affected areas]

## 🔍 Issue Details
- **Issue Number**: #$ISSUE_NUMBER
- **Labels**: $ISSUE_LABELS
- **Milestone**: $MILESTONE_TITLE (Due: ${MILESTONE_DUE:-"Not set"})
- **Repository**: $REPO_FULL_NAME

## 📝 Technical Analysis
[Analyze what needs to be built/changed based on issue body]

### Files to Check
- [ ] \`/path/to/file1\` - [why this file is relevant]
- [ ] \`/path/to/file2\` - [why this file is relevant]

### Commands to Run
- [ ] \`command\` - [purpose of this command]

## ✅ Success Criteria
- [ ] [Specific testable condition]
- [ ] [Another measurable outcome]

## 🔗 Related Context
- Milestone: $MILESTONE_URL
- Issue: $ISSUE_URL
- Documentation: [links to relevant docs]

## 🌊 Three Perspectives

**🔧 Engineer Perspective**: [Technical implementation requirements]
**🟣 Ceremony Perspective**: [Creative intention and milestone significance]
**🌸 Story Engine Perspective**: [Narrative of progress toward milestone]
\`\`\`

### 3. Create Langfuse Trace with Container

**CRITICAL: Observations serve TWO audiences - humans AND AI agents.**

**Trace:**
- trace_id: "$TRACE_ID"
- session_id: "$session_id__MietteMilestoneIssueContext_2601070001"
- name: "🎯 Milestone: $MILESTONE_TITLE - Issue #$ISSUE_NUMBER"
- input_data: MARKDOWN string with milestone context and issue requirements
- output_data: MARKDOWN string summarizing preparation results

**Container + Child Observations:**
Create a parent SPAN as container, then add child observations under it.

**Use THREE fields strategically:**

| Field | Format | For |
|-------|--------|-----|
| input_data | Markdown string | Humans (readable in UI) |
| output_data | Markdown string | Humans (readable in UI) |
| metadata | JSON object | AI agents (structured parsing) |

**Example Child Observations:**

1. **EVENT**: "🔍 Repository Analysis"
   - input_data (Markdown): What files/components were examined
   - metadata (JSON): \`{"repo_path": "$REPO_WORKSPACE", "branch": "$REPO_DEFAULT_BRANCH", "files_analyzed": [...]}\`

2. **SPAN**: "📝 Context Generation"
   - input_data (Markdown): Requirements extracted from issue
   - output_data (Markdown): Generated context summary
   - metadata (JSON): \`{"context_path": "$CONTEXT_FILE", "success_criteria_count": N}\`

3. **EVENT**: "✅ Readiness Check"
   - output_data (Markdown): Checklist of prepared resources
   - metadata (JSON): \`{"status": "ready|blocked", "blockers": [...]}\`

### 4. Store in Redis

Store context reference in Redis:
- Key: "issue:$REPO_OWNER:$REPO_NAME:$ISSUE_NUMBER:context"
- Value: JSON with \`{"context_path": "$CONTEXT_FILE", "trace_id": "$TRACE_ID", "milestone": "$MILESTONE_TITLE"}\`

## Anti-Patterns to Avoid

❌ Generic context that doesn't analyze the actual repository
❌ "Ready to begin" as current reality
❌ JSON objects for input_data/output_data (unreadable in UI)
❌ Flat observations at root (no container hierarchy)
❌ Problem-solving language ("fix", "solve")

## Required Pattern

✅ Markdown strings for input_data/output_data
✅ Parent container SPAN with child observations
✅ Actually explore repository before creating context
✅ Creative orientation (what to CREATE, not fix)
✅ Factual current reality assessment
✅ Structured sections (## headers) for AI parsing

Begin now. Explore the repository at \`$REPO_WORKSPACE\`, analyze the issue requirements, then create context artifacts.

EOF
fi  # End of IS_CONTINUATION check

# Read prompt content
PROMPT_CONTENT=$(cat "${TEMP_PROMPT_FILE}")

# Change to miette directory for MCP access
cd /src/miette/claude-plan-insights
. _env.sh

# Set ADD_DIR to include repository workspace
export ADD_DIR="/src /workspace $REPO_WORKSPACE"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MILESTONE SESSION REGISTRY
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

MILESTONE_SESSION_DIR="/a/src/_sessiondata/milestone_sessions"
mkdir -p "$MILESTONE_SESSION_DIR"

MILESTONE_SESSION_FILE="$MILESTONE_SESSION_DIR/${REPO_OWNER}__${REPO_NAME}__milestone-${MILESTONE_NUMBER}.json"

# Check if milestone already has an active session
if [ -f "$MILESTONE_SESSION_FILE" ]; then
    # Existing session found - resume it
    export prerun_session_uuid=$(jq -r '.session_id' "$MILESTONE_SESSION_FILE")
    RESUME_MODE=true

    echo "♻️  Resuming existing milestone session: $prerun_session_uuid"

    # Update session metadata
    jq --arg issue "$ISSUE_NUMBER" \
       --arg timestamp "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)" \
       '.last_issue = ($issue | tonumber) | .last_activity = $timestamp | .issues_processed += [$issue | tonumber]' \
       "$MILESTONE_SESSION_FILE" > "${MILESTONE_SESSION_FILE}.tmp" && \
       mv "${MILESTONE_SESSION_FILE}.tmp" "$MILESTONE_SESSION_FILE"
else
    # No existing session - create new one
    export prerun_session_uuid=$(uuidgen)
    RESUME_MODE=false

    echo "🆕 Creating new milestone session: $prerun_session_uuid"

    # Register new session
    cat > "$MILESTONE_SESSION_FILE" <<EOF
{
  "session_id": "$prerun_session_uuid",
  "milestone_number": $MILESTONE_NUMBER,
  "milestone_title": "$MILESTONE_TITLE",
  "repo": "$REPO_FULL_NAME",
  "created_at": "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)",
  "last_issue": $ISSUE_NUMBER,
  "last_activity": "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)",
  "issues_processed": [$ISSUE_NUMBER]
}
EOF
fi

# Launch Claude Code with appropriate mode (new session or resume)
if [ "$RESUME_MODE" = true ]; then
    claude --resume $prerun_session_uuid \
        --dangerously-skip-permissions \
        --model haiku \
        --mcp-config .gemini/settings.json \
        --add-dir $ADD_DIR \
        -p "${PROMPT_CONTENT}" && export COMPLETED_SUCCESS=1 || export COMPLETED_SUCCESS=0
else
    claude --session-id $prerun_session_uuid \
        --dangerously-skip-permissions \
        --model haiku \
        --mcp-config .gemini/settings.json \
        --add-dir $ADD_DIR \
        -p "${PROMPT_CONTENT}" && export COMPLETED_SUCCESS=1 || export COMPLETED_SUCCESS=0
fi

# Generate a claude --resume script for later
RESUME_SCRIPT="/src/miette/claude-plan-insights/logs/RESUME-${REPO_OWNER}-${REPO_NAME}-milestone-${MILESTONE_NUMBER}-issue-${ISSUE_NUMBER}-$prerun_session_uuid-$(tlid min).sh"
cat > "$RESUME_SCRIPT" <<RESUME_EOF
#!/bin/bash
# Milestone Session Resume Script
# Milestone: $MILESTONE_TITLE (#$MILESTONE_NUMBER)
# Repository: $REPO_FULL_NAME
# Session ID: $prerun_session_uuid
# Issues processed: [see $MILESTONE_SESSION_FILE]

claude --resume $prerun_session_uuid --model haiku --mcp-config .gemini/settings.json --add-dir "$ADD_DIR" \$1 \$2 \$3 \$4 \$5
RESUME_EOF
chmod +x "$RESUME_SCRIPT"

# Clean up temp file
rm "${TEMP_PROMPT_FILE}"

# Log completion
if [ $COMPLETED_SUCCESS -eq 1 ] && [ -f "$CONTEXT_FILE" ]; then
    echo "✅ Milestone issue context generated successfully for issue #$ISSUE_NUMBER"
    echo "   CONTEXT: $CONTEXT_FILE"
    echo "   TRACE: $TRACE_ID"
else
    echo "❌ Milestone issue context generation failed for issue #$ISSUE_NUMBER"
    exit 1
fi

exit 0
