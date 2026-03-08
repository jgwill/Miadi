# PR Reviewer Flow - Type Definitions

**Document ID**: pr-reviewer-flow-types-v1.0  
**Component**: Data Model  
**Status**: Implemented

---

## 🎯 Desired Outcome Definition

Complete TypeScript type definitions for the PR review flow system, covering sessions, work items, feedback, events, and API request/response shapes.

---

## Core Types

### Session Types

```typescript
interface PRReviewSession {
  session_id: string;          // Unique session identifier
  owner: string;               // GitHub repo owner
  repo: string;                // GitHub repo name
  number: number;              // PR number
  created_at: string;          // ISO timestamp
  updated_at: string;          // ISO timestamp
  status: 'active' | 'completed' | 'closed';
  active_bots: string[];       // Bot GitHub logins assigned as reviewers
  human_reviewers: string[];   // Human reviewer IDs
}
```

### Work Item Types

```typescript
interface PRReviewWorkItem {
  item_id: string;             // UUID for this work item
  file: string;                // File path (e.g., "src/foo.js")
  summary: string;             // AI-generated summary of changes
  prompt: string;              // Review question for the reviewer
  status: 'pending' | 'in_progress' | 'done';
  span_id?: string;            // Trace span ID for observability
  created_at: string;          // ISO timestamp
}
```

### Feedback Types

```typescript
interface PRReviewFeedback {
  id: string;                  // Feedback entry ID
  reviewer: string;            // Reviewer user ID
  text: string;                // Feedback text (often dictated)
  timestamp: number;           // Unix timestamp
}
```

### Bot Task Types

```typescript
interface PRBotTask {
  id: string;                  // Task ID
  source: 'mention' | 'system';
  comment_id?: number;         // GitHub comment ID that triggered task
  comment_body?: string;       // Comment text
  file?: string;               // Referenced file path
  position?: number;           // Line position in diff
  timestamp: number;
}
```

### API Request/Response Types

```typescript
// GET /next-item response
interface NextItemResponse {
  item_id: string;
  file: string;
  summary: string;
  prompt: string;
  span_id?: string;
}

// POST /feedback request
interface FeedbackRequest {
  item_id: string;
  reviewer: string;
  feedback: string;
  mode: 'append' | 'replace';
}

// POST /item-complete request
interface ItemCompleteRequest {
  item_id: string;
  reviewer: string;
}

// POST /cycle-complete request
interface CycleCompleteRequest {
  reviewer: string;
  mode: 'draft_review' | 'final_review';
}
```

### Internal Event Types

```typescript
type PRReviewEventType =
  | 'PR_SESSION_START'
  | 'PR_SESSION_UPDATE'
  | 'BOT_REVIEW_REQUESTED'
  | 'BOT_MENTION'
  | 'HUMAN_FEEDBACK_ADDED'
  | 'REVIEW_CYCLE_COMPLETE'
  | 'MENTION_EVENT';

interface PRReviewEvent {
  type: PRReviewEventType;
  pr_id: string;               // "{owner}:{repo}:{number}"
  owner?: string;
  repo?: string;
  number?: number;
  bot_user?: string;
  requested_by?: string;
  comment_id?: number;
  body?: string;
  file?: string;
  position?: number;
  reviewer?: string;
  feedback_id?: string;
  mode?: 'draft_review' | 'final_review';
  timestamp: string;
}
```

---

## Relationship Encoding Types

```typescript
// Cross-agent relational context (planned)
interface RelationalFeedback {
  producer_type: 'human' | 'bot';
  producer_id: string;            // GitHub login or internal ID
  related_to: string[];           // IDs of other feedback items, spans, comments
  universe?: 'ENGINEER' | 'CEREMONY' | 'STORY_ENGINE';  // Three-universe perspective
}
```

---

## Implementation Reference

All types are defined in `types/pr-review.ts` and imported by:
- `lib/pr-review-session.ts` (session manager)
- `app/api/pr/[owner]/[repo]/[number]/*/route.ts` (API routes)

---

## Quality Criteria

- ✅ All Redis-stored types have JSON-serializable fields (no Date objects, use ISO strings)
- ✅ API types match what Apple Watch / iOS Shortcuts can consume (flat JSON, short strings)
- ✅ Event types are exhaustive — every state transition has a corresponding event
- ✅ Relationship encoding supports cross-agent context queries

## Success Validation

> "Given these types, could I implement the session manager and API routes from scratch?"

**YES** if: All Redis key schemas, API shapes, and event types are unambiguous and consistent.

---

**Framework**: RISE v1.0
**Status**: Implemented
