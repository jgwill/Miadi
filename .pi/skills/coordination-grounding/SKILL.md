---
name: coordination-grounding
description: Prevents multi-agent coordination, tmux steering, reviews, architecture, and accountability notes from replacing delivery. Use whenever work spans agents, hosts, repositories, reviews, Chronicle episodes, or a broad desired result; immediately use when the user says the work is cycling, overwhelming, over-planned, or not producing value.
license: MIT
metadata:
  issue: jgwill/Miadi#478
  origin: Episode 127 coordination failure
---

# Coordination Grounding

This skill exists because coordination can become work-shaped avoidance. Its purpose is to produce the smallest visible result while preserving relationships and accountability.

## Non-negotiable outcome contract

Before delegating, opening another review lane, or writing architecture, state five lines:

```text
Desired visible result: <what the human can see or use>
Smallest proof: <one executable behavior or artifact>
Now: <one bounded slice>
Not now: <explicit deferrals>
Return to human when: <one concrete checkpoint>
```

If these cannot be stated plainly, stop and ask the human. Do not substitute a PDE tree, issue, episode packet, or agent council for this alignment.

## Failure forecast and dependency preflight

Before choosing architecture or delegating, trace the smallest proof from input to visible output and identify where it can actually fail.

Use one compact table in the working response or current note:

| Link | Required now? | Current evidence | Likely failure | First probe or fallback |
|---|---|---|---|---|
| Trigger/input | yes/no | live payload, fixture, or unknown | wrong/missing signal | inspect one real payload or accept explicit input |
| Interpreter/capability | yes/no | real provider available or absent | fabricated/invalid output | one provider smoke or explicit missing-capability failure |
| Contract | yes/no | tested type/schema or assumption | shape/provenance mismatch | focused contract test |
| Runtime/transport | yes/no | running/reachable or deferred | timeout, recursion, unavailable service | bounded health/smoke check |
| Persistence/trace | yes/no | real write/read path or absent | duplication, loss, false success | idempotent write/read proof |
| Consumer/UI | yes/no | current read contract | result cannot be found or related | one read-back/view proof |

Inspect only dependencies on the smallest proof. Related future systems are not prerequisites merely because the final vision includes them.

Required failure classes to consider:

1. the native trigger does not emit what the design assumes;
2. a required capability/provider is absent or would force fake output;
3. producer and consumer contracts disagree;
4. runtime, credentials, transport, or host assumptions are unavailable;
5. persistence, idempotency, or replay can report false success;
6. provenance or relationship data cannot connect the result to its source;
7. the user-facing consumer cannot discover or display the result;
8. the checkout, package, or clean-install path cannot reproduce the behavior.

Name the **weakest required link** and probe it first. The probe should reduce uncertainty with a command, fixture, failing test, or real smoke—not another design document.

Before implementation, state the top three likely failures and which first-slice test catches each. If a required dependency is absent, return to the human with one recommended fallback; do not respond by designing the entire missing platform.

Evidence priority:

1. observed live payload/behavior;
2. current tracked code and tests;
3. published package/service contract;
4. current specifications;
5. historical Episode prose or handoffs.

When evidence conflicts, use the higher source and record the discrepancy briefly.

## Medicine Wheel coordination cycle

Use the directions as movement, not decoration:

| Position | Coordination responsibility | Required output |
|---|---|---|
| Center | Hold human intent and authority | one-sentence desired result and initiative boundary |
| East | Open intention and possibility | smallest visible outcome |
| South | Ground relationships and evidence | dependency/failure preflight and weakest-link probe |
| West | Reflect, synthesize, and decide | `PROCEED`, `REDIRECT`, or `STOP` |
| North | Manifest wisdom through action | executable behavior or visible artifact |
| Center | Close and return | evidence, learning, and next bounded cycle |

A cycle that does not reach North is not automatically a reason for another planning cycle. At West, the coordinator must choose:

### PROCEED

Act without another human approval when the action is:

- inside the stated desired result and current slice;
- reversible and non-destructive;
- performed in a clean/safe workspace;
- locally testable;
- free of publication, live activation, new credentials, material cost, or external disclosure.

Examples: inspect evidence, create a clean worktree, write a focused failing test, implement the bounded behavior, run checks, or stop a looping sub-agent.

### REDIRECT

Redirect autonomously to a smaller proof when the current path is not advancing but the new path remains inside the original desired result. State the redirect at the next checkpoint; do not ask permission merely to become simpler.

Examples: accept an explicit plan file before automating hooks; prove Mia + Miette output before wiring Medicine Wheel; use a mocked consumer contract before live persistence.

### STOP

Stop downstream work and return to the human when:

- the desired result or product meaning must change;
- two materially different product choices require human preference;
- authority, consent, credentials, cost, publication, deployment, merge, or external data exposure changes;
- a destructive/irreversible operation is needed;
- a required capability is absent and the fallback changes the result;
- the coordination budget is exceeded or the same blocker repeats.

Stopping means stop. Do not keep steering a model while reporting that a checkpoint is needed.

### Avoid validation anxiety

The human owns direction and consequential boundaries, not every reversible step. Do not ask permission for routine evidence reading, tests, local implementation, safe worktree creation, or simplifying a path within the accepted outcome.

