# CLAUDE.md

This file gives Claude-specific working guidance for agents operating in
`/usr/local/src/mightyeagle`.

Read `AGENTS.md` first. It is the provider-neutral repository contract. This
file adds Claude-facing detail for the active branch and must stay consistent
with `AGENTS.md`.

## Current branch mission

**Primary active line:** `feat/miadi-agent-runtime-250`

This branch is about shaping **Hermes-agent** into the runtime that becomes **Miadi-Agent** inside Miadi.

### Core intent
- starting body: `hermes-agent`
- target service / product identity: `miadi-agent`
- technical runtime boundary: `runtime/hermes-agent`
- architectural bias: **thin Miadi adapter, isolated runtime**
- baseline: capability parity with **Miadi-Code**
- main goal: define and stabilize the runtime boundary, launch contract, and ownership split needed for Hermes-agent to become Miadi-Agent
- orchestration direction: support a provider-neutral contract for tools like `claude-code`, `gemini`, `copilot`, and `ava-pi-coding-agent`
- A2A material exists as **reference / failed prior exploration**, not as assumed working substrate

### Active GitHub anchors
- `jgwill/Miadi#250` - Hermes Agent runtime boundary
- `jgwill/Miadi#252` - Miadi-Agent rispec thread
- `jgwill/Miadi#254` - A2A runtime contract, fork policy, and promotion path
- `jgwill/Miadi#258` - git sync safety around untracked files
- `jgwill/Miadi#263` / `jgwill/Miadi#264` - security review and remediation orchestration
- `jgwill/Miadi#265` - Hermes Navigator v1 focus contract
- `jgwill/Miadi#239` - milestone-aware chart routing and PDE chain orchestration
- `jgwill/Miadi#261` - cross-instance collaboration / MiaClaw direction
- `jgwill/Miadi#262` - self-referential loop survey and context discipline
- `jgwill/Miadi#467` - package dependency truth rules after PR #465

## Branch-specific architectural guidance

When working on this branch, prefer the direction established in:
- `.hermes/plans/2026-04-25_141152-miadi-runtime-fork-session-brief.md`
- `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
- `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
- `rispecs/miadi-code/miadi-agent/SPEC.md`
- `rispecs/miadi-code/miadi-agent/STATUS.md`
- `rispecs/miadi-code/miadi-agent/a2a/SPEC.md`

### Working decisions for now
1. Keep the runtime boundary at `runtime/hermes-agent` until contracts stabilize.
2. Treat `miadi-agent` as the target identity emerging from that runtime boundary.
3. Prefer **submodule or pinned checkout** over full vendoring/import.
4. Keep Miadi-owned code in a **thin adapter / launcher / config layer**.
5. Focus first on the runtime boundary, launch contract, and execution model.
6. Do **not** assume prior A2A work is production-valid; treat it as exploratory history unless revalidated.
7. Keep orchestration contracts narrow and provider-neutral.
8. Do not rename `runtime/hermes-agent` to `runtime/miadi-agent` until the launch contract and fork policy are stable.

## Responsibility split

### Miadi platform owns
- orchestration entrypoints
- routing and service integration
- issue/spec traceability
- persistence and product concerns
- launch policy and adapter selection

### `runtime/hermes-agent` owns
- runtime bootstrap
- task execution lifecycle
- session continuity
- provider dispatch shim
- logs, traces, and runtime artifacts

### `miadi-orchestration-kit` directionally owns
- reusable orchestration plugins/recipes
- cross-provider workflow composition
- parity rules across supported coding agents
- contribution and maintenance flows around orchestration

## A2A caution

A2A in this repo should currently be read as:
- useful design vocabulary
- historical exploration
- not proven runtime infrastructure

Do not build new work on the assumption that the prior A2A path already worked.
If A2A is reused later, it must be re-specified and revalidated from reality.

## Minimal contracts to preserve

### Launch contract
- task payload
- workspace path
- session/thread context
- config profile
- success/failure/continuation result
- artifact/log locations

### Orchestration contract
- provider identity
- common task envelope
- common lifecycle states
- transcript/artifact layout
- escalation / needs-human path

## Package dependency truth

Before editing a `packages/*/package.json` dependency, inspect the sibling
manifests from that package's `../` directory and use the real `@miadi/*` name.
For example, `packages/hooks-core/package.json` currently declares
`@miadi/hooks-core@0.4.0`; a package depending on hooks-core must not invent or
leave masked names such as `@******/hooks-core` anywhere in manifests, source,
tests, or docs.

For local workspace packages, prefer `workspace:*` unless the issue explicitly
requires testing a published version. When a manifest changes, update
`pnpm-lock.yaml` and run the affected package install/build/test checks, or
record the exact blocker before asking for review.

## Daily dependency refresh and the service (`scripts/ops/`)

Other teams publish `mia-co`, `@medicine-wheel/*` and `@miadi/*` on their own
cadence. Absorbing a delivery is one command:

