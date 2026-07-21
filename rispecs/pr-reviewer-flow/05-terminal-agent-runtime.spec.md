# PR Reviewer Flow - Terminal Agent Runtime

**Document ID**: pr-reviewer-flow-terminal-agent-v1.0  
**Component**: Agent Runtime  
**Status**: Realized (webhook-hook layer) — see Realization below

---

## 🎯 Desired Outcome Definition

A server-side agent runtime that ingests PRs using MCP GitHub tools, generates per-file summaries and review prompts, populates the Redis work queue for mobile reviewers, and synthesizes collected feedback into a final GitHub review.

---

## Realization (webhook-hook layer)

The first concrete realization of this runtime lives at the GitHub webhook-hook
layer, not as a separate long-running server process:

- **Entry**: `.github-hooks/pull_request` fires on `opened / reopened / synchronize /
  ready_for_review` (the same actions that create the Redis `PRReviewSession`).
- **Dispatch**: `.github-hooks/handlers/pr_claude_dispatch.sh` ensures a single
  **constant-named tmux session** (`miadi-pr-reviewer`) running a Claude Code agent —
  reused if it exists, created if not — and injects a self-contained JSON brief.
- **Contract binding**: the brief is keyed by the same `prId` (`owner:repo:number`)
  as `lib/pr-review-session.ts`, and carries this flow's event vocabulary
  (`PR_SESSION_START` … `REVIEW_CYCLE_COMPLETE`) and the mobile-review API base
  (`/api/pr/{owner}/{repo}/{number}/…`) so the agent can consult human feedback and
  work items instead of duplicating the session.

The MCP-tool-based server design below remains the target for the richer ingestion /
synthesis passes; the hook realization completes the review-and-merge loop today.

---

## Agent Lifecycle

### 1. PR Ingestion Pass

Triggered by `PR_SESSION_START` event:

\`\`\`
PR_SESSION_START event
  │
  ▼
Clone / fetch PR branch (MCP GitHub tool)
  │
  ▼
List changed files + compute diffs
  │
  ▼
For each file:
  ├─ Generate summary (AI or heuristic)
  ├─ Generate review prompt / focus question
  ├─ Create tracing span
  └─ Write PRReviewWorkItem to Redis
  │
  ▼
Work queue populated → ready for mobile review
\`\`\`

### 2. Feedback Consumption

Agent continuously monitors for new feedback:
- Poll `HUMAN_FEEDBACK_ADDED` events from `pr:review:events`
- For each feedback entry:
  - Link to corresponding file span in tracing
  - Update internal context for synthesis pass

### 3. Synthesis Pass

Triggered by `REVIEW_CYCLE_COMPLETE` event:

\`\`\`
REVIEW_CYCLE_COMPLETE event
  │
  ▼
Gather all feedback:
  ├─ Human feedback (per file)
  ├─ Bot observations (per file)
  └─ Prior review history
  │
  ▼
Generate structured review:
  ├─ Summary of findings
  ├─ Risks and concerns
  ├─ Specific suggestions (file-level)
  └─ Approval / request-changes recommendation
  │
  ▼
Submit via GitHub API (or store as draft in Redis)
\`\`\`

---

## MCP Tools Required

| Tool | Purpose |
|------|---------|
| `github_clone_repo` | Clone or fetch the PR branch |
| `github_list_pr_files` | Get list of changed files |
| `github_get_pr_diff` | Retrieve unified diff |
| `github_post_review` | Submit final review |
| `github_post_comment` | Post individual comments |

---

## Summary Generation

For each changed file, the agent produces:

\`\`\`typescript
interface FileSummary {
  file_path: string;
  change_type: 'added' | 'modified' | 'deleted' | 'renamed';
  lines_added: number;
  lines_removed: number;
  summary: string;          // ≤280 chars for watch readability
  prompt: string;           // Focus question for reviewer
  concerns: string[];       // Auto-detected issues
  complexity: 'low' | 'medium' | 'high';
}
\`\`\`

Summary strategies:
- **Heuristic**: Based on diff stats, file type, and naming patterns
- **AI-powered**: Send diff to LLM for contextual summary (preferred)
- **Hybrid**: Heuristic for simple changes, AI for complex ones

---

## Work Queue Population

After ingestion, the agent writes one `PRReviewWorkItem` per changed file:

\`\`\`typescript
const item: PRReviewWorkItem = {
  item_id: crypto.randomUUID(),
  file: fileSummary.file_path,
  summary: fileSummary.summary,
  prompt: fileSummary.prompt,
  status: 'pending',
  span_id: traceSpanId,
  created_at: new Date().toISOString(),
};
\`\`\`

Items are ordered by:
1. Complexity (high → low)
2. File type priority (source > config > docs)
3. Lines changed (most → least)

---

## Review Synthesis Template

\`\`\`markdown
## PR Review Summary

**Files Reviewed**: {count}
**Human Feedback Items**: {count}
**Bot Observations**: {count}

### Key Findings
{aggregated concerns and suggestions}

### Per-File Notes
{for each file with feedback:}
- **{file}**: {synthesized feedback}

### Recommendation
{approve | request_changes | comment}

### Reviewer Notes
{raw human feedback preserved for reference}
\`\`\`

---

## Tracing Integration

One span per file in the PR:
- **Span attributes**: `pr_id`, `repo`, `file_path`, `revision`, `bot_name`
- **Events**:
  - `agent_observation` — summary, concerns, suggestions
  - `human_feedback` — linked to Redis feedback entry
  - `bot_feedback` — per bot agent
- **Links**: Between spans where feedback references other observations

---

## Implementation Notes

- Reuse existing `lib/agent-executor.ts` for agent dispatch
- Consider running as a background task via QStash for long PRs
- File limit: process first 50 files for very large PRs
- Cache clone state to avoid re-cloning on PR synchronize events

---

**Framework**: RISE v1.0  
**Status**: Planned  
**Priority**: MEDIUM
