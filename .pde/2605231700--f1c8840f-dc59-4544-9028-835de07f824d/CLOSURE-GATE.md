# CLOSURE-GATE — jgwill/Miadi#354 Wave 2

Created: 2026-05-25T10:17:27-04:00
PDE: 2605231700--f1c8840f-dc59-4544-9028-835de07f824d
Issue: jgwill/Miadi#354
Wave: Copilot Wave 2 finish
Transcript: /a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/copilot-wave2-session.md
Gist: https://gist.github.com/miadisabelle/c1626855d3addc7a90e8ebf8c91d1dcf

## Closure verdict

closure_decision: needs_human_gate

Reason: implementation and static/mock validation are good enough to prepare commits, but committing is a Miadi Chronicle event and this wave left live/runtime checks skipped. The right next step is not another implementation wave by default; it is a commit/closure gate that decides how to partition the work and how to record the disruptive event.

## What Copilot actually completed

Wave 2 completed the implementation repair requested by the audit:

- atomic Redis SET NX idempotency using content hash
- deterministic ValidationResult / quality gate
- STC fetch timeout with AbortController
- smoke script with static/mock checks
- finish report
- orchestration lessons artifact
- exported local transcript and gist

Named agents claimed by the report:

- rug-agentic-workflow:rug-orchestrator
- rug-agentic-workflow:swe-subagent
- rug-agentic-workflow:qa-subagent
- stckin-orchestration-kit:miadi-orchestration-architect

## Current changed-file ledger

### Implementation files staged in git index

These are already staged as added files:

- app/api/session/plan-insight/[job_id]/route.ts
- app/api/session/plan-insight/route.ts
- lib/plan-insight/generatePerspective.ts
- lib/plan-insight/readSessionContext.ts
- lib/plan-insight/types.ts

Cached diffstat:

```text
app/api/session/plan-insight/[job_id]/route.ts |  88 ++++++++
app/api/session/plan-insight/route.ts          | 203 ++++++++++++++++++
lib/plan-insight/generatePerspective.ts        | 278 +++++++++++++++++++++++++
lib/plan-insight/readSessionContext.ts         |  84 ++++++++
lib/plan-insight/types.ts                      |  93 +++++++++
5 files changed, 746 insertions(+)
```

### Untracked validation / PDE / Chronicle files

- scripts/test-plan-insight-wave2.mjs
- .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/...
- miadi-chronicle/voice-episodes/issue-354-plan-insight/pre-productions/004-part-1-narration.ogg
- miadi-chronicle/voice-episodes/issue-354-plan-insight/pre-productions/006-part-2-narration.ogg
- miadi-chronicle/voice-episodes/issue-354-plan-insight/pre-productions/009-part-3-narration.ogg
- miadi-chronicle/voice-episodes/issue-354-plan-insight/pre-productions/010-wave2-orchestration-correction.md

## Validation evidence

Hermes independently verified:

```text
node scripts/test-plan-insight-wave2.mjs
Passed: 7
Failed: 0
Skipped: 2 live/compiled checks
```

```text
npx tsc --noEmit --project tsconfig.json 2>&1 | grep -i plan-insight
(no output)
```

Runtime caveats:

- live duplicate 409 test requires MIADI_API_URL + MIADI_API_TOKEN
- generatePerspective import test requires compiled app or ts-node
- full LLM Mia/Miette synthesis and Langfuse remain future/runtime-secret work
- durable queue remains a later architectural question

## Proposed commit partition

### Commit 1 — implementation

Message:

```text
feat(plan-insight): add session plan insight API
```

Files:

- app/api/session/plan-insight/[job_id]/route.ts
- app/api/session/plan-insight/route.ts
- lib/plan-insight/generatePerspective.ts
- lib/plan-insight/readSessionContext.ts
- lib/plan-insight/types.ts

Rationale: one coherent implementation unit for issue #354.

### Commit 2 — validation harness

Message:

```text
test(plan-insight): add wave2 smoke harness
```

Files:

- scripts/test-plan-insight-wave2.mjs

Rationale: keep runnable validation distinct from feature implementation.

### Commit 3 — PDE reports and orchestration ledger

Message:

```text
docs(issue-354): record plan insight wave reports
```

Files:

- .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/COPILOT-WAVE1-REPORT.md
- .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/POST-WAVE1-AUDIT.md
- .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/COPILOT-WAVE2-FINISH-REPORT.md
- .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/COPILOT-ORCHESTRATION-PREP-LESSONS.md
- .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/CLOSURE-GATE.md
- prompt/launch/session transcript artifacts as appropriate

Rationale: preserve why the implementation took this shape.

### Commit 4 — Chronicle preproduction

Message:

```text
docs(chronicle): seed issue 354 plan insight episode
```

Files:

- miadi-chronicle/voice-episodes/issue-354-plan-insight/pre-productions/*

Rationale: treat the orchestration/commit question as a narrative event, not a hidden implementation detail.

### Commit 5 — orchestration-kit self-evolution

This belongs in /workspace/repos/jgwill/miadi-orchestration-kit, not in /a/src/Miadi-18:

```text
feat(copilot): add hermes closure orchestration kit
```

Files:

- copilot/miadi-orchestration-kit-hermes/...
- README.md

Rationale: make this episode reusable for future launch/closure workflows.

## Next trigger decision

Recommended next action: spawn or run a dedicated closure/commit worker, not another implementation worker.

The closure worker should:

1. verify the final report and transcript,
2. re-run the static/mock validation,
3. inspect staged vs untracked files,
4. apply the proposed commit partition or revise it,
5. create commits only after the human gate,
6. update the Chronicle event card with actual commit SHAs after committing.

## Chronicle event seed

Working title: The Raccoon Senior Architect Discovers the Missing Gate

Event: Copilot learned to use true subagents, but the absence of an automatic closure gate exposed the next orchestration layer: not just launching agents, but turning their completed work into validated commits and Chronicle-aware repo events.

Question for the episode:

Do we need a separate closure subagent after every implementation wave, or should Hermes/Miadi-Agent own an automatic closure trigger that stages, partitions, commits, and records Chronicle events when the wave report satisfies the gate?

Current answer: use a closure gate first; automate only after the gate becomes reliable.
