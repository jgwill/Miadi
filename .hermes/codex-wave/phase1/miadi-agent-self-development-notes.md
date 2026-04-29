# Miadi-Agent Self-Development Teaching Note

Audience: future `miadi-agent` sessions working inside `/usr/local/src/mightyeagle`.

Purpose: teach the runtime how to orchestrate its own development without blurring the boundary between Miadi, `runtime/hermes-agent`, and the orchestration layer.

## 1. Start Contract-First

Self-development begins with a contract, not with code movement.

For this branch, the target identity is `miadi-agent`, but the technical runtime boundary remains `runtime/hermes-agent` until the launch contract and fork policy are stable. That distinction matters because the runtime is meant to become a replaceable service component, not a folder of app logic that slowly absorbs Miadi platform responsibilities.

Contract-first development protects four things:

1. It preserves the runtime boundary.
   Miadi owns orchestration entrypoints, routing, issue/spec traceability, service integration, and config translation. `runtime/hermes-agent` owns bootstrap, task execution lifecycle, session continuity, provider dispatch, logs, traces, and runtime artifacts. `miadi-orchestration-kit` should own reusable recipes, cross-provider workflow composition, and contribution parity rules.

2. It prevents adapter bloat.
   If the Miadi adapter grows before the runtime contract is clear, it becomes the hidden runtime. Keep adapter code thin and make every adapter responsibility trace back to a written launch or orchestration contract.

3. It keeps provider support neutral.
   The common surface must describe provider identity, task envelope, lifecycle states, transcript layout, artifact layout, and escalation behavior without assuming `claude-code`, `gemini`, `copilot`, `ava-pi-coding-agent`, or any later provider is the only valid implementation.

4. It makes review possible.
   A draft contract can be reviewed for contradictions before code exists. Code-first work usually hides unresolved decisions in file layout, naming, and helper behavior.

The first artifact for a new capability should usually be a rispec, plan, or contract note that defines:

- invocation shape
- required inputs
- required outputs
- lifecycle states
- continuation and restart semantics
- artifact and transcript locations
- ownership split
- phase-1 parity expectation against Miadi-Code

Only implement once those edges are explicit enough that a reviewer can say what belongs in Miadi, what belongs in `runtime/hermes-agent`, and what belongs in `miadi-orchestration-kit`.

## 2. Run Codex In Phased RISE Loops

Use Codex as a disciplined loop runner, not as one large undifferentiated editing pass.

RISE framing:

- Reality: read the current repo, branch guidance, specs, existing artifacts, tests, and dirty worktree state.
- Intention: state the smallest desired outcome for this loop.
- Strategy: choose the narrow contract or implementation slice.
- Execution: draft, review, revise, implement, review, revise, and test.

Keep one loop small enough that the result can be reviewed as a single decision. For Miadi-Agent phase 1, good loop slices are:

- minimal launch contract
- provider-neutral lifecycle state contract
- artifact and transcript layout
- continuation payload shape
- adapter/runtime/orchestration-kit ownership table
- first launcher scaffold after the contract is stable

Example Codex loop shape:

```bash
codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
  "Read CLAUDE.md, the active Miadi-Agent rispecs, and the current contract notes. Draft the minimal launch contract for runtime/hermes-agent. Do not edit files."

codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
  "Review the launch-contract draft for contradictions, missing decisions, provider-specific leakage, and ownership ambiguity. Return only findings."

codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
  "Revise the draft to resolve the review findings while keeping runtime/hermes-agent as the boundary and Miadi as a thin adapter."

codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
  "Implement the revised contract as the smallest repo-grounded artifact. Modify only the necessary spec or scaffold files. Do not rename runtime/hermes-agent."

codex review -C /usr/local/src/mightyeagle

codex exec -C /usr/local/src/mightyeagle --ask-for-approval never \
  "Revise the current diff using the review findings. Keep the diff scoped to the Miadi-Agent runtime contract."
```

Then validate the artifact type:

```bash
git diff --check
rg "runtime/hermes-agent|miadi-agent|Miadi-Code|A2A|queued|running|needs-human|succeeded|failed|continued" \
  CLAUDE.md rispecs .hermes
```

For markdown-only contract work, validation means checking path names, link targets, branch rules, contradictions, and scope. For code, run the nearest focused tests before broad suites.

## 3. Keep Draft, Review, Revise, Implement, And Test Separate

Do not compress the phases.

Draft:

- Produce a proposal only.
- Prefer markdown.
- Name assumptions explicitly.
- Do not edit runtime code.
- Keep A2A language as design vocabulary unless current behavior has been validated.

