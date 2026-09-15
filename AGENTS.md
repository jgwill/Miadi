# Repository Agent Contract

This file is the provider-neutral contract for agents working in this checkout.
Provider-specific files such as `CLAUDE.md`, `GEMINI.md`, and
`.github/copilot-instructions.md` may add detail, but they must not weaken these
rules.

## What this repository is

jgwill/Miadi is a relational software factory: film-media as knowledge
practice, with the chronicle (/srv/miadi/episodes/miadi-chronicle) as its
episodic memory system. Every contract below exists to keep that identity
buildable. Relations to sibling repos live in KINSHIP.md; the coordination
ground is /workspace/JGWILL.md (jgwill/workspace).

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

**Canonical component specs** (canonical checkout: `/a/src/Miadi`):

| Component | Specification |
|-----------|---------------|
| **Runtime Boundary** | `/a/src/Miadi/rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md` |
| **Miadi-Agent Identity** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/SPEC.md` |
| **Miadi-Agent Status** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/STATUS.md` |
| **Launch Contract** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/01-launch-contract.spec.md` |
| **Orchestration Contract** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/02-orchestration-contract.spec.md` |
| **Responsibility Table** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/contracts/03-responsibility-table.spec.md` |
| **A2A Master Spec** | `/a/src/Miadi/rispecs/a2a/00-a2a-master.spec.md` |
| **A2A Runtime Extension** | `/a/src/Miadi/rispecs/a2a/05-miadi-agent-runtime-extension.spec.md` |
| **PDE Orchestration** | `/a/src/Miadi/rispecs/miadi-code/pde/pde-structural-thinking-automation.rispec.md` |
| **MAPE-K Architecture** | `/a/src/Miadi/rispecs/miadi-code/miadi-agent/ARCHITECTURE_MAPE-K.md` |

## GitHub Issue Anchors

Use these anchors when choosing commit and PR traceability (all verified open
2026-08-03):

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
- `jgwill/Miadi#467` - package dependency truth rules after PR #465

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

(The `git-recovery` skill in `skills/git-recovery/` carries the same commands
with the recovery procedure.)

## CI Signal

`main` and every open PR display two failing checks that are known artifacts,
not code defects: the external **Vercel** deploy check and the **`build`** job
of the GitHub-managed `pages-build-deployment` workflow. `main` has no branch
protection, so neither red ever blocks a merge; do not treat them as merge
blockers or as evidence a change is broken. Judge correctness from
`cd packages/<pkg> && npm test` instead.

## Knowledge Inquiry

EURY/QMD is part of the intended Miadi-Agent capability surface. When a task
depends on repository memory, cross-instance context, prior waves, or knowledge
outside the immediate checkout, load the system-wide `eury-qmd-inquiry` skill —
it carries the interface order, capacity discipline, and the ten-inquiry
research bar for instruction work.

## Packages to Consume

Consume first-party packages from this checkout's `packages/*` workspace via
pnpm workspace resolution. Before adding or reviewing any package-to-package
dependency, load the `miadi-package-truth` skill (`skills/miadi-package-truth/`)
— real names from sibling manifests, no masked scopes, `workspace:*` preference,
lockfile and verification rules.

## Runtime Boundaries

Miadi platform code owns routing, issue/spec traceability, persistence, product
state, and launch policy. `runtime/hermes-agent` owns runtime bootstrap,
lifecycle, provider dispatch, session continuity, logs, traces, and artifact
manifests. Provider shims own CLI/API invocation details and capability
declarations. `miadi-orchestration-kit` owns reusable recipes, parity rules,
handoff templates, and cross-provider workflow composition.

Do not let Miadi routes become a hidden runtime. Do not let provider-specific
behavior leak into product persistence. Do not promote A2A from historical
reference to production substrate without a fresh contract and validation.

### Data roots and the chronicle medicine wheel

- `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle` — the episode ledger.
- `MIADI_STUDIO_DIR=/srv/miadi/episodes/miadi-studio` — the composition studio:
  one shelf per agent, `<agent>/<slug>` (`aureon/ava002`). A composition is
  addressed by that ref, never by an absolute path — a path recorded on the
  Android device resolves on that device and nowhere else (jgwill/Miadi#622).
  `@miadi/musical-composition-to-episode` resolves refs and reads the composition↔episode
  link in both directions; `/chronicle/<episode>` renders it.
- `CONDUCTOR_SESSION_ROOT=/src/_sessiondata` — conductor receipts; not an episode store.
- `MIADI_CHRONICLE_MW_URL=http://127.0.0.1:8040` — the **one** chronicle
  medicine wheel (ilex, ssh tunnel); `MW_API_URL` defaults to it.

`/srv/miadi` and `/srv/git` are archived daily to `/g/miadi-backups` and weekly to
Dropbox by `scripts/ops/miadi-data-backup.sh`. When that data is lost or damaged,
follow `scripts/ops/DISASTER-RECOVERY.md` before changing anything (jgwill/Miadi#646).

Before writing or verifying any episode node, ceremony, or inquiry-weave, load
the `chronicle-medicine-wheel` skill (`skills/chronicle-medicine-wheel/`) — it
carries the two decoy wheels, misrouted-write repair, and the inquiry-weave
relation rules.

## Security

For security work, keep exploit details out of public issue bodies. Put detailed
analysis in local/private review artifacts and reference the high-level tracking
issue, currently `#263` and follow-up orchestration issue `#264`.

## Repo skills index

| skill | load when |
|---|---|
| `skills/miadi-package-truth` | before touching any `packages/*/package.json` dependency |
| `skills/miadi-service-ops` | refreshing deps, restarting, rebuilding, touching `scripts/ops/` |
| `skills/chronicle-medicine-wheel` | writing episode nodes, weaving inquiries, any medicine-wheel work |
| `skills/git-recovery` | staged/stashed work seems lost |

----

## `BRANCHES.md`
* Contains branches for adequate navigation during this major refactoring
