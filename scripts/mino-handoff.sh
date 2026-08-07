#!/usr/bin/env bash
# mino-handoff.sh — the torch, generated not remembered (MINO.md §13)
# A successor verifies this document instead of reconstructing it.
# Exit code 1 when anything demands closing before new work begins.
set -u

REPOS=(/a/src/Miadi /home/mia/workspace)
NEEDS_CLOSING=0

for r in "${REPOS[@]}"; do
  echo "=== $r ==="
  git -C "$r" fetch origin main -q 2>/dev/null
  branch=$(git -C "$r" branch --show-current)
  echo "branch: $branch"
  echo "behind/ahead origin/main: $(git -C "$r" rev-list --left-right --count origin/main...HEAD 2>/dev/null | tr '\t' '/')"

  del=$(git -C "$r" ls-files --deleted)
  if [ -n "$del" ]; then
    echo "UNSTAGED DELETIONS (restore or explain before anything else):"
    echo "$del" | sed 's/^/  /'
    NEEDS_CLOSING=1
  else
    echo "deletions: none"
  fi

  echo "modified (tracked):"
  git -C "$r" status --porcelain=v1 | grep -v '^??' | head -20 | sed 's/^/  /'

  echo "last commit: $(git -C "$r" log -1 --format='%h %ad %s' --date=short)"

  unpushed=$(git -C "$r" log --oneline '@{u}..HEAD' 2>/dev/null | wc -l)
  echo "unpushed commits: ${unpushed}"
  [ "${unpushed:-0}" -gt 0 ] && NEEDS_CLOSING=1
  echo
done

echo "=== PR state of the Miadi day branch ==="
day_branch=$(git -C /a/src/Miadi branch --show-current)
pr=$(gh pr list --repo jgwill/Miadi --head "$day_branch" --state all --json number,state,title --jq '.[] | "#\(.number) \(.state) \(.title)"' 2>/dev/null)
if [ -n "$pr" ]; then
  echo "$pr"
else
  echo "no PR for $day_branch"
  # A freshly cut branch with no commits yet is fine; commits without a PR are not.
  ahead=$(git -C /a/src/Miadi rev-list --count origin/main..HEAD 2>/dev/null || echo 0)
  [ "$ahead" -gt 0 ] && NEEDS_CLOSING=1
fi

echo
echo "=== deletion watch (last 5 alerts) ==="
tail -5 /home/mia/workspace/.mino/deletion-watch.log 2>/dev/null || echo "no alerts logged"

echo
if [ "$NEEDS_CLOSING" -eq 1 ]; then
  echo "VERDICT: yesterday is not closed. Closing it IS task one (MINO.md §13)."
  exit 1
fi
echo "VERDICT: clean torch. New work may begin."
