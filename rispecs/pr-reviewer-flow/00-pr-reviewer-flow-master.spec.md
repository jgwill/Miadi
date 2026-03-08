# PR Reviewer Flow - Master Specification

**Document ID**: pr-reviewer-flow-master-spec-v1.0  
**Component**: System Overview  
**Status**: Partially Implemented

---

## 🎯 Desired Outcome Definition

A mobile-first PR review system that lets reviewers consume AI-generated file summaries and dictate feedback via Apple Watch / iOS Shortcuts, while server-side bot agents provide automated analysis. The system maintains a persistent, PR-scoped review session in Redis and integrates with GitHub's native PR workflow through webhooks and API calls.

---

## System Architecture

```
┌───────────────────────────────────────────────────────────────────────┐
│                      PR REVIEWER FLOW                                 │
│                                                                       │
│  ┌─────────────┐     ┌──────────────────┐     ┌───────────────────┐  │
│  │  GitHub      │────▶│  Webhook Service │────▶│  PR Session Mgr   │  │
│  │  Webhooks    │     │  (ETL + Route)   │     │  (Redis State)    │  │
│  └─────────────┘     └──────────────────┘     └───────┬───────────┘  │
│                                                       │               │
│  ┌─────────────┐     ┌──────────────────┐     ┌───────▼───────────┐  │
│  │  Apple Watch │────▶│  Mobile API      │────▶│  Work Queue       │  │
│  │  / iOS       │◀────│  Gateway         │◀────│  (Redis Lists)    │  │
│  └─────────────┘     └──────────────────┘     └───────┬───────────┘  │
│                                                       │               │
│  ┌─────────────┐     ┌──────────────────┐     ┌───────▼───────────┐  │
│  │  GitHub iOS  │────▶│  Bot Orchestrator│────▶│  Terminal Agent   │  │
│  │  App         │     │  (@mention)      │     │  Runtime (MCP)    │  │
│  └─────────────┘     └──────────────────┘     └───────────────────┘  │
└───────────────────────────────────────────────────────────────────────┘
```

---

## Core Components

### 1. Webhook Ingestion Service (✅ Implemented)
**Purpose**: Receive GitHub webhooks and create/update PR review sessions

- Handles `pull_request` events (opened, reopened, synchronize)
- Detects `review_requested` events for bot assignment
- Parses `@mentions` in PR comments to trigger bot tasks
- Integrated into existing `/api/workflow/webhook` route

**See**: `02-webhook-integration.spec.md`

### 2. PR Session Manager (✅ Implemented)
**Purpose**: Lifecycle management for PR review sessions in Redis

- Create/retrieve sessions keyed by `pr:{owner}:{repo}:{number}:session`
- Manage work queue of per-file review items
- Track human feedback and bot tasks
- Emit internal events to Redis event queue

**See**: `lib/pr-review-session.ts`

### 3. Mobile Interaction API (✅ Implemented)
**Purpose**: HTTP endpoints consumed by Apple Watch / iOS Shortcuts

- `GET /api/pr/{owner}/{repo}/{number}/next-item` — get next file to review
- `POST /api/pr/{owner}/{repo}/{number}/feedback` — record dictated feedback
- `POST /api/pr/{owner}/{repo}/{number}/item-complete` — mark file as done
- `POST /api/pr/{owner}/{repo}/{number}/cycle-complete` — finish review cycle

**See**: `03-mobile-interaction-api.spec.md`

### 4. Bot Reviewer Orchestrator (📋 Planned)
**Purpose**: Coordinate bot agents assigned as PR reviewers

- Receive `BOT_REVIEW_REQUESTED` and `BOT_MENTION` events
- Dispatch analysis tasks to terminal agent runtimes
- Merge bot outputs into GitHub comments
- Enable cross-agent relational context

**See**: `04-bot-reviewer-orchestrator.spec.md`

### 5. Terminal Agent Runtime (📋 Planned)
**Purpose**: Server-side agent with MCP tools for PR analysis

- Clone repo, list changed files, compute diffs
- Generate per-file summaries and review prompts
- Populate Redis work queue for mobile reviewers
- Synthesize feedback into final GitHub review

**See**: `05-terminal-agent-runtime.spec.md`

---

## Data Model

### PRReviewSession
```typescript
interface PRReviewSession {
  session_id: string;
  owner: string;
  repo: string;
  number: number;
  created_at: string;
  updated_at: string;
  status: 'active' | 'completed' | 'closed';
  active_bots: string[];
  human_reviewers: string[];
}
```

### PRReviewWorkItem
```typescript
interface PRReviewWorkItem {
  item_id: string;
  file: string;
  summary: string;
  prompt: string;
  status: 'pending' | 'in_progress' | 'done';
  span_id?: string;
  created_at: string;
}
```

**See**: `01-types.spec.md` for complete type definitions

---

## Redis Key Schema

```text
# Session mapping
pr:{owner}:{repo}:{number}:session → PRReviewSession JSON

# Work queue (ordered list of item IDs)
pr:{owner}:{repo}:{number}:workqueue → list of item_id strings

# Individual work items
pr:{owner}:{repo}:{number}:workitem:{item_id} → PRReviewWorkItem JSON

# Current item per reviewer
pr:{owner}:{repo}:{number}:reviewer:{user_id}:current_item → item_id

# Human feedback per file
pr:{owner}:{repo}:{number}:file:{path}:human_feedback → list of feedback JSON

# Internal event queue
pr:review:events → list of PRReviewEvent JSON
```

---

## Event Flow

