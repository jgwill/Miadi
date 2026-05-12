# Miadi-Agent Runtime Fork Plan

## Goal
Fork the original Hermes-agent repo into a Miadi-owned runtime boundary called **miadi-agent**, then develop it inside the Miadi service ecosystem as a replaceable runtime component.

## Current Context / Assumptions
- Working tree for this phase is **`/usr/local/src/mightyeagle/`**.
- The clone came from the **remote GitHub repo**, not from `/src/Miadi`.
- The runtime will be referred to as **`miadi-agent`** in specs and service naming.
- The technical checkout boundary remains **`runtime/hermes-agent`** for now.
- GitHub issue **`jgwill/Miadi#250`** is the runtime-boundary anchor.
- GitHub issue **`jgwill/Miadi#254`** is the next-step anchor for A2A runtime contract, fork policy, and promotion path.
- The desired end state is a runtime that can live inside Miadi’s server/service boundary and match Miadi-Code’s baseline capabilities.
- The A2A runtime interpretation now has dedicated specs under `rispecs/miadi-code/miadi-agent/a2a/` and a root pointer under `rispecs/a2a/05-miadi-agent-runtime-extension.spec.md`.

## Proposed Approach
1. Keep the sandbox clone isolated from the production `/src/Miadi` tree.
2. Treat the Hermes-agent fork as a **runtime boundary**, not a general app subtree.
3. Maintain `runtime/hermes-agent` as the technical folder until the fork stabilizes.
4. Use `miadi-agent` for service naming, specs, logs, and future config keys.
5. Preserve a thin adapter layer between Miadi and the runtime.
6. Keep Miadi-Code as the parity baseline for behavior and capabilities.

## Step-by-Step Plan
1. **Verify sandbox readiness**
   - Confirm the clone is on the correct branch.
   - Confirm submodules are initialized.
   - Confirm the working tree is clean enough to begin runtime work.

2. **Lock the spec grounding completed so far**
   - Runtime-boundary sketch anchored in `rispecs/miadi-code/miadi-agent/`.
   - A2A runtime extension anchored in `rispecs/miadi-code/miadi-agent/a2a/`.
   - Root A2A pointer anchored in `rispecs/a2a/05-miadi-agent-runtime-extension.spec.md`.

3. **Establish the runtime contract**
   - Define the minimal API / command surface Miadi will use to talk to the runtime.
   - Decide what belongs in the adapter versus the runtime itself.
   - Define how A2A messages map to runtime task dispatch and completion.

4. **Map fork policy**
   - Decide fork vs pinned upstream checkout vs submodule operating mode.
   - Define how upstream Hermes changes are reviewed and promoted.
   - Keep the folder name `runtime/hermes-agent` until the rename is safe.

5. **Write the promotion contract**
   - Define how work moves from `/usr/local/src/mightyeagle` into the main repo.
   - Record cherry-pick / promotion expectations and issue linkage.
   - Keep related runtime work scoped and reviewable.

6. **Connect the thinking surface**
   - Define how `/workspace/wikis/Miadi` participates in runtime planning and reflection.
   - Decide which runtime decisions belong in specs, wiki notes, or launch plans.

7. **Implement the first runtime slice**
   - bootstrap / entrypoint
   - config loading
   - task dispatch
   - session continuity
   - logging / trace output

8. **Validate parity**
   - Compare the runtime against Miadi-Code’s supported feature families.
   - Identify gaps and classify them as must-have vs later.

9. **Rename later**
   - After stabilization, rename the technical folder from `runtime/hermes-agent` to `runtime/miadi-agent` if the team still wants that move.

## Files Likely to Change
- `runtime/hermes-agent/` or equivalent fork boundary
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `rispecs/miadi-code/miadi-agent/a2a/`
- `rispecs/a2a/05-miadi-agent-runtime-extension.spec.md`
- `/workspace/wikis/Miadi` notes or related runtime-thinking surface
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
- `rispecs/hermes-agent-runtime/README.md`
- adapter/config/launch scripts inside the sandbox

## Validation
- Sandbox clone comes from the remote repo, not from `/src/Miadi`.
- Submodules are initialized.
- Runtime boundary stays separate from the main app tree.
- Miadi-agent spec clearly names parity and service-boundary intent.
- No production Miadi files are edited during this phase.

## Risks / Tradeoffs
- Fork drift if the runtime diverges too far from upstream.
- Over-coupling if the adapter layer grows too large.
- Confusion if `miadi-agent` and `runtime/hermes-agent` are not clearly distinguished.
- Premature rename could create churn before the fork stabilizes.

## Open Questions
- Does the runtime need a separate process boundary from Miadi, or can it run as an internal service module?
- Which Miadi-Code capabilities must be exact parity?
- What is the minimal launch contract between Miadi and the runtime?
- When is it safe to rename the technical folder to `runtime/miadi-agent`?
