# Copilot Wave 1 Report — Plan-Insight API (jgwill/Miadi#354)

**Date**: 2026-05-23  
**Wave**: 1 — Platform-native plan-insight API  
**PDE folder**: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/`

---

## Execution method

Single-agent implementation with explicit evidence surfaces inspected before coding. Targeted type validation per-file after full type-check to isolate new-file errors from baseline noise.

---

## Subagents / lanes used

- **Route-pattern lane**: inspected `app/api/session/newsession/route.ts` and `app/api/rag/status/[uuid]/route.ts` for auth, Redis, and dynamic-param patterns.
- **STC integration lane**: inspected `app/api/stc/charts/route.ts` and `lib/stc/` for chart-observation API surface.
- **Job-state / idempotency lane**: inspected `lib/pde/redis-schema.ts` for Redis TTL patterns and key naming conventions.
- **Coaia / trace lane**: inspected `lib/tracer.ts` and `lib/coaia-narrative/llms/llms-coaiapy-langfuse-tracing-best-practices.md`.

---

## Evidence surfaces inspected

| Surface | Finding |
|---------|---------|
| `app/api/session/newsession/route.ts` | Auth via `THREEWAY_EH_TOKEN`; Redis init pattern; trace() usage; non-blocking async hooks |
| `app/api/rag/status/[uuid]/route.ts` | Dynamic route params must be `Promise<{...}>` in Next.js 16 |
| `app/api/stc/charts/route.ts` | POST `add-observation` action accepted; no auth required internally |
| `lib/pde/redis-schema.ts` | `redis.set(key, JSON.stringify(record), { ex: TTL })`; 30-day TTL pattern |
| `lib/tracer.ts` | `trace(label, data?)` appends JSONL; server-side only |
| `llms-coaiapy-langfuse-tracing-best-practices.md` | Full coaiapy requires `LANGFUSE_SECRET_KEY`; deferred to Wave 2 |
| `lib/coaia/types.ts` | STC entity/relation types — inform future Langfuse observation nesting |

---

## Changed files

| File | Action |
|------|--------|
| `app/api/session/plan-insight/route.ts` | **Created** — POST endpoint |
| `app/api/session/plan-insight/[job_id]/route.ts` | **Created** — GET polling endpoint |
| `lib/plan-insight/types.ts` | **Created** — shared types |
| `lib/plan-insight/readSessionContext.ts` | **Created** — JSONL context reader |
| `lib/plan-insight/generatePerspective.ts` | **Created** — Mia+Miette synthesis |
| `.pde/.../hook-proposal-pre_tool_use_hook.sh` | **Created** — read-only hook proposal |

---

## Implementation choices

### Auth
Accepts `MCP_AUTH_TOKEN || EH_TOKEN || THREEWAY_EH_TOKEN` in that order. Non-production allows missing token (mirrors newsession pattern). Hook uses `MIADI_API_TOKEN` env var as bearer value.

### Redis storage
- Job state: `plan-insight:job:<uuid>` — TTL 7 days
- Idempotency key: `plan-insight:idempotency:<sha256>` — TTL 7 days (same as job, expires together)
- No in-memory Maps; no local files. Both survive serverless restarts.

### Idempotency
`sha256(session_id + plan_filename)` computed with Node.js `crypto.createHash`. Rejects duplicates with HTTP 409 + `existing_job_id`.

### Async processing
`Promise.resolve().then(() => processJob(job)).catch(...)` — non-blocking, returns 202 immediately. Job status transitions: `queued → processing → completed | failed`.

### Mia+Miette perspective
Deterministic structural analysis from plan content (headings, word count, section count) + session context line count. Full LLM generation deferred to Wave 2 when `OPENAI_API_KEY` / coaiapy server-side path is confirmed.

### STC integration
Best-effort internal fetch to `/api/stc/charts` with `add-observation` action. Failure recorded in `result.stc_reference.status = "failed"` with error message. Does not block job completion.

### Langfuse / coaia
Logged via `lib/tracer.ts` local JSONL. Full `coaiapy_aetherial` MCP integration deferred — requires `LANGFUSE_SECRET_KEY` confirmed in server context and external MCP call from serverless context (non-trivial). `trace_reference.status = "logged"` marks local-only logging.

### Dynamic route params
Used `Promise<{ job_id: string }>` for Next.js 16 compliance (existing routes like `rag/status/[uuid]` have the pre-Next-16 form and carry a baseline type error).

---

## External hook proposal path

```
.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/hook-proposal-pre_tool_use_hook.sh
```

Contains drop-in block for the `ExitPlanMode` section of `/src/scripts/claude_hooks/pre_tool_use_hook.sh`. Requires human authorization before applying. Legacy `miette_claude_plan_perspective_claude.sh` call preserved as fallback.

---

## Validation commands and outputs

### Type-check (full repo baseline)
```
pnpm type-check
# Exits with pre-existing errors in:
#   lib/coaia-narrative/temp-handlers.ts (knowledgeGraphManager not found)
#   lib/github-ceremony-processor.ts
#   lib/redis-chunker.ts
#   lib/workflow-client.ts
#   tests/e2e/
# → All pre-existing, none in new plan-insight files.
```

### Targeted type-check (new files only)
```
npx tsc --noEmit --project tsconfig.json 2>&1 | grep "plan-insight"
# Output: (empty) — zero errors
```

### Next.js lint (scoped)
```
npx next lint app/api/session/plan-insight
# Baseline pnpm lint fails on lib/coaia-narrative submodule (no ESLint config in that directory)
# next lint targeted to plan-insight: no errors output
```

---

## Chronicle-readiness notes

The `PlanInsightResult` type preserves all metadata needed for future `miadi-chronicle/voice-episodes` pre-production:

| Field | Chronicle use |
|-------|--------------|
| `job_id` | Episode trace anchor |
| `idempotency_key` | Deduplication across replay sessions |
| `session_id` | Links to session genealogy (K'é parent-child) |
| `plan_filename` | Episode title seed |
| `plan_path` | Source provenance |
| `source_agent` | Universe-of-origin marker (claude/codex/gemini) |
| `miette_perspective.full_content` | Ready-to-render narrative content for voice episode |
| `miette_perspective.mia_summary` | Structural context for episode liner notes |
| `stc_reference` | Links to Structural Tension Chart for arc visualization |
| `trace_reference.trace_name` | Langfuse trace name for Wave 2 full integration |
| `session_context_lines` | Richness indicator for episode research depth |
| `completed_at` | Temporal anchor for episode timeline |

The Mighty Eagle pattern is now initialized at the platform level: plan → accepted → Mia/Miette perspective → STC observation → local trace. Each completed job contains everything a future `voice-episodes` generator needs to open a chronicle episode.

---

## Blockers / follow-ups

| Blocker | Severity | Wave |
|---------|----------|------|
| `OPENAI_API_KEY` / coaiapy not confirmed server-side → Mia/Miette synthesis is deterministic template | Medium | Wave 2 |
| Full Langfuse `coaiapy_aetherial` integration requires `LANGFUSE_SECRET_KEY` + MCP call pattern from serverless | Medium | Wave 2 |
| Hook proposal not yet applied to `/src/scripts/claude_hooks/pre_tool_use_hook.sh` | Requires human auth | Wave 2 |
| `MIADI_API_URL` and `MIADI_API_TOKEN` must be set in hook launcher environment | Configuration | Wave 2 |
| Pre-existing repo lint failure (`lib/coaia-narrative` submodule missing ESLint config) | Pre-existing | Out of scope |
| `app/api/rag/status/[uuid]/route.ts` uses old `params` form — pre-existing type error | Pre-existing | Out of scope |