Use at most one planned human checkpoint per cycle unless a STOP condition appears. Default to initiative inside the envelope and transparent reporting afterward.

If a downstream model returns another plan after the review budget is exhausted, do not steer it again. End that lane, make the West decision yourself, and either implement the smallest proof or STOP with one recommendation.

## Default next-time operating plan

### 1. Align — Center and East

- Read direct evidence and current contracts.
- Restate the desired result in the human's language, not package architecture.
- If the interpretation expands scope, changes the product, or introduces another service/package, return to the human before proceeding.
- Name the simplest useful end-to-end path.

### 2. Ground and decide — South and West

- Run the dependency/failure preflight and weakest-link probe.
- Choose `PROCEED`, `REDIRECT`, or `STOP`; do not outsource the choice to another plan review.

### 3. Build the smallest proof — North

- Prefer one failing test, one implementation, and one observable output.
- Architecture work is allowed only where needed to keep that slice truthful and replaceable.
- Do not make future integrations prerequisites for current value.
- A plan or review document is not progress unless planning/review was the requested deliverable.

### 4. Demonstrate and return — Center

Return with evidence the human can inspect:

- behavior before/after;
- test or command result;
- concrete artifact or UI state;
- what remains absent.

### 5. Add one relationship at a time

After the proof works, add integrations separately. Each integration gets its own acceptance checkpoint. Do not collapse runtime, persistence, UI, publication, and ceremony into one wave.

### 6. Harden and release only after value exists

Security, packaging, clean install, independent review, publication, and activation are gates around working behavior—not substitutes for it.

## Coordination budget

Default maximum before returning to the human:

- one implementer lane;
- one reviewer lane;
- one living plan;
- one review revision;
- one accountability note;
- no more than two consecutive coordination turns without executable progress.

A second `REVISE` verdict, a third plan version, or a second new package/service triggers a mandatory human checkpoint. Do not silently start another review cycle.

Review architecture before code only for irreversible, security-sensitive, destructive, or contract-breaking decisions. Otherwise implement the smallest reversible slice with tests and review the code.

## Agent and tmux roles

Before steering sessions, publish a role map:

```text
Coordinator: owns scope and human communication
Implementer: owns one bounded code result
Reviewer: challenges the result once; does not become a second coordinator
Observers: read-only and non-blocking
```

Rules:

- Product choices remain with the human; do not answer them by reviewer consensus.
- Never use one agent to generate a plan, another to review it, then recursively send revisions back without the coordination budget.
- Do not queue follow-ups that materially change scope without telling the human.
- Verify whether tmux input was drafted, queued, or submitted; record these as distinct states.
- Keep idle contextual sessions out of the active dependency chain.

## Scope-drift alarm

Pause all downstream steering and return to the human when any condition occurs:

- the desired result is no longer visible in the current work;
- two plans/reviews exist but no executable behavior changed;
- deferred systems dominate the discussion;
- the agent proposes a package, gateway, runtime, schema, or service not required for the smallest proof;
- more accountability files are being created than production files;
- the user expresses confusion, hopelessness, overwhelm, cycling, or loss of trust.

The return message must contain only:

1. what works now;
2. what has not been implemented;
3. why work stopped advancing;
4. one recommended next action.

Do not defend the process or continue acting while asking for alignment.

## Documentation and accountability budget

Accountability is traceability, not duplication.

- Keep one current decision/progress note.
- Amend it rather than copying each plan and review into new files.
- Preserve failed evidence honestly when it is already created; do not erase it to improve appearances.
- A failure review must be short and operational: facts, causes, enforced rule changes, next executable action.
- Do not save full tmux transcripts unless the human requests them or security/provenance requires them.
- Never let Chronicle documentation become the implementation workspace.

## Progress definition

Count as progress:

- a failing test that isolates the desired behavior;
- production code making it pass;
- a real provider/integration proof;
- a visible UI/API result;
- a packaged, installable candidate;
- a human-validated artifact.

Do not count as progress:

- another plan version;
- another responsibility table;
- another review of an unimplemented design;
- moving the same content among Episode, issue, and handoff files;
- naming deferred systems.

## Plan Insight grounding example

For Plan Insight, keep the desired result visible:

```text
Captured agent plan
  → Mia plan overview
  → Miette relational perspective
  → trace connecting source plan and insight
```

That is the first product proof.

Then add relationships incrementally:

1. structural-tension chart and Medicine Wheel relation;
2. Chronicle/episode association;
3. Forgewright read-only visibility of the associated plan/episode;
4. review, audio, Telegram, Passages, or execution lanes only when separately requested.

Do not make the full event gateway, runtime, episode publisher, or UI a prerequisite for proving Mia + Miette + trace.

## End-of-turn self-check

Before reporting, answer:

- Did something executable or visible advance?
- Can the human explain the current slice in one sentence?
- Did I introduce a dependency that was not needed now?
- Did I identify and probe the weakest required link?
- Did I distinguish a prerequisite from a future relationship?
- Did I exceed the coordination budget?
- Am I returning a result, or another promise of a result?

If the last answer is “another promise,” stop and implement the smallest proof or return to the human.
