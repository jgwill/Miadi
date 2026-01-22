#!/bin/bash
# Environment Variables for Issue Session
# Session ID: 8d728a93-a1da-4a39-957d-49470f6e11f5
# Issue: jgwill/Miadi#156

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# SESSION METADATA
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export SESSION_ID="8d728a93-a1da-4a39-957d-49470f6e11f5"
export SESSION_MODE="issue_tracking"
export PARENT_SESSION_ID="84ad8cf1-54a7-445c-ac7f-a27475105c68"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# ISSUE METADATA
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export ISSUE_NUMBER=156
export ISSUE_TITLE="Issue-specific session tracking"
export ISSUE_URL="https://github.com/jgwill/Miadi/issues/156"
export ISSUE_STATE="open"
export ISSUE_LABELS="enhancement,documentation"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# REPOSITORY METADATA
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export REPO_OWNER="jgwill"
export REPO_NAME="Miadi"
export REPO_FULL_NAME="jgwill/Miadi"
export REPO_DEFAULT_BRANCH="main"
export REPO_WORKSPACE="/workspace/Miadi"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# WORKSPACE PATHS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export WORKSPACE_DIR="/src/_sessiondata/$SESSION_ID"
export CONTEXT_DIR="$WORKSPACE_DIR/context"
export PROPOSED_DIR="$WORKSPACE_DIR/proposed"
export HOOKS_DIR="$WORKSPACE_DIR"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# SESSION REGISTRY
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export REGISTRY_DIR="/a/src/_sessiondata/issue_sessions"
export REGISTRY_FILE="$REGISTRY_DIR/${REPO_OWNER}__${REPO_NAME}__issue-${ISSUE_NUMBER}.json"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# CLAUDE CONFIGURATION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export CLAUDE_MODEL="haiku"
export CLAUDE_ADD_DIRS="/src /workspace $REPO_WORKSPACE"
export CLAUDE_SKIP_PERMISSIONS="--dangerously-skip-permissions"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# HOOK INTEGRATION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# These are read by scripts/claude_hooks/* to know where to write
export CLAUDE_SESSION_DATA_DIR="$WORKSPACE_DIR"
export CLAUDE_HOOKS_OUTPUT_DIR="$WORKSPACE_DIR"

# Hook output files
export HOOK_NOTIFICATION="$WORKSPACE_DIR/_claude_Notification.jsonl"
export HOOK_POST_TOOL_USE="$WORKSPACE_DIR/_claude_PostToolUse.jsonl"
export HOOK_PRE_TOOL_USE="$WORKSPACE_DIR/_claude_PreToolUse.jsonl"
export HOOK_USER_INPUTS="$WORKSPACE_DIR/_claude_user_inputs.jsonl"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MIADI-18 INTEGRATION
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export MIADI_WORKSPACE="/workspace/Miadi-18"
export ISSUE_SESSION_TRACKING_STATE=1

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# WEBHOOK HANDLER
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export WEBHOOK_HANDLER="/a/src/Miadi/.github-hooks/issue_session_handler"
export WATCH_LIST_CONFIG="/a/src/Miadi/.github-hooks/watched_repos.json"
export WEBHOOK_OUTPUT_LOG="/src/logs-webhook-output.log"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# TIMESTAMPS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export SESSION_CREATED_AT="2026-01-20T12:00:00.000Z"
export SESSION_LAST_ACTIVITY="2026-01-20T15:45:00.000Z"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# MISSION CONTEXT
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

export MISSION_FILE="/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/MISSION_251231.md"
export CLAUDE_MD="/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/CLAUDE.md"
export SAMPLE_WORKSPACE="/src/Miadi/8d728a93-a1da-4a39-957d-49470f6e11f5/issue_156_sample_launch_workspace"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# UTILITY FUNCTIONS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Get current timestamp in ISO format
timestamp() {
    date -u +%Y-%m-%dT%H:%M:%S.%3NZ
}

# Log to webhook output
log_webhook() {
    echo "[$(timestamp)] $1" | tee -a "$WEBHOOK_OUTPUT_LOG"
}

# Create directory if it doesn't exist
ensure_dir() {
    mkdir -p "$1"
}

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# ENSURE WORKSPACE STRUCTURE
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

ensure_dir "$WORKSPACE_DIR"
ensure_dir "$CONTEXT_DIR"
ensure_dir "$PROPOSED_DIR"
ensure_dir "$REGISTRY_DIR"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# DEBUGGING
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

if [ "${DEBUG:-0}" = "1" ]; then
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "🐛 Environment Variables Loaded"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
    echo "Session ID: $SESSION_ID"
    echo "Issue: $REPO_FULL_NAME#$ISSUE_NUMBER"
    echo "Workspace: $WORKSPACE_DIR"
    echo "Registry: $REGISTRY_FILE"
    echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
fi
