# GitHub Hooks — Migration to OpenClaw

> What this webhook pipeline achieved, what it didn't finish, and where it lives next.

**Date**: 2026-03-29  
**Ref**: miadisabelle/workspace-openclaw#48 | jgwill/Miadi#226  
**Cross-reference**: `/workspace/repos/miadisabelle/mia-openclaw/rispecs/webhook-narrative-intelligence-migration.spec.md`

---

## What This Was

The `.github-hooks/` system was the Miadi platform's **server-side intelligence**: bash scripts triggered by GitHub webhooks that make the development environment alive.

The flow:
```
GitHub event → POST /api/workflow/webhook (Next.js) → GitHubWebhookETL → Redis → .github-hooks/{event}
```

## What Worked

| Hook | What it achieved |
|------|-----------------|
| **push** | Auto-clone and auto-pull repos to `/workspace/repos/{owner}/{repo}`. Every push keeps local workspace fresh. **This is proven and valuable.** |
| **issues** | Three-universe analysis (Engineer/Ceremony/Story) on new issues. Creates story beats in Redis and Langfuse traces. |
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
- `.github-hooks/narrative_processor.sh` — three-universe event analysis (background, non-blocking)

These scripts ARE the intelligence. They're prompts + orchestration. The bash is just glue.

## Where It Lives Next: OpenClaw

The Miadi platform (Next.js app on port 3335) is being sunset. But the intelligence doesn't die — it migrates to OpenClaw's webhook + hooks system, which already provides the infrastructure Miadi built from scratch.

### Direct Mappings

| Miadi Component | OpenClaw Equivalent | Notes |
|----------------|--------------------|----|
| `POST /api/workflow/webhook` | `POST /hooks/github` (mapped endpoint) | Config: `hooks.mappings` with `match.path: "github"` |
| `lib/github-webhook-etl.ts` | `transform.module` in hook mapping | Custom TypeScript transform, loaded from `hooks.transformsDir` |
| `.github-hooks/push` (auto-pull) | Transform module in mapped hook | Same git operations, no bash wrapper needed |
| `.github-hooks/issues` (three-universe) | `/hooks/agent` — isolated agent turn | Agent gets the three-universe prompt, runs in own session |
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
3. **The three-universe prompts** from `narrative_processor.sh` → Agent prompt template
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
| `.github-hooks/issues` | Three-universe issue analysis | MEDIUM |
| `.github-hooks/narrative_processor.sh` | Three-universe event analysis | HIGH — the prompt templates |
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

---

*Written during cross-pollination between Miadi and MiaOpenClaw rispecs. Future instances: read both this file AND the OpenClaw-side spec to understand the full migration picture.*
