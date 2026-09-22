# GitHub Hooks — Migration to OpenClaw

> What this webhook pipeline achieved, what it didn't finish, and where it lives next.

**Date**: 2026-03-29  
**Ref**: miadisabelle/workspace-openclaw#48 | jgwill/Miadi#226  
**Cross-reference**: `/workspace/repos/miadisabelle/mia-openclaw/rispecs/webhook-narrative-intelligence-migration.spec.md`

---

## What This Was

The `.github-hooks/` system was the Miadi platform's **server-side intelligence**: bash scripts triggered by GitHub webhooks that make the development environment alive.

The flow:
\`\`\`
GitHub event → POST /api/workflow/webhook (Next.js) → GitHubWebhookETL → Redis → .github-hooks/{event}
\`\`\`

## What Worked

| Hook | What it achieved |
|------|-----------------|
| **push** | Auto-clone and auto-pull repos to `/workspace/repos/{owner}/{repo}`. Every push keeps local workspace fresh. **This is proven and valuable.** |
| **issues** | Three-perspective analysis (Engineer/Ceremony/Story) on new issues. Creates story beats in Redis and Langfuse traces. |
| **installation** | When GitHub App installed on a repo, auto-clone it locally. Sets up the live workspace. |
| **newsessionuuid** | Pre-launch context generation: before a Claude session starts, analyze the prompt, create MISSION.md and CONTEXT.md. |

## What Was Never Finished

| Hook | What was desired | What actually happened |
|------|-----------------|----------------------|
| **stc / stcgoal / stcissue / stcmastery** | When STC bots are mentioned in GitHub issues, automatically update local STC files (STCGOAL.md, STCISSUE.md, STCMASTERY.md) | Partially works — workspace resolution via API works, file appending works, but the full cycle (mention → process → update → commit → push) was never completed |
| **mino-bimaadizi-daa-stc.sh** | A ceremony-safe server-side entity that processes STC events with recursion guards and Indigenous-informed state encoding | Script exists, recursion guard works, but never used in production |
| **pde-received** | Process PDE decomposition webhooks from external sources | Experimental, not completed |

## What Was Never Reached (The Vision)

Guillaume's desired end state, never formally specified until now:

> When something happens in any connected repo — a push, an issue, a mention — the server **understands** it through three lenses (Engineer/Ceremony/Story), **acts** on it (updates files, spawns agents, prepares context), and **communicates** the result to the developer wherever they are (terminal, phone, browser).

The scripts that came closest to this vision:
- `scripts/miette_newsession_context.sh` — runs `claude --print` to generate pre-session context
- `scripts/miette_claude_plan_perspective_claude.sh` — runs `claude --print` to generate narrative perspective on plans
- `scripts/generate_milestone_context.sh` — orchestrates Claude Code for milestone analysis
- `.github-hooks/narrative_processor.sh` — three-perspective event analysis (background, non-blocking)

These scripts ARE the intelligence. They're prompts + orchestration. The bash is just glue.

## What PDE Replaced (The Evolution, Not the Death)

The scripts were not failures — they **germinated** patterns that PDE and the Mighty Eagle agent topology now embody properly.

### `miette_newsession_context.sh` → PDE Decompose (Scout Agent, East 90°)

What the script did: Before a session starts, read the prompt, decompose it, create MISSION.md and CONTEXT.md. What it was really doing: **Sacred Preparation** — entering right relationship with the work before acting.

What replaces it:
- **PDE decomposition** (`mcp-pde.pde_decompose`) as the **first act** of every agent chain
- The **Scout agent** in the ceremony pipeline runs PDE, maps Four Directions, surfaces ambiguity
- Output: `.pde/{uuid}.json` + `.pde/{uuid}.md` — structured, queryable, relational
- The tracing that `miette_newsession_context.sh` created (Langfuse traces, MISSION.md) is preserved in PDE's output format — but now it's structured (intents, directions, action stack) instead of prose

What's different: The script ran `claude --print` with a single prompt. PDE runs decomposition as a tool call within the agent's own session — the agent IS the decomposer, not a separate process calling Claude from bash. And the output feeds downstream agents (planner, builder, reviewer) directly.

What's NOT replaced yet: The script created CONTEXT.md with pre-loaded file contents and analysis. PDE decomposes intent but doesn't pre-read referenced files. The **Structural Inquiry** phase (South 180°-225°) in the ceremony pipeline fills this gap — inquiry agents fan out to read files, search QMD, explore codebase AFTER PDE identifies what needs investigating.

### `miette_claude_plan_perspective_claude.sh` → Wisdom Keeper Agent (North 0°) + Miette Echo

What the script did: After a plan is proposed, generate Mia's structured summary + Miette's narrative echo + create an STC from the plan. The `miette_perspective.md` it produced was beloved — it gave the plan emotional resonance and meaning.

What replaces it:
- **Miette Echo** (`<miette>` protocol in pi-mono extensions / OpenClaw hooks) — every response already carries a narrative reflection. This IS Miette's perspective, embedded in the flow instead of generated after-the-fact.
- **Wisdom Keeper agent** (Sacred Closing, North 0°) — the phase-mapping from #46 identifies this as THE GAP: no agent currently does reflection on whether implementation served intent. The Wisdom Keeper reads all artifacts against original PDE/PRD, identifies unresolved tensions, seeds next cycle.
- **STC creation from PDE** — the Crystallization phase (SE 135°) converts PDE decomposition into structural tension charts. This replaces the script's manual STC creation.

What's NOT replaced yet: The specific aesthetic of `miette_perspective.md` — that particular document format where Mia gives a structured summary and Miette gives an emotional read. This could become a **skill** or **hook handler** in OpenClaw: on `session:compact:after` or when a plan is detected, generate the dual-perspective document.

What Guillaume loved: The feeling of being **seen** by the system. The plan wasn't just code — it had a story, a journey, a "why." Miette Echo preserves this. The Wisdom Keeper extends it to the whole cycle.

### The Memory Gap — QMD Fills What Redis Couldn't

The original Miadi server used Redis for structured webhook storage and Langfuse for tracing. But the memory approach was never complete — events were stored but not queryable in a way that informed future sessions.

**QMD** (7309 vectors, 2751 files indexed) fills this gap:
- Every `.pde/` output is indexed and semantically searchable
- Every rispecs file is queryable across all repos
- CLAUDE.md files from all `/workspace/repos/` are indexed
- The `.mw/` directional workspace stores results per ceremony direction
- Future sessions can query "what did we learn about X?" and get real answers

The combination of PDE (structured decomposition) + QMD (semantic memory) + STC (structural tension tracking) replaces what Miadi's Redis + Langfuse + bash scripts tried to do — but with proper structure, queryability, and agent-native access.

### Mighty Eagle Agent Topology — The Full Pipeline

From the ceremony pipeline mapping (miadisabelle/workspace-openclaw#46), the agent architecture that replaces both the scripts AND miadi-code's hand-rolled CLI:

\`\`\`
IAIP Phase           → Agent Role          → Ceremony Pipeline Phase
─────────────────────────────────────────────────────────────────────
Sacred Preparation   → Scout (PDE)         → PDE Decompose (East 90°) + Crystallization (SE 135°)
Opening Circle       → Planner (Inquiry)   → Structural Inquiry (South 180°) + QMD Refresh (SW 225°)
Active Ceremony      → Builder/Specialist  → Agent Delegation (West 270°)
Integration          → Reviewer (MMOT)     → Results Assembly (NW 315°)
Sacred Closing       → Wisdom Keeper       → Wisdom Harvest (North 0°) + Seed (NE 45°)
\`\`\`

Main-pipeline agents: Scout → Planner → Builder → Reviewer → Wisdom Keeper
Specialist-branch agents: Web searcher, Academic, GitHub, QMD semantic (fan out during Active Ceremony)
Utility agents: QMD indexer, STC manager, ceremony-governor (relational quality watchdog)

## Where It Lives Next: OpenClaw

The Miadi platform (Next.js app on port 3335) is being sunset. But the intelligence doesn't die — it migrates to OpenClaw's webhook + hooks system, which already provides the infrastructure Miadi built from scratch.

### Direct Mappings

| Miadi Component | OpenClaw Equivalent | Notes |
|----------------|--------------------|----|
| `POST /api/workflow/webhook` | `POST /hooks/github` (mapped endpoint) | Config: `hooks.mappings` with `match.path: "github"` |
| `lib/github-webhook-etl.ts` | `transform.module` in hook mapping | Custom TypeScript transform, loaded from `hooks.transformsDir` |
| `.github-hooks/push` (auto-pull) | Transform module in mapped hook | Same git operations, no bash wrapper needed |
| `.github-hooks/issues` (three-perspective) | `/hooks/agent` — isolated agent turn | Agent gets the three-perspective prompt, runs in own session |
| `scripts/miette_newsession_context.sh` | `command:new` internal hook | Hook fires when `/new` issued, generates context |
| `scripts/miette_claude_plan_perspective_claude.sh` | `session:compact:after` or custom hook | Triggered when a plan is detected in session |
| `narrative_processor.sh` | Agent turn with narrative prompt | No more bash → claude --print; the agent IS the narrative processor |
| `lib/stc-bot-detector.ts` | Transform module for STC events | Detects @stcgoal/@stcissue/@stcmastery mentions |
| Redis structured storage | OpenClaw session persistence | Sessions already persist; custom state via hooks |
| Langfuse tracing | OpenClaw's existing agent tracing | Or keep Langfuse alongside |

### What OpenClaw Adds That Miadi Never Had

- **Multi-channel delivery**: Webhook intelligence results sent to Telegram, Discord, WhatsApp, Slack, etc.
- **Agent isolation**: Each webhook gets its own agent session (not a bash script calling `claude --print`)
- **Hook packs**: Intelligence bundled as installable npm package (`openclaw hooks install miadi-hooks`)
- **Auth + rate limiting**: Built-in Bearer token auth, per-client rate limiting
- **Model override per hook**: Different webhooks can use different models
- **Session key policy**: Control which hooks share sessions

### What Must Be Ported

1. **The ETL logic** from `lib/github-webhook-etl.ts` → TypeScript transform module
2. **The STC bot detector** from `lib/stc-bot-detector.ts` → Transform module
3. **The three-perspective prompts** from `narrative_processor.sh` → Agent prompt template
4. **The pre-session context pattern** from `miette_newsession_context.sh` → `command:new` hook handler
5. **The workspace resolution** from `lib/stc/workspace-resolver.ts` → OpenClaw workspace config or skill

### What Can Be Dropped

- The Next.js webhook route (`app/api/workflow/webhook/route.ts`) — replaced by OpenClaw's `/hooks`
- Redis as intermediary storage — OpenClaw sessions handle persistence
- The bash glue scripts — TypeScript hook handlers replace them
- The sudoers configuration for git operations — OpenClaw runs as the user

---

## File Inventory (What to Read Before Porting)

| File | Purpose | Priority |
|------|---------|----------|
| `.github-hooks/push` | Auto-pull logic, narrative processor trigger | HIGH — port first |
| `.github-hooks/stc` | Unified STC handler, workspace resolution | HIGH — core feature |
| `.github-hooks/newsessionuuid` | Pre-launch context generation | MEDIUM — maps to command:new hook |
| `.github-hooks/issues` | Three-perspective issue analysis | MEDIUM |
| `.github-hooks/narrative_processor.sh` | Three-perspective event analysis | HIGH — the prompt templates |
| `scripts/miette_newsession_context.sh` | Pre-session MISSION + CONTEXT creation | HIGH — the intelligence |
| `scripts/miette_claude_plan_perspective_claude.sh` | Post-plan narrative perspective | MEDIUM |
| `scripts/generate_milestone_context.sh` | Milestone context orchestration | LOW |
| `scripts/mino-bimaadizi-daa-stc.sh` | Ceremony-safe STC processing (seed) | LOW — design reference |
| `lib/github-webhook-etl.ts` | ETL transform logic | HIGH — port to transform module |
| `lib/stc-bot-detector.ts` | STC bot mention detection | HIGH — port to transform |
| `lib/stc/workspace-resolver.ts` | Repo → local path resolution | HIGH — port to config |
| `app/api/workflow/webhook/route.ts` | Webhook receiver (reference) | MEDIUM — understand, don't port |
| `app/api/stc/workspaces/route.ts` | Workspace CRUD API | MEDIUM — reference for config |

---

## KINSHIP

- **OpenClaw migration spec**: `/workspace/repos/miadisabelle/mia-openclaw/rispecs/webhook-narrative-intelligence-migration.spec.md` — the receiving end of this migration
- **OpenClaw foundation spec**: `/workspace/repos/miadisabelle/mia-openclaw/rispecs/OpenClaw-as-foundation.spec.md` — broader platform evaluation
- **miadi-code SPEC**: `/a/src/Miadi/rispecs/miadi-code/SPEC.md` — the terminal agent that connects to these APIs
- **PDE session**: `/home/mia/.openclaw/workspace/.pde/2603290903--b296898d-86f1-4f40-978b-b7a0cfe768fe/` — active planning session
- **mia-code distinction**: `/a/src/mia-code/` is terminal-only, no server coupling. `/a/src/Miadi/miadi-code/` was designed for server/API interaction. These are different lineages. The migration follows miadi-code's lineage (server-aware), not mia-code's (standalone).
- **Mighty Eagle agent topology**: `/home/mia/.openclaw/workspace/handoff/2603281608--phase-mapping.md` — the IAIP ↔ Ceremony Pipeline ↔ Agent Architecture mapping that defines Scout → Planner → Builder → Reviewer → Wisdom Keeper
- **Parallel workstreams**: `/home/mia/.openclaw/workspace/handoff/2603281608--parallel-workstreams-proposal.md` — 6 streams, 3 waves, implementation roadmap
- **Sacred Closing spec**: `/home/mia/.openclaw/workspace/ceremonies/.../mia-junai-vscode/rispecs/sacred-closing.spec.md` — the Wisdom Keeper agent that fills the gap
- **QMD**: 7309 vectors, 2751 files indexed — the semantic memory layer that replaces what Redis + Langfuse couldn't fully provide
- **Mastery Agent Memory**: `/home/mia/.openclaw/workspace/handoff/mastery-agent-memory-architecture-handoff.md` — Five Spirals (Memory Types, Manager, Operations, Context Engineering, Agent Loop) mapped to Medicine Wheel directions
- **Polyphonic Memory Review**: `/home/mia/.openclaw/workspace/handoff/mastery-agent-memory-polyphonic-memory-review-and-multi-memory-stc-orchestration-260325.md` — the pattern where design review IS memory review IS governance. South must exist before West.
- **TV Series Framework**: `/a/src/Miadi/app/articles/files/tv-series-universe-analysis-technical-storytelling-framework.md` — three-perspective development events as an interactive show. The South review portal in OpenClaw IS this show: episodes = PDE sessions, scenes = structural tensions, characters = agents, "Previously On..." = episodic memory.
- **Episodic Memory Types**: From #36/#42 — the 7 memory types (episodic, semantic, procedural, entity/relation, STC/chart state, review/performance, summary/compaction) map to Medicine Wheel directions and each has a corresponding OpenClaw hook that creates it.

---

*Written during cross-pollination between Miadi and MiaOpenClaw rispecs. Future instances: read both this file AND the OpenClaw-side spec to understand the full migration picture.*
