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

### Label-Related Variables
Set when label events occur:
- `WEBHOOK_LABEL_NAME` - Name of the label (for label and issues.labeled events)
- `WEBHOOK_LABEL_DESCRIPTION` - Label description
- `WEBHOOK_LABEL_COLOR` - Label color (hex)
- `WEBHOOK_LABEL_PREVIOUS_NAME` - Previous name if label was renamed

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

When an issue event occurs, the `issues` hook orchestrates three-universe narrative analysis:

\`\`\`
GitHub issue event
    ↓
issues hook triggered
    ├→ Extract issue metadata
    ├→ Log to structured log
    ├→ [Async] Invoke narrative_processor.sh (three-universe analysis)
    └→ [Async] Invoke milestone_issue_handler (if issue has milestone)
        ├→ Clone/update repository
        ├→ Configure git safe.directory
        └→ Invoke orchestrator for milestone context generation
            └→ Launch Claude Code for comprehensive analysis
\`\`\`

**Three-Universe Perspectives:**
- 🔧 **Engineer World (Mia)**: Technical classification, priority assessment
- 🟣 **Ceremony World (Ava8)**: Relational implications, community impact
- 🌸 **Story Engine World (Miette)**: Narrative function, story beats

**STC Bot Family:**
- `@stcgoal` — desired outcomes and directional intent
- `@stcissue` — current reality and tensions needing care
- `@stcmastery` — learning and competency progression
- `@stckin` — kinship, lineage, and relational boundaries

Story beats are created in Redis and traced in Langfuse for agent coordination.

### Pull Request Auto-Review Loop (constant tmux Claude session)

When a `pull_request` event fires with an actionable action
(`opened`, `reopened`, `synchronize`, `ready_for_review`), the `pull_request`
hook delegates to `handlers/pr_claude_dispatch.sh`, which closes the loop
through a **single, constant-named multiplexer session**:

\`\`\`
GitHub pull_request event
    ↓
pull_request hook triggered
    ├→ Extract PR metadata + log
    └→ [Async] handlers/pr_claude_dispatch.sh
        ├→ Compose a self-contained JSON brief (role + guardrails + decision
        │  contract + PR data) → spooled under ~/.miadi/pr-reviewer/briefs/
        ├→ tmux has-session -t miadi-pr-reviewer ?
        │     ├─ exists   → REUSE: send-keys the dispatch into the live session
        │     └─ missing  → CREATE: new-session -d starting a Claude Code session
        └→ Claude reads the brief and runs the contract:
           review → decide → implement/hotfix → make acceptable → merge when green
\`\`\`

The session name is always the same (`miadi-pr-reviewer`), so it is created
once and reused for every subsequent PR — never duplicated. Each dispatch is a
self-contained brief, so ordering and session age never corrupt state.

**Configuration (all optional, production-sane defaults):**

| Env var | Default | Purpose |
|---------|---------|---------|
| `MIADI_PR_TMUX_SESSION` | `miadi-pr-reviewer` | Constant multiplexer session name |
| `MIADI_PR_CLAUDE_FLAGS` | `--dangerously-skip-permissions` | Flags for the autonomous Claude session |
| `MIADI_PR_WORKDIR` | `/workspace/repos/<owner>/<name>` → repo root | Session working directory |
| `MIADI_PR_BRIEF_DIR` | `~/.miadi/pr-reviewer/briefs` | Where JSON briefs are spooled |
| `MIADI_PR_ACTIONS` | `opened reopened synchronize ready_for_review` | Actions that trigger a dispatch |
| `MIADI_PR_DEDUP_WINDOW` | `10` | Redelivery dedup window (seconds) |

Attach to watch the dispatcher work: `tmux attach -t miadi-pr-reviewer`.

Test: `bash .github-hooks/tests/test_pr_claude_dispatch.sh`

## 🛠️ Testing Hooks

\`\`\`bash
# Test hook with sample payload
cat sample-payload.json | WEBHOOK_EVENT_TYPE=push ./.github-hooks/push

# Test all hooks for an event type
./scripts/test-hooks.sh push sample-push.json
\`\`\`
