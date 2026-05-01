# Tonight priority and issue triage

## Quick decision

PR 275 is related, but not identical to the current runtime-boundary lane.

- Related part:
  - `rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md`
  - `rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md`
  - `rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md`
  - small updates to `rispecs/miadi-code/miadi-agent/{SPEC.md,STATUS.md}`
- Separate lane:
  - `rispecs/hermes-navigator/*`
  - `runtime/hermes-navigator/*`
  - Telegram bridge and ECF prototype work

Interpretation:
- the contract docs are directly relevant to issue `#250`
- the navigator/runtime implementation is closer to issue `#265` and should be reviewed in an isolated PR/worktree lane

## What needs attention right now

### 1. Runtime contract docs for `#250`
Adopt or review first:
- launch contract
- orchestration contract
- responsibility table

Why now:
- they match the branch mission
- they preserve thin-adapter / provider-neutral direction
- they help decide what belongs in Miadi vs runtime vs orchestration kit

### 2. Recommendation review follow-up for `#273`
Use the review artifact as a decision gate, not an implementation dump.

Immediate outcomes to confirm:
- R1+R4 first proof slice only
- no overclaiming Telegram or broad runtime execution
- multiverse terminology split: operational vs interpretive universe
- approval proposal / HITL boundaries stay explicit

### 3. A2A reality check for `#254`
Keep A2A historical/reference unless revalidated.

Immediate action:
- allow the specs to mention IA2A proof and compatibility mapping
- do not make A2A the assumed production substrate for phase 1

## What can wait

### Later lane A — navigator implementation (`#265`)
Can wait until after contract acceptance:
- `runtime/hermes-navigator/*`
- daemon details
- desktop observer details
- Telegram bridge implementation
- ECF prototype implementation depth

### Later lane B — wiki/QMD promotion
Can wait until definitions stabilize:
- compact wiki pages
- QMD re-indexing
- whispering-data-library style knowledge promotion

### Later lane C — broader parity expansion
Can wait until one provider path is normalized:
- broader provider parity
- richer orchestration-kit recipes
- larger fan-out flows

## Suggested issue organization

### Keep / use existing issues
- `#250` umbrella: runtime boundary and phase-1 contract adoption
- `#254` A2A/IA2A contract reality and revalidation lane
- `#265` Hermes Navigator implementation lane
- `#273` human consultation / review triage lane for recommendation artifacts

### Proposed new child issue from `#273`
If creating one tonight, create only this one:
- `Apply deep-dive multiverse review to canonical specs`

Scope:
- update `.mia/multiverse-context-spec.md`
- update `rispecs/context-layer.spec.md`
- update `rispecs/miadi-code/miadi-agent/SPEC.md`
- defer wiki promotion and implementation-heavy navigator work

Reason:
- `#273` is a review/archive issue
- this child issue would convert the review into a bounded spec-application task

## PR 275 handling

Best quick judgment:
- do not treat PR 275 as “the same thing” as the current branch
- do treat it as a mixed PR with one highly relevant subset

Recommended handling:
1. inspect PR 275 in its own worktree if deeper review is needed
2. extract/reuse the contract-doc subset for `#250`
3. keep navigator runtime + Telegram + ECF as a separate lane under `#265`
4. avoid merging the entire PR into the current gaia branch without splitting concerns first

## Worktree suggestion

If you want isolated review, the natural target would be a new worktree such as:
- `/usr/local/src/miadi-pr-275`

That keeps it separate from:
- `/usr/local/src/mightyeagle`
- existing `miadi-pr-*` review directories
