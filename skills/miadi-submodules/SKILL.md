---
name: miadi-submodules
description: Maintain jgwill/Miadi's git submodules and the forks the factory runs - take upstream work, keep our commits, move the pins, and write back what was learned. Load BEFORE updating a submodule pointer, .gitmodules or a runtime/*.miadi-pin file, syncing one of our forks with its upstream, deciding where a change of ours to someone else's code should live, or when a person says "pull the submodules", "upgrade the pointers" or "bring upstream into our fork". Self-evolving - every run updates this file.
---

# Submodules and the forks we run

## The principle

The factory runs other people's work, sometimes with changes of its own.
Upstream work keeps coming in, and our commits stay. Each change of ours has one
of three states, and someone can name which:

| state | meaning |
|---|---|
| offered | a pull request is open upstream. We keep carrying it until a release holds it |
| kept | it stays inside our boundary, on purpose |
| retired | upstream covers it. We stop carrying it |

Where to put a change, the first row that works:

1. **Beside the code.** An adapter or overlay outside the upstream tree
   (`runtime/hermes-plugins/miadi`, `runtime/swarmclaw-miadi`).
2. **A patch on a release**, applied at package build (`miadi-tmux`).
3. **A branch in our fork**, merged with upstream (`mia-plannotator-tui`).

A submodule that points straight at upstream never receives commits of ours.

What we hand to others is an exact commit, recorded, and built into a package
from that record.

## Scope

`.gitmodules` of this checkout lists the submodules. Work in those paths. Another
clone of the same repository elsewhere on disk is not the submodule: do not
search for one, read one or change one. Ask GitHub about a fork (`gh api`).

## The submodules

| path | points at | commits of ours | pin record |
|---|---|---|---|
| `llms` | jgwill/llms-txt | it is our repository | gitlink |
| `runtime/hermes-agent` | NousResearch/hermes-agent | none here. Our fork miadisabelle/hermes-agent keeps branch `fix/termux-uvloop-build-failure` | `runtime/hermes-agent.miadi-pin` |
| `runtime/swarmclaw` | swarmclawai/swarmclaw | none. Our changes are in `runtime/swarmclaw-miadi` | gitlink |
| `runtime/plannotator-tui` | miadisabelle/mia-plannotator-tui | on fork `main` | `runtime/plannotator-tui.miadi-pin` |

All but `llms` are `update = none`: `git submodule update` leaves them as they
are. Move them with `git -C <path>`.

## 1. Survey before changing anything

From the repository root:

```bash
git status --short
git submodule status
for s in $(git config -f .gitmodules --get-regexp 'path$' | awk '{print $2}'); do
  echo "== $s  pinned $(git ls-tree HEAD "$s" | awk '{print substr($3,1,9)}')"
  git -C "$s" status --short
  git -C "$s" stash list
  git -C "$s" worktree list
  git -C "$s" fetch -q origin main
  echo "commits here that origin/main lacks: $(git -C "$s" rev-list --count origin/main..HEAD)"
  echo "commits on origin/main to take:      $(git -C "$s" rev-list --count HEAD..origin/main)"
done
```

For a fork, ask what is ours and what is waiting, branch by branch:

```bash
gh api repos/<fork>/branches --jq '.[].name'
gh api repos/<upstream>/compare/main...<fork-owner>:<repo>:<branch> --jq '{ahead_by,behind_by,commits:[.commits[].commit.message|split("\n")[0]]}'
gh pr list -R <upstream> --author <fork-owner> --state all
```

Stop and keep the work first when a submodule is dirty, holds a stash, or has a
commit no remote holds: push it to a branch of ours before moving the checkout.

## 2. Move each one

Do merges and builds in a temporary `git worktree`, outside the checkout.

**llms**

```bash
git -C llms checkout --detach origin/main
```

**runtime/hermes-agent** (pin a release tag, so the survey still counts commits on `main` afterwards)

```bash
git -C runtime/hermes-agent fetch origin --tags
gh api repos/NousResearch/hermes-agent/releases/latest --jq .tag_name
git -C runtime/hermes-agent merge-base --is-ancestor HEAD <tag> && git -C runtime/hermes-agent checkout --detach <tag>
gh repo sync miadisabelle/hermes-agent --source NousResearch/hermes-agent --branch main
```

`gh repo sync` fast-forwards. Never add `--force`. Run the four-point checklist in
`rispecs/hermes-agent-runtime/01-submodule-fork-policy.spec.md` at the new tag,
and load `runtime/hermes-plugins/miadi` into it. A failed point keeps the old pin,
with the reason in the pin file. The pin does not move the daemons on eury or Ilex.

