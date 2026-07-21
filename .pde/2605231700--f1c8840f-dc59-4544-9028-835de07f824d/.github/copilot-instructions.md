# Copilot instructions for issue 354 plan-insight wave

You are implementing jgwill/Miadi#354 from the PDE folder `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/`.

Treat these files as authoritative:
- `INPUT.txt`
- `MIGRATION-PLAN-INSIGHT.md`
- `orchestration-overview.md`

Operating rules:
1. Keep the main lane focused on synthesis and final integration. Use subordinate lanes/subagents mentally or explicitly for: existing route patterns, STC integration, Langfuse/coaia evidence, idempotency/job-state design, and test/validation review.
2. Do not create documentation pollution. Write only the required implementation files plus one concise report artifact in the PDE folder.
3. Scope implementation to `/a/src/Miadi-18` unless explicitly authorized. Do not mutate `/src/Miadi`, `/src/scripts`, or `/src/miette` in this wave; produce a hook patch/proposal artifact instead.
4. Preserve the future Mighty Eagle / miadi-chronicle pathway: plan event metadata must be sufficient for later Miette perspective, STC trace, Langfuse trace, and voice-episode pre-production.
5. If a repository service dependency is unavailable, implement graceful degradation and record the limitation. Do not fake Langfuse/STC success.
6. Completion requires a final report with: changed files, evidence surfaces inspected, implementation choices, validation commands/output, external hook proposal path, chronicle-readiness notes, and blockers.
