# GitHub Webhook Hooks

Local hook system for GitHub webhook events, analogous to `.git/hooks`.

## 📁 Structure

\`\`\`
.github-hooks/
├── stc                       # Shared STC bot handler
├── stcgoal                   # Goal tracking bot hook
├── stcissue                  # Current-reality / issue tracking bot hook
├── stcmastery                # Mastery tracking bot hook
├── stckin                    # Kinship tracking bot hook
├── push                      # Triggered on push events
├── issues                    # Triggered on issue events (with narrative analysis)
├── issue_comment             # Triggered on issue comment events
├── pull_request              # Triggered on PR events
├── pull_request_review       # Triggered on PR review events
├── sub_issues                # Triggered on sub-issue events
├── reaction                  # Triggered per new reaction (polled, GitHub sends no event; jgwill/Miadi#688)
├── release                   # Triggered on release events
├── newsessionuuid            # Triggered on new session events
├── ping                      # Triggered on ping events
├── milestone_issue_handler   # Invoked by issues hook for milestone-bound issues
├── narrative_processor.sh    # Invoked by issue hooks for narrative intelligence
└── *                         # Any event type
\`\`\`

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

\`\`\`bash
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
\`\`\`

## 🔧 Usage

1. Create executable script in `.github-hooks/` matching event type
2. Script auto-executes when matching webhook received
3. Check logs at `/a/src/logs.miadi.log` for execution traces

## ⚙️ Environment Variables

### Webhook Context Variables
Set by the webhook receiver for all hooks:
- `WEBHOOK_EVENT_TYPE` - GitHub event type (push, issues, pull_request, etc.)
- `WEBHOOK_EVENT_ID` - Unique event ID (github:webhook:TIMESTAMP)
- `WEBHOOK_STRUCTURED_KEY` - Redis key for agent-friendly data storage
- `WEBHOOK_REPOSITORY` - Full repository name (owner/repo)
- `WEBHOOK_TIMESTAMP` - Event timestamp (ISO 8601)
- `WEBHOOK_SENDER` - User who triggered the event
- `WEBHOOK_ACTION` - Event action (opened, closed, labeled, etc.)
- `WEBHOOK_DELIVERY` - GitHub's id of the delivery (`X-GitHub-Delivery`), as its webhook page lists it

### What started a run
Every hook script sources `lib/run-record.sh` before it reads its payload. It leaves one line in `/src/logs.miadi.log` (label `hook.run`) and one, beginning with `▶`, in `/src/logs-webhook-output.log`. `started_by` is `github` (with the delivery's id), `server`, `hook`, `test` (with the test's file) or `hand`. A test and a hand also carry the agent session. A new hook script sources it too: `node --test tests/hook-run-record.test.mjs` says which one does not.

```bash
grep '"label":"hook.run"' /src/logs.miadi.log | grep -v '"started_by":"github"' | tail    # what ran without a delivery
grep -E '"label":"webhook\.(refused|signed)"' /src/logs.miadi.log | tail                    # who called, and which secret signed
```

### Label-Related Variables
Set when label events occur:
- `WEBHOOK_LABEL_NAME` - Name of the label (for label and issues.labeled events)
- `WEBHOOK_LABEL_DESCRIPTION` - Label description
- `WEBHOOK_LABEL_COLOR` - Label color (hex)
- `WEBHOOK_LABEL_PREVIOUS_NAME` - Previous name if label was renamed

### Reaction Variables
Set for `reaction` (lib/github-reactions-store.ts runs it for each reaction it had not seen):
- `WEBHOOK_ISSUE_NUMBER`, `WEBHOOK_COMMENT_ID` (empty on the issue body)
- `WEBHOOK_REACTION_CONTENT` (`+1 -1 laugh hooray confused heart rocket eyes`), `WEBHOOK_REACTION_EMOJI`
- `WEBHOOK_REACTION_USER`, `WEBHOOK_REACTION_SUBJECT` (`issue` or `comment`), `WEBHOOK_REACTION_ID`, `WEBHOOK_REACTION_URL`

Read what is stored with `scripts/miadi-react` (`scan`, `show`, `events`, `watch`, `poll`). Agents learn it from the skill jgwill/miadi-orchestration-kit → skills/miadi-react (jgwill/miadi-orchestration-kit#57), which also holds the open choices for delegating a reaction to a tmux lane.

### GIT_USER
Specifies the user account for git operations (clone, pull, push, etc.).

**Default**: `jgi`
**Location**: `.env` file
**Usage**: Set `GIT_USER=<username>` to run git commands as a specific user.

### System Requirements

**Sudoers Configuration**: The webhook server user (e.g., `mia`) must have sudo permissions to run git commands as `GIT_USER` without password prompts.

Add to `/etc/sudoers.d/webhook-git`:
\`\`\`
mia ALL=(jgi) NOPASSWD: /usr/bin/git, /usr/bin/gh, /bin/mkdir
\`\`\`

## 🌊 Event Flow

\`\`\`
GitHub → /api/workflow/webhook → ETL Transform → Redis Storage → Hook Execution
\`\`\`

### Issue Event Processing with Narrative Intelligence

When issue or comment events mention an STC bot, the webhook flow can invoke `stcgoal`, `stcissue`, `stcmastery`, or `stckin` through `lib/stc-bot-detector.ts`, then delegate into the shared `.github-hooks/stc` handler.

When an issue event occurs, the `issues` hook orchestrates three-perspective narrative analysis:

\`\`\`
GitHub issue event
    ↓
issues hook triggered
    ├→ Extract issue metadata
    ├→ Log to structured log
    ├→ [Async] Invoke narrative_processor.sh (three-perspective analysis)
    └→ [Async] Invoke milestone_issue_handler (if issue has milestone)
        ├→ Clone/update repository
        ├→ Configure git safe.directory
        └→ Invoke orchestrator for milestone context generation
            └→ Launch Claude Code for comprehensive analysis
\`\`\`

**Three Perspectives:**
- 🔧 **Engineer Perspective (Mia)**: Technical classification, priority assessment
- 🟣 **Ceremony Perspective (Ava8)**: Relational implications, community impact
- 🌸 **Story Engine Perspective (Miette)**: Narrative function, story beats

**STC Bot Family:**
- `@stcgoal` — desired outcomes and directional intent
- `@stcissue` — current reality and tensions needing care
- `@stcmastery` — learning and competency progression
- `@stckin` — kinship, lineage, and relational boundaries

Story beats are created in Redis and traced in Langfuse for agent coordination.

## 🛠️ Testing Hooks

\`\`\`bash
# Test hook with sample payload
cat sample-payload.json | WEBHOOK_EVENT_TYPE=push ./.github-hooks/push

# Test all hooks for an event type
./scripts/test-hooks.sh push sample-push.json
\`\`\`