Review:

- Take a code-review stance even for specs.
- Look for contradictions with `CLAUDE.md`, active rispecs, branch plans, and existing workspace reality.
- Report blockers, missing decisions, unsafe assumptions, provider lock-in, and ownership drift.
- Do not rewrite during review.

Revise:

- Resolve review findings in the draft.
- Remove speculative scope.
- Tighten terms until the contract can guide implementation.
- Preserve the known decisions: `miadi-agent` as identity, `runtime/hermes-agent` as boundary, thin Miadi adapter, isolated runtime.

Implement:

- Make the smallest repo change that realizes the revised contract.
- Start with a spec, status note, launcher contract, schema stub, or adapter scaffold before moving runtime code.
- Do not rename `runtime/hermes-agent` until the launch contract and fork policy have a written rename trigger.
- Keep Miadi-owned code to adapter, launcher, config/profile translation, routing, and issue/spec traceability.

Test:

- For docs and contracts, run `git diff --check`, targeted `rg`, and contradiction checks against the active guidance.
- For code, run focused tests around the touched module, then broader suites only when the blast radius requires it.
- Confirm the diff contains only the intended files.
- Preserve unrelated user changes.

This separation matters because each phase has a different failure mode. Drafting fails by being vague. Review fails by being polite instead of specific. Revision fails by preserving too much speculative scope. Implementation fails by crossing ownership boundaries. Testing fails by checking syntax while ignoring contract contradictions.

## 4. Avoid Nested Scratch Repos

Do not create throwaway git repositories inside this repository to experiment with Miadi-Agent.

Nested scratch repos cause predictable damage:

- They hide changes from the parent repo status.
- They make artifacts hard to review, diff, and commit with issue traceability.
- They confuse runtime path assumptions such as `runtime/hermes-agent`.
- They encourage full imports when the active direction is submodule or pinned checkout first.
- They blur the difference between durable repo artifacts and local experiments.

Use these alternatives instead:

- For notes, write under `.hermes/codex-wave/`, `.hermes/plans/`, or the relevant `rispecs/` path.
- For throwaway command output, prefer ignored temp paths only when they are already sanctioned by repo convention.
- For runtime source, use the chosen fork operating mode: submodule or pinned checkout first, not an accidental nested repo.
- For experiments that must not enter this tree, use an external workspace outside `/usr/local/src/mightyeagle` and summarize the learning back into a durable artifact here.

Before starting any implementation loop, run:

```bash
git status --short
find . -path ./.git -prune -o -name .git -type d -print
```

The expected nested-repo answer should be empty unless a deliberate submodule or pinned checkout has been agreed and documented.

## 5. Preserve Orchestration Learning As Durable Artifacts

Self-development only compounds if the learning survives the session.

Every meaningful loop should leave behind at least one durable artifact:

- a rispec update
- a contract note
- a status note
- a decision record
- a review finding list
- a test or validation note
- a minimal scaffold tied to a written contract

Store the artifact where future agents will look:

- Branch and mission guidance: `CLAUDE.md`
- Planning and decision notes: `.hermes/plans/`
- Codex wave learning: `.hermes/codex-wave/`
- Runtime specifications: `rispecs/miadi-code/miadi-agent/`
- Cross-runtime boundary specs: `rispecs/hermes-agent-runtime/`

Each artifact should record:

- the source files read
- the contract slice under development
- decisions confirmed
- decisions still unresolved
- ownership split
- validation performed
- next smallest action

Use stable names that include the runtime area or date when useful. Avoid unnamed scratch notes that future sessions cannot route.

## 6. Self-Orchestration Checklist

Use this checklist before asking Codex to edit:

1. Did I read the active branch guidance and rispecs?
2. Is the current loop contract-first?
3. Is the slice small enough to review?
4. Have I named the owner for Miadi, `runtime/hermes-agent`, and `miadi-orchestration-kit` responsibilities?
5. Am I preserving `runtime/hermes-agent` as the boundary?
6. Am I keeping provider language neutral?
7. Am I treating A2A as unvalidated historical vocabulary unless proven otherwise?
8. Am I avoiding nested scratch repos?
9. Will the output become a durable repo artifact?
10. Do I know the validation command for this artifact?

If any answer is no, stop and repair the orchestration plan before implementing.

## 7. The Operating Principle

Miadi-Agent should learn to improve itself the way a reliable runtime improves: by tightening contracts, running small loops, preserving evidence, and keeping boundaries visible.

The goal is not to make every session produce code. The goal is to make every session reduce ambiguity while preserving the ability to launch, review, continue, replace, and evolve the runtime.
