# PR Reviewer Flow - Terminal Agent Runtime

**Document ID**: pr-reviewer-flow-terminal-agent-v1.0  
**Component**: Agent Runtime  
**Status**: Planned

---

## 🎯 Desired Outcome Definition

A server-side agent runtime that ingests PRs using MCP GitHub tools, generates per-file summaries and review prompts, populates the Redis work queue for mobile reviewers, and synthesizes collected feedback into a final GitHub review.

---

## Agent Lifecycle

### 1. PR Ingestion Pass

Triggered by `PR_SESSION_START` event:

```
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
```

### 2. Feedback Consumption

Agent continuously monitors for new feedback:
- Poll `HUMAN_FEEDBACK_ADDED` events from `pr:review:events`
- For each feedback entry:
  - Link to corresponding file span in tracing
  - Update internal context for synthesis pass

### 3. Synthesis Pass

Triggered by `REVIEW_CYCLE_COMPLETE` event:

```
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
```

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

```typescript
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
```

Summary strategies:
- **Heuristic**: Based on diff stats, file type, and naming patterns
- **AI-powered**: Send diff to LLM for contextual summary (preferred)
- **Hybrid**: Heuristic for simple changes, AI for complex ones

---

## Work Queue Population

After ingestion, the agent writes one `PRReviewWorkItem` per changed file:

```typescript
const item: PRReviewWorkItem = {
  item_id: crypto.randomUUID(),
  file: fileSummary.file_path,
  summary: fileSummary.summary,
  prompt: fileSummary.prompt,
  status: 'pending',
  span_id: traceSpanId,
  created_at: new Date().toISOString(),
};
```

Items are ordered by:
1. Complexity (high → low)
2. File type priority (source > config > docs)
3. Lines changed (most → least)

---

## Review Synthesis Template

```markdown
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
```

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

## Cloud PDE Integration

The terminal agent runtime can operate in cloud environments via the validated PDE bridge:

| Capability | Usage |
|------------|-------|
| **ngrok tunnel** | Cloud-hosted agent accesses local Miadi endpoints |
| **MCP tools** | 60+ tools available for analysis, storage, and coordination |
| **Cross-platform** | Agent can run in Claude Code (cloud) while accessing local Redis |
| **Spiral Memory** | Store review history as spiral context for cross-PR learning |

### MCP Tools for Agent Runtime

Beyond the GitHub tools listed above, the agent can use Miadi MCP tools:

| MCP Tool | Purpose |
|----------|---------|
| `storeMemory` | Persist per-file summaries and analysis |
| `collectMemories` | Gather all feedback for synthesis |
| `storeSpiralMemory` | Store review in hierarchical spiral for future reference |
| `getRecentSpiral` | Retrieve recent review context for cross-PR learning |
| `analyzeHealth` | Check system health before starting analysis |
| `queueForReview` | Add items to review queue via MCP |

---

## Implementation Notes

- Reuse existing `lib/agent-executor.ts` for agent dispatch
- Consider running as a background task via QStash for long PRs
- File limit: process first 50 files for very large PRs
- Cache clone state to avoid re-cloning on PR synchronize events
- Cloud PDE agents can trigger ingestion via tunnel when local server is accessible

---

## Quality Criteria

### ✅ Creative Focus
- Summaries must be concise enough for watch listening (≤280 chars) yet specific enough for judgment
- Prompts should invite focused assessment, not generic "any thoughts?"
- Synthesis should read as a coherent narrative, not a list of concatenated feedback

### ✅ Structural Dynamics
- Work queue ordering creates natural progression: complex files first, documentation last
- Ingestion → review → synthesis is a one-directional advancement
- Event-driven lifecycle prevents polling waste

### ✅ Advancing Patterns
- Each synthesis builds on all prior feedback — no information loss
- Cross-PR learning via Spiral Memory enables improving review quality over time
- File complexity rating improves with each reviewed PR (heuristic tuning)

## Anti-Patterns to Avoid

- ❌ **Generic Summaries**: "This file was modified" is useless — summaries must reference specific changes
- ❌ **Prompt Laziness**: "What do you think?" is not a prompt — ask about specific concerns or patterns
- ❌ **Synthesis Dump**: Don't concatenate feedback — synthesize it into coherent findings
- ❌ **Re-clone Waste**: Cache clone state per PR, update on synchronize events
- ❌ **Unbounded Processing**: Cap at 50 files; for larger PRs, prioritize by complexity

## Success Validation

> "Given this spec, could I build an agent that ingests a PR, populates a review queue, and synthesizes feedback?"

**YES** if:
- PR_SESSION_START triggers clone + diff + summary generation
- Work items appear in Redis queue ordered by complexity
- Summaries are ≤280 chars with specific change descriptions
- REVIEW_CYCLE_COMPLETE triggers synthesis of all human + bot feedback
- Final review is posted to GitHub or stored as draft

---

**Framework**: RISE v1.0
**Status**: Planned
**Priority**: MEDIUM
