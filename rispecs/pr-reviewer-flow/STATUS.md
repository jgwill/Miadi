# PR Reviewer Flow + Mobile Payload Consumer — Status

## Quick Status Overview

| Component | Status | Location |
|-----------|--------|----------|
| Type Definitions | ✅ Implemented | `types/pr-review.ts` |
| Session Manager (lib) | ✅ Implemented | `lib/pr-review-session.ts` |
| Mobile API (4 routes) | ✅ Implemented | `app/api/pr/[owner]/[repo]/[number]/` |
| **Mobile Payload Consumer** | ✅ **NEW** | `lib/mobile-payload-consumer.ts` |
| **Mobile Payload API** | ✅ **NEW** | `app/api/mobile-payload/route.ts` |
| Bot Orchestrator | 📋 Specified | `rispecs/pr-reviewer-flow/04-bot-reviewer-orchestrator.spec.md` |
| Terminal Agent Runtime | ✅ Realized (webhook hook) | `.github-hooks/handlers/pr_claude_dispatch.sh` (spec: `05-terminal-agent-runtime.spec.md`) |
| Apple Watch Shortcut | 📋 Specified | `rispecs/pr-reviewer-flow/03-mobile-interaction-api.spec.md` |
| Master Specification | 📄 Complete | `rispecs/pr-reviewer-flow/00-pr-reviewer-flow-master.spec.md` |

## Mobile Payload Consumer (Ref: #180)

Consumes `.pde/**/*.stc.jsonl` → transforms into mobile-ready action cards + decisions.

**API**:
- `GET /api/mobile-payload` → JSON payload
- `GET /api/mobile-payload?format=markdown` → scannable mobile markdown
- `GET /api/mobile-payload?format=actions` → action cards only
- `GET /api/mobile-payload?pde_id=74e1fcbe` → specific PDE directory
- `POST /api/mobile-payload` → ingest raw JSONL body

## What Works Today

1. **Session lifecycle**: PR review sessions are automatically created in Redis when `pull_request` webhooks arrive (opened, reopened, synchronize).

   The **Terminal Agent Runtime** (spec 05) now has a concrete realization at the
   webhook-hook layer: `.github-hooks/pull_request` → `handlers/pr_claude_dispatch.sh`
   ensures a single constant-named tmux session (`miadi-pr-reviewer`) running a
   Claude Code dispatcher, injecting a self-contained JSON brief (keyed by the same
   `prId` = `owner:repo:number`) that references this flow's session model, event
   vocabulary, and mobile-review API. Test: `bash .github-hooks/tests/test_pr_claude_dispatch.sh`.

2. **Bot assignment**: When a reviewer is requested on a PR, the webhook handler records the bot in the session's `active_bots` list and emits a `BOT_REVIEW_REQUESTED` event.

3. **@Mention detection**: Comments on PRs with `@username` patterns are detected and `BOT_MENTION` events are emitted.

4. **Mobile API**: Four HTTP endpoints are ready for Apple Watch / iOS Shortcuts consumption:
   - Get next file to review
   - Post dictated feedback
   - Mark file as done
   - Complete review cycle

5. **Event bus**: All PR review events are pushed to a Redis list (`pr:review:events`) for downstream consumers.

## What Needs Implementation Next

1. **Terminal Agent Runtime** — The agent that clones the PR, generates file summaries, and populates the work queue. Without this, the work queue starts empty. Work items must be seeded manually or by the agent.

2. **Bot Orchestrator** — The service that listens for `BOT_REVIEW_REQUESTED` and `BOT_MENTION` events and dispatches bot agent analysis tasks.

3. **Apple Watch Shortcut** — The actual iOS Shortcut that calls the Mobile API endpoints in a loop.

4. **Review Synthesis** — The agent logic that aggregates all feedback and bot observations into a final GitHub review submission.

## Testing the Flow Manually

\`\`\`bash
# 1. Simulate creating a session
curl -X POST http://localhost:3335/api/pr/myorg/myrepo/42/feedback \
  -H "Content-Type: application/json" \
  -d '{"item_id":"test-1","reviewer":"me","feedback":"Looks good","mode":"append"}'

# 2. Check next item (will be empty without agent populating queue)
curl "http://localhost:3335/api/pr/myorg/myrepo/42/next-item?reviewer=me"

# 3. Complete a cycle
curl -X POST http://localhost:3335/api/pr/myorg/myrepo/42/cycle-complete \
  -H "Content-Type: application/json" \
  -d '{"reviewer":"me","mode":"draft_review"}'
\`\`\`

## Architecture Notes

- All PR review operations are non-blocking additions to the existing webhook handler
- Session data has a 30-day TTL in Redis
- Events are traced via the existing `lib/tracer.ts` system
- The system degrades gracefully: if Redis is unavailable, the main webhook processing continues
