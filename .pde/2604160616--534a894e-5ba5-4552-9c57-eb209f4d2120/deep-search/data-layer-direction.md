# Data-Layer Direction — Deep-Search Synthesis

> **Lane:** Data-layer direction (supplementary to S1/S4)
> **Date:** 2026-04-16

---

## Current Data Architecture

| Layer | Technology | Purpose | Status |
|---|---|---|---|
| Chart storage | `.coaia/*.jsonl` files (coaia-narrative) | STC chart entities, observations, action steps, narrative beats | ✅ Active |
| Workspace config | `stc-workspaces.json` + API | Repo→local path mapping, bot config | ✅ Active |
| Event dedup | Redis/Upstash | Mention dedup, recursion guards, ephemeral state | ✅ Active |
| PDE storage | Redis/Upstash (`pde-redis.ts`) | Decomposition CRUD, validation, session tracking, review packages | ✅ Active |
| PDE types | `pde-types.ts` (lib) | Full TS types for DecompositionResult, StoredDecomposition, StructuralValidation | ✅ Active |
| Agent sessions | Redis (`session-manager.ts`) | Agent session lifecycle with persona/mode/capabilities | ✅ Active |
| **Relational lineage** | **(none)** | **Milestone chains, parent-child PDE trees, engine session reuse** | ❌ Missing |

### What `pde-redis.ts` Already Provides

Key schema (from `pde-redis.ts` lines 5-10):
\`\`\`
pde:decompositions:{uuid}   — PdeStoredEvent JSON
pde:validations:{uuid}      — StructuralValidation JSON
pde:sessions:{session_id}   — List of decomposition UUIDs
pde:index:timestamp          — Sorted set (score=unix_ms, member=uuid)
pde:events:queue             — Event queue for partner notification
pde:reviews:{uuid}           — PdeReviewPackage JSON
\`\`\`

Functions: `storePdeDecomposition`, `getPdeDecomposition`, `listPdeDecompositions`, `storePdeValidation`, `getPdeReviewPackage`

### What's MISSING in Redis PDE Layer

1. **No `parent_pde_id` field** — `PdeStoredEvent` has `workdir` but no tree metadata
2. **No tree queries** — can't ask "what are the children of this PDE?"
3. **No milestone binding** — no field linking a PDE to a GitHub milestone
4. **No chain state machine** — no `initialized → decomposed → enriched` lifecycle tracking
5. **TTL-based expiry** — 30-day TTL means lineage data disappears

### Revised Gap Analysis

The gap is NOT "we need a whole database." The gap is:
- **Tree metadata fields** added to existing Redis storage (or a parallel store)
- **Milestone binding** connecting PDE root to GitHub milestone metadata
- **Chain lifecycle** tracking milestone orchestration state
- **Persistent lineage** that doesn't expire with Redis TTL

## Proposed Data Architecture

Per descendant PDE specification, the relational layer adds:

### Postgres Entities (6 types)

\`\`\`
milestones
├── id, github_milestone_id, github_repo, title, state
├── pde_root_uuid, engine_session_id
└── created_at, updated_at

milestone_chains
├── id, milestone_id (FK), chain_type, status
├── started_at, completed_at
└── metadata (JSONB)

milestone_chain_steps
├── id, chain_id (FK), step_number, status
├── status: initialized → decomposed → enriched → child-attached → ready → started → completed
└── pde_uuid, started_at, completed_at

milestone_issue_links
├── id, milestone_id (FK), github_issue_number
├── pde_uuid (child PDE), attached_at
└── payload_snapshot (JSONB)

pde_nodes
├── id, pde_uuid, parent_pde_uuid
├── engine, model, session_id, workdir
├── created_at
└── metadata (JSONB)

engine_sessions
├── id, session_id (from engine), engine_type
├── milestone_id (FK, nullable), pde_root_uuid
├── created_at, last_used_at
└── metadata (JSONB)
\`\`\`

### Design Decisions

| Decision | Resolution | Rationale |
|---|---|---|
| Postgres vs. Redis for lineage | **Postgres** | Relational queries, joins, history; Redis stays for cache/event |
| Handler → DB access | **Direct Postgres queries** (evolve to API later) | Simplest first step; handler is bash so uses `psql` or a small Node wrapper |
| Chart file storage | **`.coaia/*.jsonl` unchanged** | Chart files remain file-based; Postgres tracks metadata about which charts exist per milestone |
| Session ID storage | **Postgres `engine_sessions`** | Engine sessions are reusable across PDE operations; must persist beyond Redis TTL |
| PDE tree tracking | **Postgres `pde_nodes`** | Must support parent-child queries, history, and cross-milestone lineage |

### Integration Points

1. **milestone_issue_handler** → writes to `milestones`, `milestone_chains`, `pde_nodes`, `engine_sessions`
2. **Child PDE attachment** → writes to `milestone_issue_links`, `pde_nodes`, `milestone_chain_steps`
3. **Chart routing** → queries `milestones` to check if issue has milestone, gets `pde_root_uuid` for parent linking
4. **STI Dashboard** → queries all tables for display (future, per `jgwill/Miadi#163`)

### Current Database Reality

⚠️ **Miadi has NO Postgres yet** — only Upstash Redis (KV + REST API).
- `KV_REST_API_URL`, `UPSTASH_REST_API_URL`, `UPSTASH_REDIS_REST_URL` all point to `full-alpaca-12634.upstash.io`
- No `psql`, no Prisma, no Drizzle, no `pg` package
- No `DATABASE_URL` env var

### Migration Strategy — Revised

**Option A: Add Postgres (full relational)**
- Add `pg` or `@vercel/postgres` to package.json
- Create migration scripts
- Requires standing up a Postgres instance (local Docker or Supabase/Neon)
- Best for: full lineage queries, complex joins, history

**Option B: Upstash Redis structured keys (interim)**
- Use sorted sets and hashes with structured key naming
- e.g., `milestone:{repo}:{number}:chain`, `pde:{uuid}:meta`
- Pro: no new infra; con: weak for relational queries, no joins
- Best for: quick prototype, defer Postgres to later milestone

**Option C: SQLite via better-sqlite3 (lightweight local)**
- Zero infrastructure needed
- Full SQL capabilities
- Pro: immediate, no deployment concern; con: not shared across instances
- Best for: local-first development, CI

**Recommendation:** Given that PDE storage already lives in Redis (`pde-redis.ts`), the most practical path is:

1. **Extend `PdeStoredEvent`** with `parentPdeId?: string` and `milestoneId?: number` fields
2. **Add Redis key patterns** for tree queries: `pde:children:{parent_uuid}` (sorted set) and `pde:milestone:{repo}:{number}` (hash mapping milestone→root PDE)
3. **Add `milestone_chains` as a separate Redis hash** with JSON state machine
4. **Defer Postgres** until the Redis pattern proves insufficient (complex joins, reporting needs)

This keeps the implementation within the existing infrastructure and unblocks NORTH execution without requiring new database deployment.

---

*🧠 Data-layer deep-search synthesis*
