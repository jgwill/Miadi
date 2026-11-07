#!/bin/bash
# .github-hooks/lib/pull-checked-out.sh
# Sourced by .github-hooks/push. Updates the checked-out branch of the current
# directory from origin, run as GIT_USER, after the caller has fetched.
#
#   1. The branch has no commits of its own: fast-forward.
#   2. The branch has diverged: rebase its commits onto origin.
#   3. Git refuses either one: report the skip. Nothing has changed.
#
# Uncommitted changes never stop an attempt. Git refuses by itself, before it
# touches a file, when a local change overlaps what is coming in or an untracked
# file is in the way. There is no reset --hard, clean or stash here.
#
# The rebase runs in a throwaway worktree because this checkout is shared with
# live sessions. A rebase here would refuse a dirty tree, and --autostash would
# take their uncommitted files away for its length and unstage what they staged.
# A conflict stays in the throwaway worktree, and the checkout moves in one step.

_pull_git() { sudo -u "$GIT_USER" git "$@"; }

_pull_skip() {
  echo "⚠️ $1; skipping auto-update to avoid overwriting work"
}

pull_checked_out() {
  local branch="$1"
  local upstream="origin/$1"
  local old new tmp

  if _pull_git merge-base --is-ancestor "$upstream" HEAD; then
    echo "✅ Repository already has everything on $upstream"
    return 0
  fi

  if _pull_git merge-base --is-ancestor HEAD "$upstream"; then
    if _pull_git merge --ff-only "$upstream"; then
      echo "✅ Repository updated successfully"
    else
      _pull_skip "Fast-forward refused"
    fi
    return 0
  fi

  echo "ⓘ '$branch' has diverged from $upstream; trying a rebase"
  old=$(_pull_git rev-parse HEAD)
  tmp="/tmp/miadi-push-rebase-$$"
  if ! _pull_git worktree add --quiet --detach "$tmp" "$old"; then
    _pull_skip "Could not prepare the rebase"
    return 0
  fi

  new=""
  if _pull_git -C "$tmp" rebase --rebase-merges "$upstream"; then
    new=$(_pull_git -C "$tmp" rev-parse HEAD)
  fi
  _pull_git worktree remove --force "$tmp"

  if [ -z "$new" ]; then
    _pull_skip "Rebase did not apply cleanly"
  elif [ "$(_pull_git rev-parse HEAD)" != "$old" ]; then
    # Someone committed while the rebase ran. The next push tries again.
    _pull_skip "'$branch' moved during the rebase"
  elif _pull_git switch -C "$branch" "$new"; then
    # switch refuses when a local change overlaps, and during a merge in progress.
    echo "✅ Repository updated successfully (rebased local commits onto $upstream)"
  else
    _pull_skip "Rebased result refused"
  fi
  return 0
}