```bash
./scripts/ops/miadi-refresh.sh            # newest within existing ranges
./scripts/ops/miadi-refresh.sh --latest   # jump ranges
```

It updates the first-party scopes, installs, builds only if the mode is `prod`,
then restarts and health-checks. It builds **before** stopping anything, so a
failed build costs no downtime.

**Do not hand-pin versions into `minimumReleaseAgeExclude`.** pnpm 11 enables
supply-chain protection by default (`minimumReleaseAge=1440` — nothing in this
repo sets it), which rejects packages published in the last 24 h.
`pnpm-workspace.yaml` excludes the scopes we author *by pattern* — `mia-co`,
`@medicine-wheel/*`, `@miadi/*` — so fresh first-party publishes install
immediately. Adding a `name@version` entry recreates the daily churn those globs
removed. Third-party packages keep the full cooldown; they get no exceptions.

Service control lives in `scripts/ops/` (installer, mode switch, refresh,
restarts) — the canonical home, migrated from `/a/src/gaia/linux_migration/`,
whose copies are frozen provenance and must not be edited or driven from. New
installs target the `/etc/miadi` prefix rather than the personal `/etc/jgwill`
drawer; `miadi-paths.sh` falls back to the legacy layout so a host mid-cutover
keeps working. Read `scripts/ops/README.md` before touching the service.

Port `3335` is the single public surface and where Guillaume looks — dev and
prod contend for it, one occupant at a time. Next builds from the filesystem,
not git, so untracked work under `app/` and `packages/` ships in a prod build:
run `git status --short` and state what is shipping before any rebuild.

## Multi-host branch strategy

Use host-local working branches, then consolidate into the canonical branch.

### Host branches
- `gaia` → `feat/miadi-agent-runtime-250-gaia`
- `as` → `feat/miadi-agent-runtime-250-as`
- `eury` → `feat/miadi-agent-runtime-250-eury`

### Canonical integration branch
- `feat/miadi-agent-runtime-250`

### Integration role
The agent on **`as`** is the consolidator:
- fetch all host branches
- review/rebase/merge them into `feat/miadi-agent-runtime-250`
- resolve conflicts there
- push the consolidated branch upstream

This is the preferred strategy because it avoids multiple hosts pushing directly to the same active branch.

## Git discipline for this branch

### Commit discipline
Always reference the related GitHub issue in commits.

Format:
- subject contains `#<number>`
- and/or body contains `Ref: jgwill/Miadi#<number>`

No commit should land without issue traceability.

When unrelated work is already staged, never run a bare `git commit -m ...`.
Use a path-limited commit for the exact files that belong together:

```bash
git commit AGENTS.md CLAUDE.md GEMINI.md .github/copilot-instructions.md -m "docs(agents): align instructions with miadi-agent runtime #250"
```

If one of those paths is a new untracked file, stage only that file first. Do
not use `git add .` in a dirty worktree.

### Agent accountability
Agents are accountable for preserving user work. Before any git operation that
can hide, move, rewrite, or discard changes, run `git status --short` and
classify staged tracked changes, unstaged tracked changes, untracked files, and
conflict states.

Do not chain `git stash`, `cherry-pick`, `reset`, `pull`, `rebase`, or `push`
without checking status between each step. If a command changes the index,
verify that staged work is still staged and unrelated unstaged work is still
present.

Never clean, delete, restore, or overwrite untracked files unless the user
explicitly names those files and asks for that operation. Issue `#258` is the
model for sync safety: untracked files alone are not a destructive condition.

When recovering lost staged work, inspect before acting:
- `git stash list --date=local`
- `git reflog --date=local`
- `git fsck --unreachable --no-reflogs`

### Practical sync discipline
On host branches:
1. work on the host-specific branch
2. commit locally with issue reference
3. push that host branch
4. let `as` consolidate into `feat/miadi-agent-runtime-250`

Avoid doing parallel work from multiple hosts directly on `feat/miadi-agent-runtime-250`.

### Fetch config
Normal fetch config should include all branches:

```bash
git config remote.origin.fetch '+refs/heads/*:refs/remotes/origin/*'
```

## CI signal (known red checks)

`main` and every open PR show two red checks that are **not** merge blockers:

- **Vercel** deploy check (external Vercel app) — fails because CI and agents
  lack access to the maintainer's Vercel account, not because of a code defect.
- the github-actions **`build`** job of the GitHub-managed
  **`pages-build-deployment`** workflow — fails as a Pages/account-access
  artifact, not a code defect.

There is **no branch protection** on `main`
(`gh api repos/jgwill/Miadi/branches/main/protection` returns 404), so these
reds never block a merge. Do not treat them as merge blockers or as evidence a
change is broken. Judge correctness from package-level build/test instead:

```bash
cd packages/<pkg> && npm test
```

