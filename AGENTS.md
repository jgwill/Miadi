# Repository Agent Contract

This file is the provider-neutral contract for agents working in this checkout.
Provider-specific files such as `CLAUDE.md`, `GEMINI.md`, and
`.github/copilot-instructions.md` may add detail, but they must not weaken these
rules.

## Active Branch Mission

Primary branch: `feat/miadi-agent-runtime-250`

The branch is stabilizing the Hermes-derived runtime boundary that becomes
Miadi-Agent:

- target identity: `miadi-agent`
- technical boundary: `runtime/hermes-agent`
- architecture: thin Miadi adapter, isolated replaceable runtime
- baseline: capability parity with Miadi-Code
- first concrete surface: launch contract, orchestration contract, and
  responsibility table

**Canonical component specs:**

| Component | Specification |
|-----------|---------------|
| **Runtime Boundary** | `/src/Miadi/rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` |
| **Miadi-Agent Identity** | `/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md` |
| **Miadi-Agent Status** | `/src/Miadi/rispecs/miadi-code/miadi-agent/STATUS.md` |
| **Launch Contract** | `/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` |
| **Orchestration Contract** | `/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` |
| **Responsibility Table** | `/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md` |
| **A2A Master Spec** | `/src/Miadi/rispecs/a2a/00-a2a-master.spec.md` |
| **A2A Runtime Extension** | `/src/Miadi/rispecs/a2a/05-miadi-agent-runtime-extension.spec.md` |
| **PDE Orchestration** | `/src/Miadi/rispecs/miadi-code/pde/pde-structural-thinking-automation.rispec.md` |
| **MAPE-K Architecture** | `/src/Miadi/rispecs/miadi-code/miadi-agent/ARCHITECTURE_MAPE-K.md` |

## GitHub Issue Anchors

Use these anchors when choosing commit and PR traceability:

- `jgwill/Miadi#250` - Hermes Agent runtime boundary
- `jgwill/Miadi#252` - Miadi-Agent rispec thread
- `jgwill/Miadi#254` - A2A runtime contract, fork policy, promotion path
- `jgwill/Miadi#258` - git sync safety around untracked files
- `jgwill/Miadi#263` and `jgwill/Miadi#264` - security review and reusable
  remediation orchestration
- `jgwill/Miadi#265` - Hermes Navigator v1 focus contract
- `jgwill/Miadi#239` - milestone-aware chart routing and PDE chain
  orchestration
- `jgwill/Miadi#261` - cross-instance collaboration / MiaClaw direction
- `jgwill/Miadi#262` - self-referential loops and deep-search survey

No commit should land without an issue reference in the subject or body.

When unrelated work is already staged, never run a bare `git commit -m ...`.
Commit only the intended paths:

```bash
git commit path/to/file another/file -m "message #issue"
```

If an intended file is new and untracked, stage only that file first, then use
the path-limited commit. Do not use `git add .` when the worktree contains
unrelated changes.

## Accountability Rules

Agents are accountable for preserving user work.

Before any git operation that can hide, move, rewrite, or discard changes, run
`git status --short` and classify:

- staged tracked changes
- unstaged tracked changes
- untracked files
- conflicted or unmerged paths

Do not chain `git stash`, `cherry-pick`, `reset`, `pull`, `rebase`, or `push`
without checking status between steps. If a command changes the index, verify
that staged work is still staged and that unrelated unstaged work is still
present.

Never clean, delete, restore, or overwrite untracked files unless the user
explicitly names those files and asks for that operation. For sync behavior,
issue `#258` is the model: untracked files alone are not a destructive condition.

When recovering from mistakes, prefer non-destructive inspection first:

- `git status --short`
- `git stash list --date=local`
- `git reflog --date=local`
- `git fsck --unreachable --no-reflogs`

## Coordination and Delivery Discipline

For multi-agent, multi-host, tmux-steering, cross-repository, or review-heavy
work, load and follow `.pi/skills/coordination-grounding/SKILL.md` before
sending downstream prompts.

Before delegation, state the desired visible result, smallest executable proof,
current slice, explicit deferrals, and next human checkpoint. Keep the default
coordination budget to one implementer, one reviewer, one living plan, and one
review revision.

Trace the smallest proof from input to visible output before choosing
architecture. Classify its trigger, required capability, contract, runtime,
persistence/trace, and consumer dependencies; distinguish true prerequisites
from future relationships. Name the weakest required link, the top three likely
failure modes, and the focused probe or test that will expose them. Run that
probe before spawning agents or expanding scope.

