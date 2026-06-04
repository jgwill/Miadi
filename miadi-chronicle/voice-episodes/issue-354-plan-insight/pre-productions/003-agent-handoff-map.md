# Handoff map: issue 354 launch gate

Created: 2026-05-23T18:43:00-04:00
Issue: jgwill/Miadi#354
PDE: 2605231700--f1c8840f-dc59-4544-9028-835de07f824d

## Live tmux sessions

### `hooking-miadi-354-planner-56` — Claude planner

Owner: `mia`
Role: produced and revised the implementation plan.
Main artifact:
- `/a/src/Miadi-18/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/MIGRATION-PLAN-INSIGHT.md`

Contributions:
- named the platform-native `plan-insight` route/service
- added inline `plan_content`
- added `plan_filename`
- added idempotency key and duplicate rejection
- resolved write-back as GET polling, no sessiondata filesystem mount
- anchored to jgwill/Miadi#354

### `hooking-migration-session-complementary-role-55` — Claude complementary reviewer

Owner: `mia`
Role: critique/accountability reviewer.
Contributions:
- rejected premature acceptance of an under-specified plan
- forced explicit failure-path Langfuse tracing
- corrected issue anchoring from jgwill/src#477 to jgwill/Miadi#354
- sharpened the implementation prompt before work begins

### `copilot--hooking-impl-54` — Gemini launch-kit proposer

Owner: `mia`
Role: recommended plugin substrate and initial launch script.
Recommended plugin dirs:
- `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit`
- `/workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit`
- `/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/context-engineering`
- `/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/structured-autonomy`

Final Gemini risk notes:
- non-interactive fragility in legacy hooks
- context-layer pollution if raw provenance is promoted without boundaries
- logic entanglement around shared validation rules such as `git_command_validator.sh`

### `miadi-issue-354-pde-2605231700--f1c8840f-dc59-4544-9028-835de07f824d-49` — helper branch

Owner: `jgi`
Role: branch-helper review of launch artifacts and chronicle structure.
Contribution:
- found/confirmed the auth placeholder launch-gate concern
- recommended adding a conflict rule to the Copilot prompt
- supplied the Part 1 3 Act synopsis seed

## Hermes launch-gate role

Hermes hardened the launch into a replayable ceremony:
- preserved original user input as `INPUT.txt`
- wrote `orchestration-overview.md`
- wrote PDE-local `.github/copilot-instructions.md`
- rewrote `prompt-wave1.txt`
- rewrote `LAUNCH.copilot-orchestration.sh`
- added Miadi Chronicle pre-production files
- stopped before Copilot launch pending explicit user go

## Current launch status

Ready for explicit go/no-go.
No Copilot implementation wave has been launched yet.