## What to avoid
- do not collapse runtime code into random app folders
- do not full-import upstream runtime unless explicitly decided
- do not let adapter logic become the hidden runtime
- do not rename the runtime boundary too early
- do not treat old broad repo prose as more authoritative than the active rispecs and branch plans
- do not treat `.github/copilot-instructions.md`, `GEMINI.md`, or old nested agent files as more current than `AGENTS.md` plus this file

## Dispatch discipline (coordinator seats in this repo)

Agents in this repo coordinate herds. Spawning is the **last** step, never the first.

Before writing any mission brief or launching any lane, run all four and read the output:

```bash
herdr workspace list && herdr pane list     # already a workspace for this topic?
tmux ls; sudo -n -u gmusic tmux ls          # every user on the box, not just yours
ls /tmp/*<topic>*                           # deliverables already written?
herdr agent read <pane> --source recent --lines 120   # on EVERY match
```

- An `idle` or `done` pane is **not spare capacity** — it is finished work nobody collected, or an agent stopped mid-task holding a question for Guillaume. Dispatching over it destroys the first result and asks the human the same thing twice.
- **Never write a fact into a brief you did not verify in the same turn.** Every commit hash, path, branch, and divergence count must come from command output you just read. `git cat-file -t <hash>` before you cite a hash. Writing "context already verified" above an unverified claim is the failure mode: the receiving agent cannot tell an invented hash from a real one, acts on it, and writes the fiction forward as provenance.
- Note the two chronicle paths below — `/srv/miadi/episodes/miadi-chronicle` is the vessel. A workspace checkout elsewhere is **not** it, and citing the wrong one produces a brief that is wrong in every commit it names.
- If a lane already exists: `herdr agent send <pane> "<msg>"` then `herdr pane send-keys <pane> Enter`. Duplicate lanes are a coordination defect, not extra coverage.

*(Forged from the ep250 misfire — a coordinator in this seat dispatched a scout at work five lanes had already finished, under a brief with a fabricated commit hash and the wrong repo.)*

## Data roots (do not conflate)

- `MIADI_CHRONICLE_ROOT=/srv/miadi/episodes/miadi-chronicle` — episode ledger;
  episodes are born and live here (`.env` defines it; global definition planned).
- `CONDUCTOR_SESSION_ROOT=/src/_sessiondata` — conductor receipts only (board
  snapshots, `_conductor_*.jsonl`). The ep141 herd receipts live in
  `/src/_sessiondata/ep141/`; that path is not an episode.
- `MIADI_CHRONICLE_MW_URL=http://127.0.0.1:8040` — the chronicle medicine wheel
  (ilex, over the gmtermux ssh tunnel). `MW_API_URL` defaults to it.

**Never write episode nodes to `.mw/store/*.jsonl` in this repo.** That jsonl
provider catches writes from any process that inherited no `MW_API_URL`, and the
`MW_*` entries in `.env` describe the unrelated `mw-miadi` docker container, not
a write target. If `git diff .mw/store/nodes.jsonl` shows a `chronicle:*` node,
that is a misrouted write: re-POST it to `$MIADI_CHRONICLE_MW_URL/api/nodes`,
then revert the file — and check what the rewrite silently dropped.

Relate episodes, artefacts, and issues with the `inquiry-weave` CLI
(`status` / `relate` / `register` / `lineage`), never by hand-editing yaml. See
`AGENTS.md` → *The chronicle medicine wheel* for the full rule.

## EURY / QMD inquiry discipline

EURY-backed inquiry is part of the Miadi-Agent capability direction. Use it for
runtime, orchestration, multi-host, and cross-instance context when local files
do not answer the question.

Preferred low-memory command:

```bash
QMD_LIMIT=4 ./scripts/whispering_inquiry.sh search "query terms" --line-numbers
```

Use `query` only when remote model capacity is available. If EURY reports VRAM
or context allocation failures, fall back to `search` rather than retrying heavy
LLM modes. `scripts/remote_qmd_query_eury.sh` remains available as the older
wrapper.

For instruction or runtime-boundary updates, formulate several explicit
inquiries and report the useful findings. If the user asks for EURY grounding,
ten focused inquiries is the minimum bar.

## Current practical reading order

When unsure, read in this order:
1. `AGENTS.md`
2. `CLAUDE.md`
3. `.hermes/plans/2026-04-25_141822-miadi-runtime-fork-session-brief-updated.md`
4. `rispecs/miadi-code/miadi-agent/SPEC.md`
5. `rispecs/miadi-code/miadi-agent/contracts/`
6. `rispecs/hermes-agent-runtime/00-hermes-agent-runtime-master.spec.md`
7. `rispecs/miadi-code/miadi-agent/a2a/SPEC.md` *(historical / cautionary, not assumed working)*

## Short status

This repo contains old material. For this branch, treat the **runtime rispecs + branch plans** as the active source of truth.

----

## `BRANCHES.md`                   
* Contains branches for adequate navigation during this major refactoring
