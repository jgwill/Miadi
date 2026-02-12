# 🪝 GitHub Webhook Local Hooks System

Local hook system for GitHub webhook events, analogous to `.git/hooks`. Bash scripts are automatically triggered when GitHub sends webhook events to the server.

## 🎯 Overview

When a GitHub webhook is received:
1. **ETL Transform**: Event parsed and transformed to agent-friendly format
2. **Redis Storage**: Event data stored in Redis with structured keys
3. **Queue Push**: Event ID added to processing queue
4. **Hook Execution**: Matching bash scripts in `.github-hooks/` are executed (non-blocking)

## 📁 Hook Directory Structure

\`\`\`
.github-hooks/
├── README.md              # Hook system documentation
├── push                   # Triggered on push events
├── issues                 # Triggered on issue events
├── issue_comment         # Triggered on issue comment events
├── sub_issues            # Triggered on sub-issue dependency events
├── pull_request          # Triggered on PR events (create this)
├── pull_request_review   # Triggered on PR review events (create this)
├── release               # Triggered on release events (create this)
├── ping                  # Triggered on ping events (create this)
└── *                     # Wildcard hook for all events (create this)
\`\`\`

## 🔧 Creating a Hook

### 1. Create Executable Script

\`\`\`bash
# Create hook file (must match GitHub event type)
touch .github-hooks/issues
chmod +x .github-hooks/issues
\`\`\`

### 2. Write Hook Script

\`\`\`bash
#!/bin/bash
# .github-hooks/issues

# Read webhook payload from stdin (full agent-friendly JSON)
PAYLOAD=$(cat)

# Extract data using jq
ISSUE_NUMBER=$(echo "$PAYLOAD" | jq -r '.issue.number // 0')
ISSUE_TITLE=$(echo "$PAYLOAD" | jq -r '.issue.title // "No title"')

# Environment variables available:
# - WEBHOOK_EVENT_TYPE     (e.g., "issues", "push")
# - WEBHOOK_EVENT_ID       (e.g., "github:webhook:251207022219")
# - WEBHOOK_STRUCTURED_KEY (Redis key for agent data)
# - WEBHOOK_REPOSITORY     (e.g., "jgwill/Miadi")
# - WEBHOOK_TIMESTAMP      (ISO 8601 timestamp)
# - WEBHOOK_SENDER         (GitHub username)
# - WEBHOOK_ACTION         (e.g., "opened", "closed")

echo "Issue #$ISSUE_NUMBER: $ISSUE_TITLE"

# Your custom processing here
# - Call external scripts
# - Trigger API endpoints
# - Update databases
# - Send notifications

exit 0
\`\`\`

### 3. Test Hook Locally

\`\`\`bash
# Test with generated payload
./scripts/test-hook.sh issues

# Test with custom payload file
./scripts/test-hook.sh issues sample-payloads/issue-opened.json
\`\`\`

## 📊 Available Event Types

Based on current webhook subscriptions:

| Event Type | Description | Hook File |
|------------|-------------|-----------|
| `push` | Git push to repository | `.github-hooks/push` |
| `issues` | Issue opened, edited, closed, etc. | `.github-hooks/issues` |
| `issue_comment` | Comment created, edited, deleted | `.github-hooks/issue_comment` |
| `sub_issues` | Sub-issue dependencies (structural tension!) | `.github-hooks/sub_issues` |
| `pull_request` | PR opened, closed, merged, etc. | `.github-hooks/pull_request` |
| `pull_request_review` | PR review submitted | `.github-hooks/pull_request_review` |
| `release` | Release published, edited | `.github-hooks/release` |
| `ping` | Webhook registration ping | `.github-hooks/ping` |

## 🔍 Payload Structure

Hooks receive agent-friendly JSON via stdin:

\`\`\`json
{
  "eventType": "issues",
  "eventId": "github:issues:251207023419",
  "timestamp": "2025-12-07T07:34:19.379Z",
  "repository": {
    "owner": "jgwill",
    "name": "Miadi",
    "fullName": "jgwill/Miadi",
    "url": "https://github.com/jgwill/Miadi",
    "isPrivate": false,
    "defaultBranch": "main"
  },
  "issue": {
    "number": 115,
    "title": "Local Hooking System for Webhooks",
    "body": "...",
    "state": "open",
    "labels": ["enhancement"],
    "assignees": ["jgwill"],
    "author": "jgwill",
    "url": "https://github.com/jgwill/Miadi/issues/115",
    "isPullRequest": false,
    "commentsCount": 0,
    "reactions": { "total": 0, ... }
  },
  "action": "opened",
  "sender": {
    "login": "jgwill",
    "type": "User",
    "url": "https://github.com/jgwill"
  }
}
\`\`\`

## 🛠️ Common Use Cases

### 1. Auto-Label Issues

\`\`\`bash
#!/bin/bash
# .github-hooks/issues
PAYLOAD=$(cat)
TITLE=$(echo "$PAYLOAD" | jq -r '.issue.title')
NUMBER=$(echo "$PAYLOAD" | jq -r '.issue.number')

if echo "$TITLE" | grep -iq "bug"; then
  gh issue edit "$NUMBER" --add-label "bug" -R "$WEBHOOK_REPOSITORY"
fi
\`\`\`

### 2. Trigger Structural Tension Charts

\`\`\`bash
#!/bin/bash
# .github-hooks/sub_issues
PAYLOAD=$(cat)

# Update structural tension chart when dependencies change
curl -X POST http://localhost:3335/api/ceremony/tension/chart/update \
  -H "Content-Type: application/json" \
  -d "$PAYLOAD"
\`\`\`

### 3. Send Notifications

\`\`\`bash
#!/bin/bash
# .github-hooks/pull_request
PAYLOAD=$(cat)

if [[ "$WEBHOOK_ACTION" == "opened" ]]; then
  # Notify team via Slack/Discord/etc
  curl -X POST https://hooks.slack.com/... \
    -d "{\"text\":\"New PR in $WEBHOOK_REPOSITORY\"}"
fi
\`\`\`

### 4. Custom Processing Pipeline

\`\`\`bash
#!/bin/bash
# .github-hooks/push
PAYLOAD=$(cat)

# Extract commit data
COMMITS=$(echo "$PAYLOAD" | jq -c '.push.commits[]')

# Process each commit
echo "$COMMITS" | while IFS= read -r commit; do
  MSG=$(echo "$commit" | jq -r '.message')
  # Your processing logic
done
\`\`\`

## 📡 API Endpoints

### List Installed Hooks

\`\`\`bash
curl http://localhost:3335/api/hooks/list
\`\`\`

Response:
\`\`\`json
{
  "hooksDirectory": "/a/src/Miadi-18/.github-hooks",
  "installedHooks": ["push", "issues", "issue_comment", "sub_issues"],
  "count": 4,
  "description": "Hooks are executed when matching GitHub webhook events are received"
}
\`\`\`

## 🔍 Monitoring Hook Execution

Hook execution is traced in `/a/src/logs.miadi.log`:

\`\`\`bash
# View hook execution logs
tail -f /a/src/logs.miadi.log | grep hook

# Example trace entries:
{"ts":"...","label":"hooks.execute.start","data":{"eventType":"issues","eventId":"..."}}
{"ts":"...","label":"hook.execute.start","data":{"hook":"issues","eventType":"issues",...}}
{"ts":"...","label":"hook.execute.success","data":{"hook":"issues","executionTime":123}}
{"ts":"...","label":"webhook.hooks.executed","data":{"hooksRun":1,"successful":1,"failed":0}}
\`\`\`

## ⚙️ Configuration

Hooks run with:
- **Timeout**: 30 seconds max execution time
- **Max Buffer**: 1MB stdout/stderr
- **Working Directory**: Project root (`/a/src/Miadi-18`)
- **Execution**: Non-blocking (async, doesn't delay webhook response)

## 🚨 Error Handling

If a hook fails:
- Webhook processing continues normally
- Failure logged to trace system
- Other hooks still execute
- No impact on GitHub webhook delivery

## 🧪 Testing

\`\`\`bash
# Test specific hook
./scripts/test-hook.sh push

# Test with custom payload
./scripts/test-hook.sh issues test-payloads/issue-opened.json

# Create test payload
cat > test-payload.json <<EOF
{
  "eventType": "push",
  "repository": {"fullName": "test/repo"},
  "push": {"commits": [{"message": "Test commit"}]}
}
EOF

./scripts/test-hook.sh push test-payload.json
\`\`\`

## 📝 Best Practices

1. **Keep Hooks Fast**: Hooks run async but should complete quickly
2. **Idempotent**: Hooks may be called multiple times for same event
3. **Error Handling**: Use `set -e` and check exit codes
4. **Logging**: Log to `/a/src/logs.miadi.log` for traceability
5. **Dependencies**: Check required tools (jq, curl, gh) exist
6. **Permissions**: Ensure scripts are executable (`chmod +x`)

## 🔗 Integration with Existing Systems

The hook system integrates seamlessly with:

- **ETL Pipeline**: `lib/github-webhook-etl.ts` - Transforms webhook data
- **Redis Storage**: Structured keys in Redis for agent access
- **Event Queue**: `github:events:queue` for async processing
- **Trace System**: `@/lib/tracer` for observability
- **MCP Servers**: Can trigger MCP tool calls (threeways, STC, etc.)

## 🌀 Structural Tension Connection

The `sub_issues` hook is particularly important for **structural tension charting**. It tracks:
- Parent/sub-issue relationships
- Blocked-by dependencies
- Issue hierarchy changes

This enables automatic updates to structural tension visualizations as the issue graph evolves.

## 📚 Related Files

- `.github-hooks/` - Hook scripts directory
- `lib/github-webhook-hooks.ts` - Hook execution engine (lib/github-webhook-hooks.ts:1)
- `app/api/workflow/webhook/route.ts` - Webhook receiver (app/api/workflow/webhook/route.ts:193)
- `lib/github-webhook-etl.ts` - ETL transformer
- `scripts/test-hook.sh` - Hook testing utility
- `app/api/hooks/list/route.ts` - Hooks API endpoint

---

**Status**: ✅ Implemented and integrated into webhook processing pipeline
**Issue**: jgwill/Miadi#115
**Architecture**: Analogous to `.git/hooks` for GitHub webhooks
