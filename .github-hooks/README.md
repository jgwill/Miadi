# GitHub Webhook Hooks

Local hook system for GitHub webhook events, analogous to `.git/hooks`.

## 📁 Structure

```
.github-hooks/
├── push                    # Triggered on push events
├── issues                  # Triggered on issue events
├── issue_comment          # Triggered on issue comment events
├── pull_request           # Triggered on PR events
├── pull_request_review    # Triggered on PR review events
├── sub_issues             # Triggered on sub-issue events
├── release                # Triggered on release events
├── ping                   # Triggered on ping events
└── *                      # Any event type
```

## 🎯 Hook Script Requirements

Each hook script:
- Must be executable (`chmod +x`)
- Receives webhook data via stdin (JSON)
- Receives event metadata via environment variables:
  - `WEBHOOK_EVENT_TYPE` - GitHub event type (push, issues, etc.)
  - `WEBHOOK_EVENT_ID` - Unique event ID
  - `WEBHOOK_STRUCTURED_KEY` - Redis key for agent-friendly data
  - `WEBHOOK_REPOSITORY` - Full repository name (owner/repo)
  - `WEBHOOK_TIMESTAMP` - Event timestamp

## 📝 Example Hook

```bash
#!/bin/bash
# .github-hooks/push

# Read webhook payload from stdin
PAYLOAD=$(cat)

# Extract commit message
MESSAGE=$(echo "$PAYLOAD" | jq -r '.agentData.push.commits[0].message // "No message"')

echo "🚀 Push detected: $MESSAGE"
echo "📍 Repository: $WEBHOOK_REPOSITORY"
echo "⏰ Timestamp: $WEBHOOK_TIMESTAMP"

# Trigger custom processing
# ./scripts/process-commit.sh "$PAYLOAD"
```

## 🔧 Usage

1. Create executable script in `.github-hooks/` matching event type
2. Script auto-executes when matching webhook received
3. Check logs at `/a/src/logs.miadi.log` for execution traces

## ⚙️ Environment Variables

### GIT_USER
Specifies the user account for git operations (clone, pull, push, etc.).

**Default**: `jgi`
**Location**: `.env` file
**Usage**: Set `GIT_USER=<username>` to run git commands as a specific user.

### System Requirements

**Sudoers Configuration**: The webhook server user (e.g., `mia`) must have sudo permissions to run git commands as `GIT_USER` without password prompts.

Add to `/etc/sudoers.d/webhook-git`:
```
mia ALL=(jgi) NOPASSWD: /usr/bin/git, /usr/bin/gh, /bin/mkdir
```

## 🌊 Event Flow

```
GitHub → /api/workflow/webhook → ETL Transform → Redis Storage → Hook Execution
```

## 🛠️ Testing Hooks

```bash
# Test hook with sample payload
cat sample-payload.json | WEBHOOK_EVENT_TYPE=push ./.github-hooks/push

# Test all hooks for an event type
./scripts/test-hooks.sh push sample-push.json
```
