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

### MMOT Connection (Managerial Moment of Truth)

The watch review flow embodies the **Managerial Moment of Truth** (MMOT) technique: each file prompt is a structured moment where the reviewer must make a clear judgment call—not in abstract, but grounded in specific code changes. The flow creates a rhythm of:
1. **Observation** — the summary presents what changed
2. **Assessment** — the prompt invites a focused judgment
3. **Decision** — the reviewer speaks feedback or moves on
4. **Record** — the decision is captured and linked to context

This mirrors MMOT's discipline of turning everyday management moments into conscious, recorded decisions rather than letting them pass unexamined.

---

## Quick Reference: Copy-Paste Snippets

### Environment Setup

```bash
# Set your base URL and reviewer ID
export PR_API="https://your-host.com/api/pr"
export OWNER="myorg"
export REPO="myrepo"
export PR_NUMBER="42"
export REVIEWER="jgwill"
```

### curl Examples

```bash
# 1. Get next file to review
curl "${PR_API}/${OWNER}/${REPO}/${PR_NUMBER}/next-item?reviewer=${REVIEWER}"

# 2. Post dictated feedback
curl -X POST "${PR_API}/${OWNER}/${REPO}/${PR_NUMBER}/feedback" \
  -H "Content-Type: application/json" \
  -d "{
    \"item_id\": \"ITEM_ID_FROM_STEP_1\",
    \"reviewer\": \"${REVIEWER}\",
    \"feedback\": \"Looks good, but consider adding error handling here.\",
    \"mode\": \"append\"
  }"

# 3. Mark file as reviewed
curl -X POST "${PR_API}/${OWNER}/${REPO}/${PR_NUMBER}/item-complete" \
  -H "Content-Type: application/json" \
  -d "{
    \"item_id\": \"ITEM_ID_FROM_STEP_1\",
    \"reviewer\": \"${REVIEWER}\"
  }"

# 4. Complete the review cycle
curl -X POST "${PR_API}/${OWNER}/${REPO}/${PR_NUMBER}/cycle-complete" \
  -H "Content-Type: application/json" \
  -d "{
    \"reviewer\": \"${REVIEWER}\",
    \"mode\": \"draft_review\"
  }"
```

### Python Examples

```python
import requests

BASE_URL = "https://your-host.com/api/pr"
OWNER = "myorg"
REPO = "myrepo"
PR_NUMBER = 42
REVIEWER = "jgwill"

def pr_url(path=""):
    return f"{BASE_URL}/{OWNER}/{REPO}/{PR_NUMBER}{path}"

# 1. Get next file to review
resp = requests.get(pr_url("/next-item"), params={"reviewer": REVIEWER})
item = resp.json()
print(f"File: {item.get('file')} — {item.get('summary')}")

# 2. Post feedback
if not item.get("done"):
    requests.post(pr_url("/feedback"), json={
        "item_id": item["item_id"],
        "reviewer": REVIEWER,
        "feedback": "LGTM — clean refactor.",
        "mode": "append",
    })

# 3. Mark file complete
    requests.post(pr_url("/item-complete"), json={
        "item_id": item["item_id"],
        "reviewer": REVIEWER,
    })

# 4. Complete review cycle
requests.post(pr_url("/cycle-complete"), json={
    "reviewer": REVIEWER,
    "mode": "draft_review",
})
```

### Full Review Loop (Python)

```python
import requests

def review_pr(base_url, owner, repo, pr_number, reviewer):
    """Walk through all files in a PR review session."""
    def url(path=""):
        return f"{base_url}/{owner}/{repo}/{pr_number}{path}"

    while True:
        resp = requests.get(url("/next-item"), params={"reviewer": reviewer})
        item = resp.json()

        if item.get("done"):
            print("All files reviewed!")
            break

        print(f"\n📄 {item['file']}")
        print(f"   {item['summary']}")
        print(f"   ❓ {item['prompt']}")

        feedback = input("Your feedback (or Enter to skip): ").strip()
        if feedback:
            requests.post(url("/feedback"), json={
                "item_id": item["item_id"],
                "reviewer": reviewer,
                "feedback": feedback,
                "mode": "append",
            })

        requests.post(url("/item-complete"), json={
            "item_id": item["item_id"],
            "reviewer": reviewer,
        })

    mode = input("Mark as draft_review or final_review? ").strip() or "draft_review"
    requests.post(url("/cycle-complete"), json={
        "reviewer": reviewer,
        "mode": mode,
    })
    print(f"✅ Review cycle complete ({mode})")

# Usage:
# review_pr("https://host/api/pr", "myorg", "myrepo", 42, "jgwill")
```

---

## Validation

The API routes are implemented at:
- `app/api/pr/[owner]/[repo]/[number]/next-item/route.ts`
- `app/api/pr/[owner]/[repo]/[number]/feedback/route.ts`
- `app/api/pr/[owner]/[repo]/[number]/item-complete/route.ts`
- `app/api/pr/[owner]/[repo]/[number]/cycle-complete/route.ts`

---

## Quality Criteria

### ✅ Creative Focus
- Each file prompt embodies a **Managerial Moment of Truth** — a conscious judgment, not a checkbox
- Dictated feedback preserves the reviewer's natural voice and embodied insight from walking

### ✅ Structural Dynamics
- Work queue creates natural tension: pending items resolve toward completion
- Feedback loop advances: observe → assess → decide → record
- Cycle complete provides ceremonial closure

### ✅ Advancing Patterns
- Each `POST /item-complete` advances the queue irreversibly
- Feedback accumulates (append mode) — building context, not replacing it
- Cycle complete triggers downstream synthesis (no oscillation back to review)

## Anti-Patterns to Avoid

- ❌ **Long Summaries**: Summaries over 280 chars will be cut off or painful on watch speakers
- ❌ **Open-Ended Prompts**: Watch prompts should invite focused judgment, not essays
- ❌ **Silent Failures**: Always return meaningful JSON even on error (never empty body)
- ❌ **Network Fragility**: iOS Shortcuts need 30s timeout tolerance, retry-friendly endpoints

## Success Validation

> "Given this spec, could I build an Apple Watch Shortcut that walks through a PR review?"

**YES** if:
- GET /next-item returns items sequentially until `done: true`
- POST /feedback captures dictated text reliably
- POST /item-complete advances the queue
- POST /cycle-complete signals review termination
- All responses are flat JSON consumable by iOS Shortcuts

---

**Framework**: RISE v1.0
**Status**: API Implemented / Shortcut Planned
**Priority**: HIGH