Use a Medicine Wheel cycle for coordination: Center holds human intent; East
names the outcome; South grounds relationships and evidence; West chooses
`PROCEED`, `REDIRECT`, or `STOP`; North produces executable or visible value;
Center returns evidence and learning. Do not remain in East/South by repeatedly
steering planning agents.

Proceed without extra validation for reversible, bounded, locally testable work
inside the agreed result. Redirect autonomously to a smaller proof when it stays
inside that result. Stop and return to the human only for changed product
meaning, consequential tradeoffs, missing authority/capability, destructive or
external actions, publication/deployment/merge, material cost/exposure, or an
exhausted coordination budget. If stopping is required, stop downstream agents;
do not continue steering them while asking for guidance.

Plans, issue bodies, Episode records, responsibility tables, and review verdicts
do not count as implementation progress. After two consecutive coordination
turns without executable or visible advancement, stop and return to the human
with the exact state and one recommended next action. A second `REVISE`, third
plan version, material scope expansion, or new package/service also requires a
human checkpoint.

If the user expresses confusion, overwhelm, cycling, hopelessness, or loss of
trust, pause all downstream steering immediately. Do not defend the process or
create more accountability artifacts. State what works, what remains absent,
why advancement stopped, and the smallest action that restores visible value.

Accountability must preserve decisions and evidence without duplicating every
agent turn. Use one current collaboration note where practical; failure reviews
must produce enforceable rule changes and a next executable action.

## Knowledge Inquiry

EURY/QMD is part of the intended Miadi-Agent capability surface. Use it when a
task depends on repository memory, cross-instance context, prior waves, or
knowledge outside the immediate checkout.

Preferred command:

```bash
QMD_LIMIT=4 ./scripts/whispering_inquiry.sh search "query terms" --line-numbers
```

Use `query` only when EURY has enough model capacity. If `query` fails with VRAM
or context allocation errors, fall back to `search`; do not keep retrying heavy
LLM modes.

Older wrapper:

```bash
./scripts/remote_qmd_query_eury.sh "query terms"
```

For substantial runtime, orchestration, or instruction updates, formulate
several explicit inquiries and record the useful findings in the final response
or a project artifact. For instruction work, ten focused inquiries is the
minimum research bar when the user asks for EURY grounding.

## Packages to Consume

| Package | Version | Purpose |
|---------|---------|---------|
| `@miadi/episodic-memory-schema` | 0.1.1 | Episodic memory types & JSON Schema for narrative state |
| `@miadi/a2a-contracts` | 0.1.1 | HAWK-inspired A2A v2 contract types |
| `@miadi/tide` | 0.1.4 | Typed client for ironsilk tide runtime |
| `@miadi/tide-contract` | 0.1.3 | Schema-first Tide API contract |
| `@miadi/hooks-core` | 0.3.0 | Hook taxonomy, event envelope, validators |

Consume from `/a/src/Miadi-18/packages/` workspace via pnpm workspace resolution.

## Runtime Boundaries

Miadi platform code owns routing, issue/spec traceability, persistence, product
state, and launch policy.

`runtime/hermes-agent` owns runtime bootstrap, lifecycle, provider dispatch,
session continuity, logs, traces, and artifact manifests.

Provider shims own CLI/API invocation details and capability declarations.

`miadi-orchestration-kit` owns reusable recipes, parity rules, handoff templates,
and cross-provider workflow composition.

Do not let Miadi routes become a hidden runtime. Do not let provider-specific
behavior leak into product persistence. Do not promote A2A from historical
reference to production substrate without a fresh contract and validation.

## Multi-Host Discipline
* **STATUS:** I did not really followed these branches bellow to the letter but agents might consider that in merging as mostly now works on gaia was used.
Use host-local working branches where practical:

- `gaia` -> `feat/miadi-agent-runtime-250-gaia`
- `as` -> `feat/miadi-agent-runtime-250-as`
- `eury` -> `feat/miadi-agent-runtime-250-eury`

The canonical branch is `feat/miadi-agent-runtime-250`; the `as` host is the
consolidator. Avoid multiple hosts pushing unrelated work directly to the
canonical branch.

## Security

For security work, keep exploit details out of public issue bodies. Put detailed
analysis in local/private review artifacts and reference the high-level tracking
issue, currently `#263` and follow-up orchestration issue `#264`.

----

## `BRANCHES.md`
* Contains branches for adequate navigation during this major refactoring


