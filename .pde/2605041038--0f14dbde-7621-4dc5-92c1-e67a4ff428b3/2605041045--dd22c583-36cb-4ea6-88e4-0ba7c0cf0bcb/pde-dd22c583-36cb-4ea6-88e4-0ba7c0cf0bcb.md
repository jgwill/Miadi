# Prompt Decomposition

> Engine: **codex** (gpt-5.4-mini)

> Parent PDE: 0f14dbde-7621-4dc5-92c1-e67a4ff428b3

## Four Directions

### 🌅 EAST — Vision

- Envision sessions like this eventually running inside Mia workspace under Hermes-runtime [96%]
- Keep the present state manual until the boundary is specified [91%] _(implicit)_

### 🔥 SOUTH — Analysis

- Inspect `#250`, `#252`, and the `miadi-agent` / Hermes runtime spec docs [97%]
- Map launch, orchestration, and autonomy constraints [95%]

### 🌊 WEST — Validation

- Validate that the proposal stays draft-only and does not overclaim current autonomy [99%]
- Check that Guillaume remains the manual handler until rollout is approved [93%]

### ❄️ NORTH — Action

- Draft the runtime boundary spec [97%]
- Draft the launch/orchestration contract [96%]
- Package the result as the draft-versus-operational matrix [92%]

## Original Prompt

> Child PDE: Hermes-runtime and miadi-agent autonomy for Mia workspace. From parent input: maybe one day sessions like this happen within Mia's workspace after equipping her with the famous hermes-runtime discussed in miadi-agent, so it evolves autonomously and sessions do not need to be handled manually by Guillaume. Decompose the future runtime boundary, autonomy constraints, launch/orchestration contract, relationship to jgwill/Miadi#250 and jgwill/Miadi#252, and what should remain draft versus operational now.

## Primary Intent

**Action:** define
**Target:** the future Hermes-runtime autonomy boundary and launch/orchestration contract for Mia workspace and `miadi-agent`
**Urgency:** persistent
**Confidence:** 98%

## Secondary Intents

1. **define** — the runtime boundary between Hermes-runtime and `miadi-agent` _(explicit)_
2. **specify** — autonomy constraints for Mia workspace sessions _(explicit)_
   - depends on: runtime boundary defined
3. **draft** — the launch/orchestration contract for runtime startup, control, and session handoff _(explicit)_
   - depends on: autonomy constraints specified
4. **relate** — the design to `jgwill/Miadi#250` and `jgwill/Miadi#252` _(explicit)_
5. **decide** — what remains draft-only versus operational now _(explicit)_
   - depends on: launch/orchestration contract drafted
6. **envision** — sessions like this happening within Mia's workspace after Hermes-runtime is equipped _(implicit)_
   - depends on: runtime boundary drafted
7. **keep** — current sessions manual for Guillaume until autonomy is operational _(implicit)_
   - depends on: draft-versus-operational split defined

## Context Requirements

### Files Needed
- ./AGENTS.md
- /etc/claude-code/CLAUDE.md
- rispecs/miadi-code/miadi-agent/SPEC.md
- rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md

### Tools Required
- gh
- rg
- sed
- apply_patch
- git

### Assumptions
- Hermes-runtime is the intended autonomy substrate for `miadi-agent`.
- Issues `#250` and `#252` are the canonical grounding points for this runtime boundary discussion.
- Mia workspace is the candidate environment for future autonomous sessions.
- Guillaume currently handles these sessions manually.
- The design should stay draft/spec-level until a boundary is accepted.
- The runtime/orchestration contract should be documented before implementation or rollout.
- The first operational version may still be human-gated.

## Expected Outputs

### Artifacts
- hermes-runtime-boundary-spec.md
- launch-orchestration-contract.md
- draft-vs-operational-matrix.md

### Communications
- draft note referencing `#250` and `#252`
- runtime boundary review note

## Action Stack

- [ ] Define the desired future autonomous state and boundary
- [ ] Inspect the grounding issues and runtime spec documents (depends on: future state clarified)
- [ ] Map runtime boundary, autonomy constraints, and orchestration requirements (depends on: grounding inspected)
- [ ] Validate draft-only versus operational split (depends on: requirements mapped)
- [ ] Draft the runtime boundary spec (depends on: draft-only split validated)
- [ ] Draft the launch/orchestration contract (depends on: boundary spec drafted)
- [ ] Package the relation note to `#250` and `#252` (depends on: contract drafted)

## Ambiguity Flags

- **"It is unclear whether Hermes-runtime is meant to be a launch wrapper, a scheduler, or the actual execution substrate."**
  - Suggestion: State the exact runtime role before drafting implementation-facing language.
- **"The boundary between 'draft' and 'operational' is not fully defined."**
  - Suggestion: Specify which parts are conceptual only and which parts may be treated as active policy now.
- **"It is unclear whether Mia workspace becomes the runtime itself or just the place where the runtime can host sessions."**
  - Suggestion: Choose whether the workspace is the host, the target, or both.
- **"The relationship to `#250` and `#252` may be traceable by references, issue links, or a new coordinating issue."**
  - Suggestion: Pick a primary linkage mechanism and name the canonical issue if one is required.
- **"The prompt does not define how much manual oversight Guillaume should retain during transition."**
  - Suggestion: Set a human-gating rule for launch, rollback, and autonomy escalation.
