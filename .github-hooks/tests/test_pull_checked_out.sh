#!/usr/bin/env bash
# test_pull_checked_out.sh
# The three outcomes of the push hook's update, run through sudo as GIT_USER the
# way the hook runs them, in throwaway repositories.
#
# Run: bash .github-hooks/tests/test_pull_checked_out.sh
# Exit 0 = all assertions passed.

set -uo pipefail
umask 000

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
GIT_USER="${GIT_USER:-jgi}"
# shellcheck source=../lib/pull-checked-out.sh
source "$SCRIPT_DIR/../lib/pull-checked-out.sh"

ROOT=$(mktemp -d /tmp/pull-checked-out-test.XXXXXX)
chmod 777 "$ROOT"
trap 'rm -rf "$ROOT"' EXIT
export GIT_AUTHOR_NAME=local GIT_AUTHOR_EMAIL=local@test GIT_COMMITTER_NAME=local GIT_COMMITTER_EMAIL=local@test

PASS=0
FAIL=0
check() { if [ "$2" = "$3" ]; then echo "  ✅ $1"; PASS=$((PASS+1)); else echo "  ❌ $1: expected [$3], got [$2]"; FAIL=$((FAIL+1)); fi; }
has() { if grep -qF "$2" <<<"$3"; then echo "  ✅ $1"; PASS=$((PASS+1)); else echo "  ❌ $1: no [$2] in:"; echo "$3"; FAIL=$((FAIL+1)); fi; }
commit() { # commit <file> <content> <message>
  printf '%s\n' "$2" >"$1"; git add -- "$1"; git commit -qm "$3"
}
incoming() { # incoming <file> <content>: a commit lands on origin from another clone
  git -C "$OTHER" pull -q --ff-only
  ( cd "$OTHER" && commit "$1" "$2" "incoming $1" && git push -q origin main )
  sudo -u "$GIT_USER" git -C "$REPO" fetch -q origin
}
setup() { # a fresh origin, a clone that plays the shared checkout, a second clone
  local d="$ROOT/$1"; mkdir -p "$d"
  git init -q --bare -b main "$d/origin.git"
  git clone -q "$d/origin.git" "$d/seed" 2>/dev/null
  ( cd "$d/seed" && git checkout -qb main && commit a.txt a "seed a" && commit b.txt b "seed b" && commit c.txt c "seed c" && git push -q origin main )
  git clone -q "$d/origin.git" "$d/repo"; git clone -q "$d/origin.git" "$d/other"
  REPO="$d/repo"; OTHER="$d/other"; cd "$REPO"
}
run() { pull_checked_out main 2>&1; }

echo "▶ T1: clean and behind fast-forwards"
setup t1; incoming a.txt new
out=$(run); has "reports the update" "✅ Repository updated successfully" "$out"
check "file arrived" "$(cat a.txt)" new

echo "▶ T2: uncommitted changes elsewhere do not stop the pull (the reported bug)"
setup t2; incoming a.txt new
echo dirty >b.txt; echo untracked >u.txt; ino=$(stat -c %i b.txt)
out=$(run); has "reports the update" "✅ Repository updated successfully" "$out"
check "file arrived" "$(cat a.txt)" new
check "local change kept" "$(cat b.txt)" dirty
check "local file not rewritten" "$(stat -c %i b.txt)" "$ino"
check "untracked file kept" "$(cat u.txt)" untracked

echo "▶ T3: a local change on an incoming file skips and changes nothing"
setup t3; incoming a.txt new
echo dirty >a.txt; head=$(git rev-parse HEAD)
out=$(run); has "reports the skip" "skipping auto-update to avoid overwriting work" "$out"
check "HEAD unmoved" "$(git rev-parse HEAD)" "$head"
check "local change kept" "$(cat a.txt)" dirty

echo "▶ T4: an untracked file in the way skips and changes nothing"
setup t4; incoming new.txt incoming
echo mine >new.txt; head=$(git rev-parse HEAD)
out=$(run); has "reports the skip" "skipping auto-update to avoid overwriting work" "$out"
check "HEAD unmoved" "$(git rev-parse HEAD)" "$head"
check "untracked file kept" "$(cat new.txt)" mine

