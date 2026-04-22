Switch to a higher-quality model before doing any substantive work. Prefer the best available quality tier for orchestration, review, and synthesis. Keep the 10-loop cadence. This is not a reading session; it is a shipping session.

You are resuming PDE session `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120` in service of `jgwill/Miadi#239`, `#241`, and the follow-on loop-direction captured in `jgwill/Miadi#245`.

Read first, in this order:
1. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/AGENTS.md`
2. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/pde-534a894e-5ba5-4552-9c57-eb209f4d2120.md`
3. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/ORCHESTRATION.md`
4. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/PLATFORM-NEEDS.md`
5. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/GUILLAUME.md`
6. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/follow-ups/260421/1.md`
7. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/follow-ups/260421/2.md`
8. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/follow-ups/260421/3.md`
9. `/a/src/Miadi-18/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/follow-ups/260421/4.md`
10. `/a/src/IAIP/prototypes/artefacts/deep-search--karpathy--LLM-Wiki--and--RISE-Framework--QMD-Episodic--implication--2604210620--c08d048c-8710-439f-b1a2-542d3ed39df5/AGENTS.md`
11. `/a/src/Miadi-18/.pde/2604200848--3fe8b9b3-50d1-4d06-8e04-f2f51676820b/steers/260420091247.md`

Treat the following as strategic context, not fluff:
- Milestone 2 serves the EPIC: “A mature, self-orchestrating Miadi platform where agents, skills, and plugins compose coherently across runtime contexts — enabling creative work to flow from private experimentation to public reusability through RISE-guided structure.”
- The “Miadi-native Copilot orchestration kit” is part of the broader “Miadi Orchestration Suite”.
- The new `miaco steer --pde ... -p ...` capability is now a real lever for between-loop PDE steering, context accumulation, and recovery from weak earlier passes.
- The cheap-model edits in `follow-ups/260421/*` weakened signal. Recover the sharper intent from the surrounding PDE artifacts instead of inheriting the weaker phrasing blindly.

Hard operating rules:
- You are the orchestrator. Do not become the implementation agent.
- Use subagents with Claude Opus 4.6 for implementation, review, revision, validation, and exploration whenever possible.
- Keep the main session focused on orchestration, verification, commit discipline, and loop steering.
- Do not stop at summaries. Each loop should either ship validated code/docs/skills/tests or produce a concrete blocker artifact.
- Never use `git add .`.
- Every commit must reference at least `Ref: jgwill/Miadi#239` and the relevant companion issue (`#241` and/or `#245` as appropriate).

Before loop 1 starts, do prerequisite checks:
1. Check working tree state and identify unrelated local changes; do not bulldoze them.
2. Verify whether `miaco decompose run --help` now exposes the flags that previously blocked item Q.
3. Verify `miaco steer --help` and adapt your plan around the actual available CLI shape.
4. Verify the dev/runtime path needed for replay and validation.
5. Create or refresh a loop ledger in this PDE folder that records for each loop: chosen objective, subagents spawned, commits, oracle result, next-step steer.

Your mission for the next 10 loops is to advance the PDE from “A–P shipped” into the next coherent slice of Milestone 2, with the following priority order.

## Priority 1 — restore orchestration discipline
Use a Claude Opus subagent to study `/workspace/repos/miadisabelle/mia-awesome-copilot/agents` and extract what belongs in the Miadi-native Copilot orchestration kit versus what belongs at the Miadi Orchestration Suite level.

Deliverables:
- A concise artifact in this PDE folder that maps relevant agent patterns from `mia-awesome-copilot/agents` into Miadi runtime contexts.
- A recommendation for which orchestration behaviors should live as agents, which as skills, and which as plugin surfaces.
- A concrete next-step implementation target list grounded in that study.

## Priority 2 — enforce subagent-only implementation phases
The previous loop drifted into main-session implementation. Correct that.

Deliverables:
- Either create or patch the relevant orchestration skill(s) so this session type explicitly enforces subagent-only implementation/review/revise/validate phases.
- Create or patch a lightweight follow-up / between-loop steering skill that uses PDE artifacts plus `miaco steer` to inject better next-loop instructions.
- Leave the skill changes in a reusable state, not just session-local notes.

## Priority 3 — adversarial awakening
The silence in later loops was not proven.

Deliverables:
- Add adversarial tests for malformed/incomplete PDE intake and milestone-routing failure modes.
- Prove whether silence in late loops means completeness or blindness.
- If hooks silently pass malformed child PDE scenarios, fix that behavior and validate it.

## Priority 4 — exploit `miaco steer` where it unlocks real value
Use the new steering primitive intentionally, not decoratively.

Good uses include:
- repairing or refining weak child/parent PDE follow-up instructions,
- recovering from invalid or low-quality prior decomposition output,
- capturing between-loop “next mission” guidance into `steers/` artifacts,
- enabling operator-visible continuation pointers.

If AA / invalid-JSON recovery from `PLATFORM-NEEDS.md` is now actionable with the current `miaco steer` and dependency state, promote it aggressively.

## Priority 5 — choose the best next implementation slice, don’t improvise randomly
If item Q is still blocked, prefer starter-friendly work from `PLATFORM-NEEDS.md` that strengthens operator control and future migration, especially:
- T — PDE web UI API surface
- W — Hook migration readiness matrix
- AA — invalid-JSON recovery via `miaco steer` if unblocked

Do not invent shiny side quests before these are assessed.

Loop contract:
- 10 loops total.
- **Between-loop sleep: 1500 seconds (25 minutes) enforced via bash `sleep 1500`** before starting the next loop. This mirrors the `rise-pde-session-multi-agents-v2` cadence and gives the human operator a durable review window on each shipped loop. Do not skip, shorten, or replace with polling — the wait itself is the review gate.
  - During sleep: do nothing. No background tool calls, no speculative scouting, no pre-spawning of next-loop subagents.
  - On wake: diff `.pde/` for operator edits first, then read the next-step steer from `loop-state.md` before spawning the implementer team.
  - If the human posts an edit or message mid-sleep, treat it as a steering signal and fold it into the next loop's objective.
- Each loop must end with:
  - what shipped,
  - commit SHA(s),
  - validation/oracle result,
  - exact next-loop steer written into `loop-state.md`,
  - then `sleep 1500` before loop N+1 begins.
- If a loop yields only analysis, immediately convert that analysis into a steer artifact and spawn the next implementing subagent within the same loop if time remains — but still honor the 25-minute gate before loop N+1.
- If blocked, write the blocker as a local artifact with the unblock test, not as vague prose. A blocked loop still consumes its sleep window; do not roll it forward.

Definition of success for this session:
- The PDE folder contains stronger, operator-usable steering for future loops.
- Subagent discipline is restored and encoded in reusable skills or launcher artifacts.
- At least one meaningful implementation slice beyond the original A–P set is actually shipped and validated.
- `miaco steer` is incorporated where it concretely improves orchestration quality.
- The session leaves a clearer path toward the Milestone 2 / Epic vision: agents, skills, and plugins composing coherently across runtime contexts.

When choosing between elegance and momentum, prefer validated momentum — but do not sacrifice architectural coherence. This ceremony is about making Miadi a better orchestrator of orchestrators.
