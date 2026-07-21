# Issue 354 Copilot orchestration overview

## Source of truth

- GitHub issue: jgwill/Miadi#354, https://github.com/jgwill/Miadi/issues/354
- PDE folder: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/`
- Plan file: `MIGRATION-PLAN-INSIGHT.md`
- Original user ask: `INPUT.txt`

## Desired outcome

Move the Claude Code `ExitPlanMode` plan-insight reaction toward a Miadi-18 platform-native API/service:

1. Claude hook saves a plan.
2. Hook POSTs plan content to `/api/session/plan-insight`.
3. Miadi-18 creates a job, dedupes by `sha256(session_id + plan_filename)`, and processes asynchronously.
4. The service generates Mia summary + Miette narrative, creates/updates STC, and logs Langfuse success and failure paths.
5. Hook polls `GET /api/session/plan-insight/{job_id}` and writes `miette_perspective.md` from returned content.

## Scope boundary for the first Copilot wave

Allowed edits:
- `/a/src/Miadi-18/app/api/session/plan-insight/**`
- `/a/src/Miadi-18/lib/plan-insight/**`
- focused tests or fixtures if the repo already has an obvious adjacent test pattern
- PDE/report artifacts under this `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/` folder

Do not edit in this wave unless explicitly required and justified in the report:
- `/src/Miadi`
- `/src/scripts/claude_hooks/pre_tool_use_hook.sh`
- `/src/miette/claude-plan-insights/**`

For external hook changes, write a patch/proposal artifact instead of mutating those external paths. The user can authorize that later.

## Plugin/lane rationale

- STCKin Orchestration Kit: structural tension and implementation convergence.
- Miadi Promotion Context Kit: promotes raw hook reactions into stable platform context instead of script-land drift.
- Context Engineering: maps the hook, sessiondata, STC, and Langfuse dependency surfaces.
- Structured Autonomy: keeps the non-interactive async job and poll/write-back contract bounded.

## Required evidence surfaces

- Existing session API routes in `app/api/session/**`
- Existing STC API surface in `app/api/stc/**`
- Existing PDE webhook / Redis patterns in `app/api/pde/**` and `lib/pde*`
- Existing coaia/langfuse references under `lib/coaia-narrative/llms/`, especially `llms-coaiapy-langfuse-tracing-best-practices.md`
- Existing shell hook contracts named in `MIGRATION-PLAN-INSIGHT.md`, but read-only unless user authorizes external edits.

## Chronicle / Mighty Eagle context

This work is not only an endpoint migration. It is the beginning of a larger Mighty Eagle pattern: a plan becomes an event, receives Miette's perspective, becomes traceable, and later feeds `miadi-chronicle/voice-episodes` pre-production. Implementation should preserve enough metadata for future episode generation: source agent, session id, plan filename/path, job id, idempotency key, generated perspective, STC reference, trace status, and failure trace.