echo "▶ T5: diverged rebases, with staged, unstaged and untracked work in place"
setup t5; commit l.txt local "local work"; incoming a.txt new
echo staged >b.txt; git add b.txt; echo dirty >c.txt; echo untracked >u.txt; ino=$(stat -c %i c.txt)
out=$(run); has "reports the rebase" "rebased local commits" "$out"
check "origin is in history" "$(git merge-base --is-ancestor origin/main HEAD && echo yes)" yes
check "local commit on top" "$(git log -1 --format=%s)" "local work"
check "author kept" "$(git log -1 --format=%an)" local
check "still on main" "$(git rev-parse --abbrev-ref HEAD)" main
check "tracking kept" "$(git config branch.main.remote)" origin
check "staged stays staged" "$(git diff --cached --name-only)" b.txt
check "unstaged stays unstaged" "$(git diff --name-only)" c.txt
check "local file not rewritten" "$(stat -c %i c.txt)" "$ino"
check "untracked file kept" "$(cat u.txt)" untracked
check "nothing stashed" "$(git stash list | wc -l)" 0
check "no worktree left" "$(git worktree list | wc -l)" 1
git commit -qm "commit after the hook" -- b.txt; check "the checkout's owner can still commit" "$?" 0

echo "▶ T6: a rebase conflict skips and changes nothing"
setup t6; commit a.txt local "local a"; incoming a.txt new
echo dirty >b.txt; head=$(git rev-parse HEAD)
out=$(run); has "reports the skip" "skipping auto-update to avoid overwriting work" "$out"
check "HEAD unmoved" "$(git rev-parse HEAD)" "$head"
check "tree untouched" "$(cat a.txt)" local
check "local change kept" "$(cat b.txt)" dirty
check "no rebase left in progress" "$(git status | grep -c 'rebase in progress')" 0
check "no worktree left" "$(git worktree list | wc -l)" 1

echo "▶ T7: diverged with a local change on an incoming file skips and changes nothing"
setup t7; commit l.txt local "local work"; incoming a.txt new
echo dirty >a.txt; head=$(git rev-parse HEAD)
out=$(run); has "reports the skip" "skipping auto-update to avoid overwriting work" "$out"
check "HEAD unmoved" "$(git rev-parse HEAD)" "$head"
check "local change kept" "$(cat a.txt)" dirty

echo "▶ T8: a merge in progress is left alone"
setup t8; commit l.txt local "local work"; incoming a.txt new
git checkout -qb side HEAD~1; commit s.txt side "side"; git checkout -q main; git merge -q --no-ff --no-commit side
head=$(git rev-parse HEAD)
out=$(run); has "reports the skip" "skipping auto-update to avoid overwriting work" "$out"
check "HEAD unmoved" "$(git rev-parse HEAD)" "$head"
check "merge still in progress" "$(test -e .git/MERGE_HEAD && echo yes)" yes

echo "▶ T9: a local merge commit survives the rebase"
setup t9; git checkout -qb side; commit s.txt side "side"; git checkout -q main; commit l.txt local "local work"; git merge -q --no-ff -m "local merge" side
incoming a.txt new
out=$(run); has "reports the rebase" "rebased local commits" "$out"
check "merge commit kept" "$(git log -1 --format=%p | wc -w)" 2
check "origin is in history" "$(git merge-base --is-ancestor origin/main HEAD && echo yes)" yes

echo "▶ T10: a commit landing during the rebase is not lost"
setup t10; commit l.txt local "local work"; incoming a.txt new
# Another session commits in the checkout at the moment the rebase starts.
_pull_git() {
  [ "$1 ${3:-}" = "-C rebase" ] && git -C "$REPO" commit -q --allow-empty -m raced
  sudo -u "$GIT_USER" git "$@"
}
out=$(run); has "reports the skip" "moved during the rebase" "$out"
check "the raced commit stays on main" "$(git log -1 --format=%s)" raced
check "no worktree left" "$(git worktree list | wc -l)" 1
source "$SCRIPT_DIR/../lib/pull-checked-out.sh"

echo "▶ T11: nothing incoming is not a pull"
setup t11; commit l.txt local "local work"; head=$(git rev-parse HEAD)
out=$(run); has "reports up to date" "already has everything" "$out"
check "HEAD unmoved" "$(git rev-parse HEAD)" "$head"

echo ""
echo "passed $PASS, failed $FAIL"
[ "$FAIL" -eq 0 ]
