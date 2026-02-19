# PR Reviewer Flow - Mobile Interaction API

**Document ID**: pr-reviewer-flow-mobile-api-v1.0  
**Component**: Mobile API Gateway  
**Status**: API Implemented / Shortcut Planned

---

## 🎯 Desired Outcome Definition

HTTP endpoints that Apple Watch and iOS Shortcuts can call to step through a PR review: get the next file, dictate feedback, mark items complete, and finish a review cycle. The mobile device never talks to Redis directly—it only calls HTTP.

---

## API Endpoints

### GET `/api/pr/{owner}/{repo}/{number}/next-item`

**Query Parameters:**
- `reviewer` (required) — User ID of the reviewer

**Response (200):**
```json
{
  "item_id": "uuid",
  "file": "src/foo.js",
  "summary": "Refactored error handling to use try/catch blocks",
  "prompt": "What do you think about this refactor?",
  "span_id": "trace-span-id"
}
```

**Response (200, no items):**
```json
{
  "message": "No pending items",
  "done": true
}
```

---

### POST `/api/pr/{owner}/{repo}/{number}/feedback`

**Request Body:**
```json
{
  "item_id": "uuid",
  "reviewer": "human-id",
  "feedback": "dictated text from Apple Watch",
  "mode": "append"
}
```

**Response (200):**
```json
{
  "message": "Feedback recorded",
  "feedback_id": "fb-...",
  "file": "src/foo.js"
}
```

---

### POST `/api/pr/{owner}/{repo}/{number}/item-complete`

**Request Body:**
```json
{
  "item_id": "uuid",
  "reviewer": "human-id"
}
```

**Response (200):**
```json
{
  "message": "Item marked as complete",
  "item_id": "uuid"
}
```

---

### POST `/api/pr/{owner}/{repo}/{number}/cycle-complete`

**Request Body:**
```json
{
  "reviewer": "human-id",
  "mode": "draft_review"
}
```

**Response (200):**
```json
{
  "message": "Review cycle marked as draft_review",
  "reviewer": "human-id",
  "mode": "draft_review"
}
```

---

## Apple Watch / iOS Shortcut Flow (Planned)

### Shortcut Logic Sketch

```
1. Ask: "Which PR?" → {owner}/{repo}/{number}

2. Loop:
   a. GET /next-item?reviewer={me}
   b. If done=true → break loop
   c. Speak: "File: {file}. {summary}. {prompt}"
   d. Dictate Text → captured feedback
   e. POST /feedback { item_id, reviewer, feedback, mode: "append" }
   f. Ask: "More feedback for this file?" → if yes, repeat d-e
   g. POST /item-complete { item_id, reviewer }

3. Ask: "Mark review as complete?"
   → if yes: POST /cycle-complete { reviewer, mode: "draft_review" }
   → if no: end shortcut (session stays active)
```

### Watch Considerations

- Summaries should be ≤ 280 characters for comfortable listening
- Prompts should be yes/no or short-answer oriented
- Feedback can be multi-sentence dictation
- Network calls should timeout gracefully (30s)

---

## Validation

The API routes are implemented at:
- `app/api/pr/[owner]/[repo]/[number]/next-item/route.ts`
- `app/api/pr/[owner]/[repo]/[number]/feedback/route.ts`
- `app/api/pr/[owner]/[repo]/[number]/item-complete/route.ts`
- `app/api/pr/[owner]/[repo]/[number]/cycle-complete/route.ts`

---

**Framework**: RISE v1.0  
**Status**: API Implemented / Shortcut Planned  
**Priority**: HIGH
