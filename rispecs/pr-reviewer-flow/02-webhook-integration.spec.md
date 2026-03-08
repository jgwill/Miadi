# PR Reviewer Flow - Webhook Integration

**Document ID**: pr-reviewer-flow-webhooks-v1.0  
**Component**: Event Ingestion  
**Status**: Implemented

---

## 🎯 Desired Outcome Definition

Extend the existing GitHub webhook handler to detect PR review lifecycle events, automatically create review sessions, assign bot reviewers, and route @mentions to the bot orchestrator—all without changing the existing webhook infrastructure.

---

## Supported GitHub Events

### `pull_request` — PR lifecycle

| Action | Behavior |
|--------|----------|
| `opened` | Create new PR review session in Redis |
| `reopened` | Ensure session exists (reactivate if needed) |
| `synchronize` | Ensure session exists (new commits pushed) |
| `review_requested` | Add bot reviewer if `requested_reviewer` is a configured bot |
| `closed` | (Planned) Mark session as closed |

### `issue_comment` / `pull_request_review_comment` — Mentions

When a comment on a PR contains `@BotName`:
1. Parse all `@mentions` from comment body
2. Emit `BOT_MENTION` event for each mentioned user
3. Include comment ID, body, and file context (if available)

---

## Bot Registration

### Existing STC Bots

The platform already has STC bots with mention-handling infrastructure in `lib/stc-bot-detector.ts`:

| Bot | Focus | Handler | PR Review Role |
|-----|-------|---------|----------------|
| `stcgoal` | Goal tracking | `.github-hooks/stcgoal.sh` | Reviews alignment with project goals |
| `stcissue` | Issue lifecycle | `.github-hooks/stcissue.sh` | Reviews issue references and resolution |
| `stcmastery` | Mastery patterns | `.github-hooks/stcmastery.sh` | Reviews code quality and learning patterns |
| `tushellframe` | CLI framework | *(handler TBD)* | Reviews CLI-related changes |

### How STC Bots Connect to PR Review

STC bots are already detected in PR contexts by `STCBotDetector.detectMentions()`:
- **PR body mentions**: Scans `pull_request.title` and `pull_request.body` for `@stcgoal` etc.
- **Reviewer assignment**: Checks `pull_request.requested_reviewers` for STC bot logins
- **Comment mentions**: Scans `comment.body` for `@stcgoal` etc.

When detected, the webhook handler executes the bot's `.github-hooks/` handler script. The PR review session integration **additionally** emits `BOT_REVIEW_REQUESTED` and `BOT_MENTION` events to the Redis event bus for the PR review orchestrator.

### Registering a New Bot

To add a new bot reviewer to the system:

1. **Add to STC detector** (for webhook-level detection):
   ```typescript
   // lib/stc-bot-detector.ts line 14
   private static readonly STC_BOTS = ['stcgoal', 'stcissue', 'stcmastery', 'your-new-bot'];
   ```

2. **Create a hook handler** (for automated responses):
   ```bash
   # .github-hooks/your-new-bot.sh
   #!/bin/bash
   # Receives webhook payload via environment variables
   echo "Bot triggered on ${WEBHOOK_EVENT_TYPE}"
   ```

3. **Register in bot registry** (for PR review orchestration):
   ```bash
   # Store in Redis
   curl -X POST https://your-host.com/api/memory/ \
     -H "Content-Type: application/json" \
     -d '{
       "key": "pr:bot:registry:your-new-bot",
       "value": {
         "login": "your-new-bot",
         "display_name": "Your New Bot",
         "persona": "security-focused",
         "capabilities": ["code-review", "security"]
       }
     }'
   ```

4. **Assign as PR reviewer** on GitHub to activate:
   - Via GitHub UI: Add bot user as reviewer
   - Via API: `POST /repos/{owner}/{repo}/pulls/{number}/requested_reviewers`

---

## Integration Point

All webhook processing is added to the existing route:
`app/api/workflow/webhook/route.ts`

The PR review logic executes **after** the standard ETL transformation and event queue push, and **before** the STC bot detection block.

### Session Creation Flow

```
GitHub pull_request webhook
  │
  ▼
Existing ETL + Redis storage
  │
  ▼
PR Review Session Integration  ← NEW
  │
  ├─ action ∈ {opened, reopened, synchronize}
  │    └─ getOrCreateSession(owner, repo, number)
  │
  ├─ action = review_requested
  │    ├─ getOrCreateSession(owner, repo, number)
  │    └─ addBotReviewer(owner, repo, number, botLogin, sender)
  │
  └─ issue_comment with @mentions and PR context
       └─ emitEvent(BOT_MENTION) for each @mention
```

### Error Handling

- Each PR review operation is wrapped in try/catch
- Failures are traced but do not block the main webhook response
- Existing webhook functionality is completely unaffected

---

## Redis Keys Written

| Key Pattern | When Written |
|-------------|-------------|
| `pr:{owner}:{repo}:{number}:session` | PR opened/reopened/synchronize |
| `pr:review:events` | Every PR review event |

---

## Quality Criteria

- ✅ PR review logic never blocks the main webhook response path
- ✅ Failures are traced but silently degraded (non-blocking try/catch)
- ✅ Session creation is idempotent (getOrCreate pattern)
- ✅ Bot detection integrates with existing STC bot infrastructure
- ✅ @mention parsing handles multiple mentions in one comment

## Anti-Patterns to Avoid

- ❌ **Webhook Blocking**: Never let PR review session errors block the main webhook handler
- ❌ **Duplicate Sessions**: Always use getOrCreate, not create-only
- ❌ **Unregistered Bots**: Only emit BOT_REVIEW_REQUESTED for bots in the configured registry

## Success Validation

> "Given this spec, could I wire PR review into the webhook handler without breaking existing functionality?"

**YES** if: All additions are additive, wrapped in try/catch, and the existing ETL + hook execution flow is untouched.

---

**Framework**: RISE v1.0
**Status**: Implemented
