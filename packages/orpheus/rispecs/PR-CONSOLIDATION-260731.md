# ava8 upstream contribution — consolidation report (2026-07-31)

Session housekeeping after bringing `upstream/main` (jgwill/Miadi) forward twice
in one sitting. Recorded here because the mistakes made along the way are the
useful part.

## What happened

1. Merged `upstream/main` into local `main` twice (81cdad34, then 68 more
   commits to 6d5799ba), each time hitting a `pnpm-lock.yaml` conflict.
2. Asked to open an upstream PR for the local-only `ava8` package family (12
   commits, `@miadi/ava8-core`/`-abcjs`/`-react`/umbrella), I rebased that
   chain onto `upstream/main` and opened jgwill/Miadi#577 from a fork branch
   — **without first surveying existing branches/worktrees/PRs**, the exact
   failure mode this ecosystem's dispatch-discipline guidance warns against.
3. A `git worktree list` run immediately after surfaced
   `/a/ws/jgwill/Miadi/packaging-ava8-as-miadi-package`, tracking
   `upstream/feat/packaging-ava8-as-miadi-package` — already open as
   jgwill/Miadi#560, same author, same 12 commits, opened 2026-07-26. #577 was
   a duplicate.

## The lockfile bug

Both conflict resolutions (the two `main` merges, and the first #577 rebase)
followed the same path: let `git` textually 3-way-merge `pnpm-lock.yaml`
across a large divergence, then run `pnpm install --lockfile-only` on the
result. The merged YAML carried a duplicate mapping key, so pnpm logged
`[WARN] Ignoring broken lockfile` and fell back to a **full fresh resolution**
— re-pinning every root dependency specified as `latest`/`*` (root
`package.json` has 55 of them) to whatever the registry currently serves.
That's what produced ~900 lines of unrelated version churn (`@aws-sdk/*`,
`@asamuzakjp/*`, etc.) alongside the four new ava8 packages, and is exactly
the "needs a decision" churn jgwill/Miadi#560 had already flagged on
2026-07-26 without a clean fix.

Fix: during conflict resolution, take the valid side's lockfile first
(`git checkout --ours pnpm-lock.yaml` mid-rebase — "ours" is the base being
rebased onto) *before* running `pnpm install --lockfile-only`, so pnpm starts
from a parseable lockfile and only resolves the genuinely new specifiers.
Cut incidental churn from ~891 to ~287 non-ava8 package-identity lines
(residual drift comes from real transitive shifts — `jsdom`'s `@asamuzakjp/*`
tree — not spurious re-pins). Applied to both `main` (amended commit
e15b2dc7) and the PR branch.

## Outcome

- **jgwill/Miadi#560** — updated in place (`feat/packaging-ava8-as-miadi-package`
  force-pushed to the rebased, corrected tip), now `MERGEABLE`/`CLEAN`. All 97
  ava8 package tests pass on the rebased commits.
- **jgwill/Miadi#577** — closed as duplicate, comment points to #560.
- Local worktree `/a/ws/jgwill/Miadi/packaging-ava8-as-miadi-package` reset to
  match the updated branch; the fork-side scratch branch and worktree used to
  build #577 were deleted.
- `origin/main` (miadisabelle/mightyeagle) fast-forwarded to `e15b2dc7`,
  carrying both upstream merges with the corrected lockfile.

## Lesson

Survey (`herdr workspace list`, `git worktree list`, `gh pr list --search`)
*before* opening a branch/PR for anything that already looks like standing
work — not after. This time the check ran one command too late.

Ref: jgwill/Miadi#467, jgwill/Miadi#560
