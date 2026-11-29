#!/usr/bin/env bash
# Merge upstream (jgwill/Miadi) main into our main and push it to origin.
# Tracked local edits are autostashed around the merge: the stcbots dispatch
# log is written all day, so the worktree is rarely clean. Conflicting hunks
# take upstream's side. A conflict git cannot settle that way (modify/delete,
# rename) stops the run with the merge left in progress.
set -euo pipefail

die() { echo "upstream-merge: $*" >&2; exit 1; }

cd "$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel)"

git rev-parse -q --verify MERGE_HEAD >/dev/null \
  && die "a merge is already in progress: resolve and 'git commit --no-edit', or 'git merge --abort'"

git switch main || die "could not switch to main"
git fetch upstream main || die "fetch from upstream failed"

if ! git merge --no-edit --autostash -X theirs \
    -m "merge: receive upstream main into fork #630" upstream/main; then
  echo "upstream-merge: conflicts:" >&2
  git diff --name-only --diff-filter=U | sed 's/^/  /' >&2
  die "resolve them, 'git add' each, 'git commit --no-edit' (local edits come back on commit), then re-run to push"
fi

git push origin main || die "push to origin failed"
echo "upstream-merge: main at $(git rev-parse --short HEAD), pushed to origin"
