# Event cards: issue 354 plan-insight pre-production

These are candidate story/trace events for later episode construction. Each can be expanded into scenes during the walking review.

## Event 001 — Operator names the session

Act: I
Source: user input
Data:
- session_title: miadi-issue-354-pde-2605231700--f1c8840f-dc59-4544-9028-835de07f824d
- target_issue: jgwill/Miadi#354
- named_sessions: hooking-miadi-access-48, hooking-miadi-354-planner-56, hooking-migration-session-complementary-role-55, copilot--hooking-impl-54
Meaning:
The work begins as a multi-agent handoff, not a single-agent implementation.

## Event 002 — Claude planner lands the migration plan

Act: I
Source: tmux `hooking-miadi-354-planner-56`
Data:
- plan_file: .pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/MIGRATION-PLAN-INSIGHT.md
- issue_anchor: jgwill/Miadi#354
Meaning:
The legacy hook reaction is named as a platform migration with idempotency, write-back, and failure trace concerns.

## Event 003 — Complementary reviewer forces accountability

Act: II
Source: tmux `hooking-migration-session-complementary-role-55`
Data:
- demanded inline plan_content
- demanded idempotency_key
- demanded Langfuse failure trace
- corrected wrong issue anchor from jgwill/src#477 to jgwill/Miadi#354
Meaning:
The migration becomes safer by naming duplicate events, failure paths, and repo accountability.

## Event 004 — Gemini proposes the Copilot launch kit

Act: II
Source: tmux `copilot--hooking-impl-54`
Data:
- plugin_dirs: STCKin Orchestration Kit, Miadi Promotion Context Kit, Context Engineering, Structured Autonomy
- generated_file: LAUNCH.copilot-orchestration.sh
Meaning:
The implementation wave gets an orchestration substrate, but needs stronger launch discipline before Copilot is allowed to run.

## Event 005 — Hermes hardens the pre-launch contract

Act: II
Source: Hermes preparation
Data:
- added INPUT.txt
- added orchestration-overview.md
- added .github/copilot-instructions.md scoped to PDE
- rewrote prompt-wave1.txt
- rewrote LAUNCH.copilot-orchestration.sh with strong model, xhigh effort, allow-all-tools, no-ask-user, share artifact
Meaning:
The launch becomes replayable, bounded, and chronicle-aware.

## Event 006 — Stop before Copilot

Act: II gate into Act III
Source: user instruction
Data:
- stop_condition: do not launch Copilot yet
- next_channel: Telegram
Meaning:
The implementation wave waits for explicit human go/no-go. The pause itself is part of the ceremony.

## Event 007 — Helper branch tests the gate

Act: II
Source: tmux `miadi-issue-354-pde-2605231700--f1c8840f-dc59-4544-9028-835de07f824d-49`
Data:
- inspected prepared artifacts only
- recommended an explicit conflict rule for Copilot
- preserved no-mutation/no-launch discipline
- surfaced the bearer-token placeholder as a launch-gate concern
Meaning:
The branch proves its value before implementation: a second Hermes eye catches the small textual risks that could become real hook bugs.

## Event 008 — Gemini closes the launch-kit role

Act: II
Source: tmux `copilot--hooking-impl-54`
Data:
- final plugin dirs confirmed
- risks named: non-interactive fragility, context-layer pollution, validation logic entanglement
- chronicle line: silent terminal reactivity becomes living narrative substrate
Meaning:
Gemini's work is no longer an open-ended implementation thread; it becomes a completed launch-kit contribution that Hermes can carry forward.

## Event 009 — Telegram walk begins Part 1

Act: II
Source: user Telegram instruction
Data:
- user says: "let's go, start"
- additional helper session available
- user waits to listen to Part 1
Meaning:
The work shifts from static preparation into a walking co-agency rhythm: implementation readiness and episode narration now develop together.

## Event 010 — User corrects Hermes toward autonomy

Act: II
Source: user voice message
Data:
- user expects Hermes to actively use all helper sessions, not only peek
- user emphasizes autonomy and validation loops without human gate when possible
- user authorizes moving from preparation into implementation launch
Meaning:
This becomes a performance test: Hermes must synthesize multiple agent sessions, improve the prompt, and start Copilot rather than narrating readiness indefinitely.

## Event 011 — Claude sessions identify durable job-state as the fork

Act: II
Source: tmux `hooking-miadi-354-planner-56` and `hooking-migration-session-complementary-role-55`
Data:
- both sessions identify job-state storage as the highest-risk unresolved decision
- planner recommends Upstash Redis via `KV_REST_API_URL` / `KV_REST_API_TOKEN`
- complementary reviewer warns in-memory Maps would break GET polling and dedupe on restart
Meaning:
The launch prompt evolves from generic async storage to a concrete durability requirement.

## Event 012 — Prompt becomes an autonomous validation contract

Act: II into Act III
Source: Hermes patch to `prompt-wave1.txt`
Data:
- added Upstash Redis requirement
- added no in-memory/local-file state rule
- added autonomous validation loop with `pnpm type-check`, `pnpm lint`, baseline-noise recording, targeted rechecks, and no deferred completion
Meaning:
The implementation wave is now asked to behave like a steward, not a one-shot code generator.

## Event 013 — Gemini window becomes Copilot implementation wave

Act: III
Source: tmux `copilot--hooking-impl-54`
Data:
- Gemini was quit with `/quit`
- Copilot launch script started in the same mia tmux session
- launch command: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/LAUNCH.copilot-orchestration.sh`
- Copilot visibly began reading PDE artifacts and inspecting `app/api/session`, `app/api/stc`, `app/api/pde`, `lib/pde`, `lib/stc`, `lib/coaia`, and Langfuse guidance
Meaning:
The gate became the wave. The implementation is no longer a prepared intention; it is an active autonomous session with a stronger validation contract.

## Event 014 — Wave 1 completes and the transcript becomes evidence

Act: III
Source: Copilot tmux export and PDE report
Data:
- Copilot completed Wave 1
- exported session file: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/copilot-wave1-session.md`
- report: `.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d/COPILOT-WAVE1-REPORT.md`
- created plan-insight API/service files and hook proposal
Meaning:
The session transcript becomes a reviewable artifact. We no longer need to trust the final summary alone.

## Event 015 — The question layer opens

Act: III
Source: user walking voice message
Data:
- user asks what value emerges when all terminal-agent plans flow into Mighty Eagle
- user names future source agents: Claude, Gemini, Codex, Hermes
- user asks whether Copilot actually used plugins/subagents or only implemented in a weaker monolithic way
- user asks for an autonomous review/refinement loop that can improve the work without requiring more human interaction
Meaning:
The Chronicle shifts from recording launch events to preserving product-value questions, UX outcomes, audit criteria, and self-improvement requirements.

## Event 016 — Post-wave audit confirms partial success

Act: III
Source: `POST-WAVE1-AUDIT.md`
Data:
- verdict: partial
- core API implemented
- lanes were simulated, not truly delegated to subagents
- Wave 2 should improve durable orchestration, atomic idempotency, full LLM/tracing, real lane decomposition, and validator gating
Meaning:
The expected imperfection becomes useful: it defines the next refinement wave and gives Hermes evidence for improving the launch kit.
