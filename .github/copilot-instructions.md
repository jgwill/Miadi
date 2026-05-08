# Copilot Instructions for Miadi

Read `AGENTS.md` first. It is the repository-wide agent contract. Then read
`CLAUDE.md` for the current branch mission. These Copilot instructions are a
thin provider-specific adapter and must stay consistent with those files.

## Active Work

Primary branch: `feat/miadi-agent-runtime-250`

This branch is shaping Hermes-agent into the runtime that becomes Miadi-Agent
inside Miadi.

Current goals:

- keep the technical boundary at `runtime/hermes-agent`
- keep Miadi-owned code thin: launch, config, routing, persistence,
  traceability
- define the launch contract, orchestration contract, and responsibility split
- preserve Miadi-Code capability parity without copying implementation blindly
- treat A2A as historical/reference until revalidated through a narrow runtime
  contract
- prepare Hermes Navigator v1 focus work under `#265` without confusing it with
  the runtime boundary itself

## Issue Traceability

Reference the related issue in every commit or PR body:

- `#250` - Hermes Agent runtime boundary
- `#252` - Miadi-Agent rispec thread
- `#254` - A2A runtime contract, fork policy, promotion path
- `#258` - git sync safety with untracked files
- `#263` / `#264` - security review and reusable remediation orchestration
- `#265` - Hermes Navigator v1 multiverse focus contract
- `#239` - milestone-aware chart routing and PDE chain orchestration
- `#261` - cross-instance collaboration / MiaClaw direction
- `#262` - self-referential loops and deep-search survey

When unrelated work is already staged, never run a bare `git commit -m ...`.
Use a path-limited commit naming only the intended files. If an intended file is
new and untracked, stage only that file first; do not use `git add .` in a dirty
worktree.

## Worktree Safety

Before any git operation that can move, hide, rewrite, or discard changes, run:

```bash
git status --short
```

Classify staged tracked changes, unstaged tracked changes, untracked files, and
conflicts. Do not chain `stash`, `cherry-pick`, `reset`, `pull`, `rebase`, or
`push` without re-checking status between steps.

Never delete, clean, restore, or overwrite untracked files unless the user names
those files and explicitly asks for it. Issue `#258` is the branch model:
untracked files alone must not block safe fast-forward sync and must not trigger
cleanup.

## Runtime Boundary Rules

Miadi platform owns routing, issue/spec traceability, persistence, product
state, and launch policy.

`runtime/hermes-agent` owns bootstrap, lifecycle, provider dispatch, session
continuity, logs, traces, and artifact manifests.

Provider shims own provider-specific CLI/API invocation and capability
declarations.

`miadi-orchestration-kit` owns reusable recipes, parity rules, handoff
templates, and cross-provider workflow composition.

Do not let application routes become a hidden runtime. Do not put provider CLI
quirks into Miadi persistence or product state.

## EURY / QMD Inquiry

EURY-backed QMD search is part of the Miadi-Agent capability direction. Use it
when work depends on repository memory, cross-instance context, previous
orchestration waves, or knowledge outside the checkout.

Preferred low-memory command:

```bash
QMD_LIMIT=4 ./scripts/whispering_inquiry.sh search "query terms" --line-numbers
```

Use `query` only when remote model capacity is available. If it fails with VRAM
or context allocation errors, fall back to `search`. The older
`scripts/remote_qmd_query_eury.sh` wrapper is available but less flexible.

For runtime-boundary or instruction updates, formulate explicit inquiries and
record useful findings in the final answer or an artifact. If the user asks for
EURY grounding, ten focused inquiries is the minimum bar.

## Documentation Discipline

Prefer updating the active rispecs and instruction files over creating new
summary documents. If a new file is necessary, it must have an ongoing role:
contract, status, implementation note, or durable reference. Avoid "final
summary", "build complete", or duplicate quick-reference documents.