### PR Opened → Session Created
1. GitHub sends `pull_request` webhook (action: opened)
2. Webhook route creates session via `getOrCreateSession()`
3. `PR_SESSION_START` event emitted to Redis
4. Terminal agent (planned) picks up event and populates work queue

### Bot Assigned → Agent Activated
1. GitHub sends `pull_request` webhook (action: review_requested)
2. Webhook route calls `addBotReviewer()`
3. `BOT_REVIEW_REQUESTED` event emitted
4. Bot orchestrator (planned) starts agent session

### Mobile Review Loop
1. Reviewer calls `GET /next-item` to get pending file
2. Reviewer dictates feedback → `POST /feedback`
3. Reviewer moves on → `POST /item-complete`
4. Repeat until no items remain
5. Reviewer finishes → `POST /cycle-complete`

### @Mention → Bot Response
1. User mentions bot in GitHub comment (native iOS app)
2. Webhook captures `issue_comment` event
3. `BOT_MENTION` event emitted with comment context
4. Bot agent (planned) generates and posts response

---

## Three-Universe Framing

The PR reviewer flow is interpreted through each narrative universe:

| Universe | Archetype | Perspective on Review |
|----------|-----------|----------------------|
| **Engineer's World** (Cyan) | The Builder | Structured diff analysis, work queue mechanics, API contracts |
| **Ceremony World** (Purple) | The Keeper | Review as a fire-circle gathering — each voice accountable, relational not siloed |
| **Story Engine World** (Pink) | The Weaver | PR as a scene transition — the review is a narrative beat, feedback weaves a shared story |

This framing is reflected in the interactive documentation at `/docs/kids/pr-review-walk` and should inform bot persona design (see `04-bot-reviewer-orchestrator.spec.md`).

---

## Cloud Integration (Validated)

The system's cloud capabilities have been validated via the PDE cloud-local bridge session (`claude/test-cloud-submodules-YQfQS`). The PR reviewer flow can leverage:

| Capability | Status | Relevance |
|------------|--------|-----------|
| MCP Protocol (60+ tools) | ✅ Verified | Bot orchestrator can invoke MCP tools for analysis |
| Memory System (Redis) | ✅ Verified <100ms | Session state, work queue, event bus |
| Multi-Agent Coordination | ✅ Verified | Bot reviewers as constellation agents (Mia/Miette/ResoNova/Seraphine) |
| Cross-Platform PDE Bridge | ✅ Verified | Cloud agents can access PR review endpoints via tunnel |
| Spiral Memory | ✅ Verified | Review history can be stored as spiral context |
| coaia-narrative Submodule | ✅ Available | Entity/relationship tools for relational feedback encoding |

---

## Implementation Status

| Component | Status | Location |
|-----------|--------|----------|
| Types | ✅ Done | `types/pr-review.ts` |
| Session Manager | ✅ Done | `lib/pr-review-session.ts` |
| Mobile API | ✅ Done | `app/api/pr/[owner]/[repo]/[number]/` |
| Webhook Integration | ✅ Done | `app/api/workflow/webhook/route.ts` |
| Interactive Docs | ✅ Done | `app/docs/kids/pr-review-walk/page.tsx` |
| Bot Orchestrator | 📋 Spec | `rispecs/pr-reviewer-flow/04-*` |
| Terminal Agent | 📋 Spec | `rispecs/pr-reviewer-flow/05-*` |
| Apple Watch Shortcut | 📋 Spec | `rispecs/pr-reviewer-flow/03-*` |
| MCP Tool Bindings | 📋 Planned | Connect to coaia-narrative + Miadi MCP tools |

---

## Quality Criteria

### ✅ Creative Focus
- Reviewer walks and speaks — body integrated, not separated from cognition
- Each file is a moment of conscious judgment (MMOT), not a checkbox
- Feedback is relational: every voice sees what others said

### ✅ Structural Dynamics
- Work queue creates natural tension: files pending → reviewed → synthesized
- Event bus resolves tension forward: PR_SESSION_START → HUMAN_FEEDBACK_ADDED → REVIEW_CYCLE_COMPLETE
- Cross-agent context prevents oscillating (duplicate) perspectives

### ✅ Advancing Patterns
- Each feedback entry builds toward synthesis — no circular loops
- Bot observations complement human feedback, not replicate it
- Review cycle has clear terminal state (draft_review / final_review)

### ✅ Ceremonial Technology
- PR opening is a fire lit — the session is the gathering
- Bot assignment is an invitation to the circle
- Cycle complete is banking the fire — a ceremonial close

---

## Anti-Patterns to Avoid

- ❌ **Checklist Review**: Don't reduce review to mechanical file checking — each file is a moment of judgment
- ❌ **Echo Chamber Bots**: Bot observations must complement, not duplicate, human and peer feedback
- ❌ **Mobile Friction**: Watch flow must be ≤280 chars per summary, yes/no prompts, graceful timeouts
- ❌ **Event Flood**: Don't overwhelm the event bus — batch bot observations, rate-limit bot comments
- ❌ **Session Drift**: 30-day TTL prevents orphaned sessions, but agents should clean up proactively

---

## Success Validation

> "If I receive these specifications, would I create the same PR Reviewer Flow?"

**YES** if:
- PR webhooks create sessions automatically in Redis
- Work queue populates per-file items with summaries
- Mobile API returns next item, accepts feedback, completes items
- Bot assignment triggers agent analysis
- @mentions route to bot orchestrator with relational context
- Cycle complete synthesizes all feedback into GitHub review
- Three-universe framing visible in interactive documentation
- Cloud PDE agents can access endpoints via tunnel

---

**Framework**: RISE v1.0
**Status**: Partially Implemented
**Priority**: HIGH
