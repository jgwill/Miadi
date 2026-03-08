# PR Reviewer Flow - Bot Reviewer Orchestrator

**Document ID**: pr-reviewer-flow-bot-orchestrator-v1.0  
**Component**: Bot Agent Coordination  
**Status**: Planned

---

## 🎯 Desired Outcome Definition

A higher-level service that coordinates multiple bot reviewer agents. When a bot user is assigned to a PR or mentioned in a comment, the orchestrator dispatches analysis tasks, merges bot outputs, and posts structured responses through the GitHub API—enabling cross-agent relational context where bots can see what others and humans said.

---

## Core Responsibilities

### 1. Bot Assignment Handling

When `BOT_REVIEW_REQUESTED` event arrives:
- Verify the bot user is in the configured bot registry
- Attach bot agent embodiment to the PR terminal runtime
- Trigger initial analysis pass across changed files
- Log results as observations in Redis + tracing

### 2. @Mention Routing

When `BOT_MENTION` event arrives:
- Identify which bot was mentioned
- Extract context: file path, line position, quoted text, related comments
- Create a bot task in Redis: `pr:{pr_id}:bot:{bot_user}:tasks`
- Signal the terminal agent to process the task

### 3. Cross-Agent Context

When a bot builds context for a response:
- Query all observations and feedback for the relevant file(s)
- Group by producer (human / bot) and sort by time
- Inject into prompt:
  - "Here is what the human said…"
  - "Here is what BotY said…"
  - "You are BotX; respond with a complementary perspective, not a duplicate."

### 4. Response Submission

After analysis:
- Post reply comment through GitHub API (as the bot user)
- Or store draft in Redis for human confirmation
- Update tracing spans with bot feedback events

---

## Configuration

### Bot Registry

```typescript
interface BotRegistryEntry {
  login: string;           // GitHub username
  display_name: string;    // Friendly name
  persona: string;         // Agent persona (e.g., "security-focused")
  capabilities: string[];  // ["code-review", "test-coverage", "security"]
  auth_token_env: string;  // Environment variable name for PAT
}
```

Stored in Redis at `pr:bot:registry` or as a config file.

---

## Redis Keys

```text
# Bot task queue
pr:{pr_id}:bot:{bot_user}:tasks → list of PRBotTask JSON

# Bot observations per file
pr:{pr_id}:bot:{bot_user}:file:{path}:observations → list of observation JSON
```

---

## Relationship Encoding

Every feedback item carries:
```typescript
{
  producer_type: 'human' | 'bot';
  producer_id: string;             // GitHub login or internal ID
  related_to: string[];            // IDs of other feedback items, spans, comments
}
```

This enables the context retrieval query:
> "All observations and feedback related to file X in PR Y, sorted by time, grouped by producer."

---

## GitHub API Integration

Required permissions (GitHub App or PAT):
- `pull_requests: write` — submit reviews, post comments
- `contents: read` — access file contents
- `issues: write` — post issue comments
- `metadata: read` — repository metadata

API calls used by bot orchestrator:
- `POST /repos/{owner}/{repo}/pulls/{number}/reviews` — submit review
- `POST /repos/{owner}/{repo}/issues/{number}/comments` — post comment
- `POST /repos/{owner}/{repo}/pulls/{number}/comments` — file-level comment

---

## Review Submission Policy

| Policy | Description |
|--------|-------------|
| **Human-submitted, agent-drafted** | Agent drafts review, human confirms via GitHub iOS |
| **Bot-submitted** | Bot posts comments/review under its own identity |
| **Hybrid** | Bot posts analysis comments, human posts overall review |

---

## Three-Universe Bot Personas

Bot reviewers naturally map to the three narrative universes. Each bot embodies a distinct archetypal perspective:

| Bot Persona | Universe | Review Lens | Example Feedback |
|-------------|----------|-------------|------------------|
| **Mia** (Engineer) | Cyan | Structural correctness, performance, test coverage | "This function lacks error boundaries — consider wrapping in try/catch" |
| **Ava8** (Ceremony) | Purple | Relational accountability, naming clarity, team impact | "This rename may confuse contributors who learned the old API — consider a deprecation path" |
| **Miette** (Story Engine) | Pink | Narrative coherence, intent clarity, documentation gaps | "The commit message says 'refactor' but this introduces new behavior — the story doesn't match" |

Each bot's prompt includes: "You are {persona}. Here is what the human said. Here is what {other bot} said. Respond with a complementary perspective, not a duplicate."

---

## MCP Tool Integration

The bot orchestrator can leverage validated MCP capabilities:

| MCP Tool | Purpose in Review |
|----------|-------------------|
| `storeMemory` / `getMemory` | Persist bot observations and cross-PR context |
| `storeSpiralMemory` / `getSpiralMemory` | Hierarchical review history with depth navigation |
| `searchCluster` | Find related reviews and feedback patterns |
| `storeRedstone` | Track bot task state machines |
| `collectMemories` | Gather all feedback for synthesis pass |

---

## Implementation Notes

- Subscribe to `pr:review:events` for `BOT_REVIEW_REQUESTED` and `BOT_MENTION` events
- Use existing `lib/agent-executor.ts` patterns for agent dispatch
- Bot personas map to existing agent personalities (Mia, Miette, ResoNova, Seraphine)
- Rate limit: max 3 bot comments per file per review cycle
- coaia-narrative submodule provides entity/relationship tools for relational feedback encoding

---

## Quality Criteria

### ✅ Creative Focus
- Bot personas are distinct and complementary — three perspectives, not three echoes
- Cross-agent context creates richer understanding than any single reviewer

### ✅ Structural Dynamics
- Relationship encoding supports queries like "all feedback for file X, grouped by producer"
- Bot task queue resolves forward: task created → analysis → response posted

### ✅ Advancing Patterns
- Each bot observation builds on prior context — no isolated analysis
- Review submission policy allows human confirmation before bot-posting

## Anti-Patterns to Avoid

- ❌ **Echo Chamber**: Bots must see each other's output and produce complementary, not duplicate, analysis
- ❌ **Comment Flooding**: Rate-limit bot comments; batch observations where possible
- ❌ **Persona Collapse**: Each bot must stay in character — don't let all three sound like generic code reviewers
- ❌ **Context Blindness**: Never run bot analysis without injecting human feedback and peer bot output

## Success Validation

> "Given this spec, could I build a bot orchestrator that dispatches multi-persona agents with relational context?"

**YES** if:
- Bot assignment creates a task in the agent's queue
- @mention routing extracts context and signals the correct bot
- Cross-agent context injection prevents duplicate analysis
- Response submission respects the configured policy (human-confirmed vs bot-submitted)
- Three-universe personas produce visibly distinct review perspectives

---

**Framework**: RISE v1.0
**Status**: Planned
**Priority**: MEDIUM
