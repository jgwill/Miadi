#!/usr/bin/env bash
# scripts/start-mino-session.sh
#
# Print the primer for 🌿 Mino-Bimaadizi-Daa with today's names already resolved,
# so no branch name, date, or path is typed from memory on a morning when the
# human is holding a phone rather than a keyboard.
#
# Written as a script rather than a remembered incantation: a clipped `cd` or a
# mistyped branch runs the ritual against the wrong tree without saying so.
#
#   scripts/start-mino-session.sh            # print the primer
#   scripts/start-mino-session.sh --status   # print the seat's live state only
#   scripts/start-mino-session.sh --both     # state, then primer
#
# Ref: rispecs/mino-session-ritual/SPEC.md · jgwill/Miadi#549

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
BASE_URL="${MIADI_BASE_URL:-http://127.0.0.1:3335}"
SESSION="${STC_SESSION:-stcbot}"
BRANCH_STEM="feat/stc-read-path-and-store-mention"

TODAY_ISO="$(date +%Y-%m-%d)"
TODAY_STAMP="$(date +%y%m%d)"
TODAY_BRANCH="${BRANCH_STEM}-${TODAY_STAMP}"

# Yesterday's branch is whichever dated branch is newest and is NOT today's —
# derived from the refs themselves, so a skipped day or a weekend does not
# silently point the ritual at a branch that never existed.
previous_branch() {
  git -C "$REPO_ROOT" for-each-ref --sort=-committerdate \
      --format='%(refname:short)' refs/heads refs/remotes/origin 2>/dev/null \
    | sed 's#^origin/##' \
    | grep -E "^${BRANCH_STEM}-[0-9]{6}$" \
    | grep -v -x "$TODAY_BRANCH" \
    | head -1
}

day_file() {
  ls -1 "$REPO_ROOT"/docs/days/*.md 2>/dev/null \
    | grep -E '/[0-9]{4}-[0-9]{2}-[0-9]{2}\.md$' \
    | sort | tail -1
}

print_status() {
  local prev day pane
  prev="$(previous_branch)"
  day="$(day_file)"

  echo "🌿 Mino-Bimaadizi-Daa — seat state, $(date -Iseconds)"
  echo "   repo            $REPO_ROOT"
  echo "   current branch  $(git -C "$REPO_ROOT" rev-parse --abbrev-ref HEAD 2>/dev/null || echo '?')"
  echo "   today's branch  $TODAY_BRANCH"
  echo "   previous branch ${prev:-'(none found — check refs before merging)'}"
  echo "   last day file   ${day:-'(none — docs/days/ is empty)'}"

  if command -v tmux >/dev/null && tmux has-session -t "$SESSION" 2>/dev/null; then
    pane="$(tmux list-panes -s -t "$SESSION" \
            -F '#{pane_id} #{pane_active} #{pane_current_command}' 2>/dev/null \
          | awk '$3=="claude"{if($2=="1"){print $1; exit} if(!f){f=$1}} END{if(f&&!p)print f}')"
    echo "   tmux $SESSION     alive · agent pane ${pane:-'(no claude pane — a steer would hit whatever has focus)'}"
  else
    echo "   tmux $SESSION     NOT RUNNING — steers will be refused"
  fi

  if curl -fsS -o /dev/null -m 5 "$BASE_URL/api/stc/steer" 2>/dev/null; then
    echo "   portal          $BASE_URL up"
    curl -fsS -m 5 "$BASE_URL/api/stc/steer" 2>/dev/null \
      | sed -n 's/.*"paneResolved":\([a-z]*\).*/   paneResolved    \1/p'
  else
    echo "   portal          $BASE_URL DOWN — rebuild gate cannot be checked"
  fi
  echo
}

print_primer() {
  local prev day
  prev="$(previous_branch)"
  day="$(day_file)"

  echo "───── paste everything below into the ${SESSION} pane ─────"
  echo
  sed -e "s#<yymmdd>#${TODAY_STAMP}#g" \
      -e "s#<YYYY-MM-DD>#${TODAY_ISO}#g" \
      -e "s#<yesterdays-branch>#${prev:-<yesterdays-branch>}#g" \
      "$SCRIPT_DIR/mino-session-primer.md"
  echo
  echo "TODAY, RESOLVED FOR YOU:"
  echo "  yesterday's branch  ${prev:-'(none found — resolve by hand before merging)'}"
  echo "  today's branch      ${TODAY_BRANCH}"
  echo "  last day file       ${day:-'(none)'}"
  echo "  day file to write   docs/days/${TODAY_ISO}.md"
  echo
  echo "Begin with EAST and stop after the read-back."
}

case "${1:-}" in
  --status) print_status ;;
  --both)   print_status; print_primer ;;
  -h|--help)
    sed -n '3,16p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//'
    ;;
  *) print_primer ;;
esac
