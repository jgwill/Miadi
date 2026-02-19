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

**Framework**: RISE v1.0  
**Status**: Implemented