**runtime/swarmclaw**

```bash
git -C runtime/swarmclaw checkout main && git -C runtime/swarmclaw merge --ff-only origin/main
```

**runtime/plannotator-tui** (our fork)

`jgwill/gaia` `linux_migration/11-plannotator-fork-sync.sh` does merge, build,
verify and push. By hand, from the same steps:

1. In a worktree on `origin/main`, `git merge upstream/main`. Merge, never rebase.
   A conflict between our commit and upstream is decided by reading both.
2. `GIT_CONFIG_GLOBAL=/dev/null cargo test --workspace --locked --ignore-rust-version`
3. Check what `@miadi/tide` and `tan` call, with the built binary: `--blocks`,
   `--annotate` (with `--occurrence`), `--annotate-block`, `--export`, `last`, the
   `PLANNOTATOR_TUI_AUTHOR*` variables, delivery by
   `packages/tide/scripts/plannotator-tmux-review.sh` into a pane of a private
   tmux server (`unset TMUX`, own `TMUX_TMPDIR`), and the screen opening and quitting.
4. Push to the fork's `main` by its SSH URL, then
   `git -C runtime/plannotator-tui fetch origin && git -C runtime/plannotator-tui merge --ff-only origin/main`.

## 3. Record and finish

- Write each `*.miadi-pin` in the same commit as its gitlink.
- Commit those paths by name, with the issue (jgwill/Miadi#1107 or the work's own), and push.
- A moved `plannotator-tui` pin is finished when `miadi-tide` is built from it,
  tested, published and installed: kit `packages/miadi/deb/AGENTS.md`,
  "Finishing is publishing". On gaia, then restart `tide-runtime.service` and read
  `tide doctor --require-daemon` (`skills/miadi-factory-delivery`).
  `/usr/share/miadi-tide/SOURCE` names the commit.
- Check: `git submodule status` shows no `+`, and each pin equals its gitlink.

## Forks that are not submodules

The same principle holds. Their record is where the build reads them:

| work | ours is | record |
|---|---|---|
| tmux | patches on a release | kit `packages/miadi/deb/prep/patches/` |
| miadisabelle/deepdiver | fork `main` | kit `packages/miadi/deb/prep/miadi-deepdiver.lock.json` |
| miadisabelle/mia-honcho | branch `deploy/eury-8133` | that branch, `deploy/eury.md` |
| miadisabelle/gmtermux | fork `main` | the fork |

Before one of these becomes a submodule, survey it as above, then add its row.

## Keep this skill alive

The run that changes a submodule or a fork also changes this file, in the same
commit:

- correct a table or a command that no longer matches what you saw
- add a dated line under "What bites" for what surprised you
- remove a line that stopped being true

When nothing needed changing, say "miadi-submodules unchanged" in the commit body.

## What bites

- 2026-11-27 · A fork submodule's `origin` is https and cannot push here. Push to the `git@github.com:` URL.
- 2026-11-27 · Push only `main` to the plannotator fork. Its `release.yml` runs on `v*` tags, and a push to `main` runs checks on three systems.
- 2026-11-27 · plannotator-tui 0.12.1 asks Rust 1.96. It builds on 1.95 with `--ignore-rust-version`, as the package build does.
- 2026-11-27 · With `core.autocrlf=input` in git config, one plannotator CRLF test fails on upstream too.
- 2026-11-27 · The `row` column of `--blocks` changes between versions. `@miadi/tide` reads order and preview only.
- 2026-11-27 · hermes v0.23.4 needs Python 3.14 and a recent `uv` (0.13.10 worked): `uv sync --frozen --python 3.14 --extra messaging --group dev`.
- 2026-11-27 · hermes test files fail when many share one process. Run one file per `pytest` call, as `scripts/run_tests.sh` does.
- 2026-11-27 · Fetch `main` and tags only in `runtime/hermes-agent`. A plain `fetch origin` pulls every upstream branch and runs for many minutes.
- 2026-11-27 · The hermes plugin API is in `hermes_cli/plugins_context.py`.
- 2026-11-27 · Pin files had drifted from their gitlinks since August 2026.
- 2026-11-27 · Before building `miadi-tide`, read `git log <commit in SOURCE>..HEAD -- packages/tide packages/tide-contract runtime/tide-runtime scripts/ops/tide-store-prune.sh`: the package ships those too. The build compiles the annotator and takes about 11 minutes.
