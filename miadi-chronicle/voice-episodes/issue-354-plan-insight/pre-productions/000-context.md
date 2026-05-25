# Pre-production context: Issue 354 Plan-Insight Reaction

Created: 2026-05-23T18:18:54-04:00
PDE session: 2605231700--f1c8840f-dc59-4544-9028-835de07f824d
GitHub issue: jgwill/Miadi#354
Working title: Issue 354 — Plan-Insight Reaction Finds Its Platform Home

## Why this exists

This pre-production packet captures the human/operator input that frames issue #354 as more than a plain API migration. The work should preserve a future chronicle pathway: a plan is triggered, Miette receives/perspectives it, the result becomes traceable, and the trace can later feed Miadi Chronicle voice episodes.

## 3 Act structure seed

### Act I — The split reaction

Current reality: Claude Code hooks already notice `ExitPlanMode`, save the plan, and call an external Miette shell script. The insight exists, but the platform cannot fully observe, version, dedupe, or extend the reaction.

Potential events:
- `ExitPlanMode` occurs.
- Plan file is saved under sessiondata.
- Legacy shell script launches Miette/Mia analysis.
- STC/Langfuse artifacts appear outside a platform-native job contract.

### Act II — The migration ceremony

Structural tension: the reaction needs to move from script-land into Miadi-18 without losing Miette's voice, STC creation, failure tracing, or the graceful fallback that keeps the old path alive during transition.

Potential events:
- POST `/api/session/plan-insight` accepts `plan_content`, `plan_path`, `plan_filename`, `session_id`, `session_folder`, `source_agent`.
- Platform computes `sha256(session_id + plan_filename)` and rejects duplicates.
- Async job runs Mia/Miette analysis.
- STC and Langfuse success/failure paths are recorded.
- Hook polls GET `/api/session/plan-insight/{job_id}`.
- Hook writes `miette_perspective.md` from returned content.

### Act III — Mighty Eagle remembers

Desired future: each plan-insight event becomes durable enough to enter the larger Mighty Eagle / Miadi Chronicle system. The platform can later produce voice-episode pre-production from plan events, Miette perspectives, STC references, and trace metadata.

Potential events:
- Job result includes enough metadata for chronicle ingestion.
- Miette perspective becomes a scene seed, not just a file.
- STC and Langfuse references become evidence anchors.
- Failures are also narratable events, not silent gaps.

## Event data inventory to preserve

- source_agent
- session_id
- session_folder
- plan_path
- plan_filename
- plan_content hash or excerpt policy
- job_id
- idempotency_key
- processing status
- miette_perspective content/path
- STC chart/reference
- Langfuse trace/session reference
- error/failure trace details
- timestamps for accepted/started/completed/failed

## Production notes for later walking session

- Treat all operator prompts and agent replies as candidate events that can be placed into the 3 Act structure.
- Decompose dense implementation history into small pre-production cards instead of one final summary.
- Keep the chronicle grounded in exact files, issues, job ids, and traces.
- Preserve both voices: Engineer World verifies the contract; Story/Ceremony worlds explain why Miette's perspective matters.

## Links into the implementation prep

- PDE input: `/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/INPUT.txt`
- PDE plan: `/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/MIGRATION-PLAN-INSIGHT.md`
- Copilot launch prompt: `/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/prompt-wave1.txt`
