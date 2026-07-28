#!/usr/bin/env bash
# scripts/stc-outstanding.sh
#
# What did the seat leave unfinished?
#
# Triage writes into three places and none of them was ever swept:
#   stc:triage:*        what a seat decided
#   .stc/drafts/*.md    text drafted for a human to send — an obligation
#   .stc/briefs/*.md    work handed to a lane — an obligation with an owner
#
# A draft nobody sent and a lane nobody finished both disappear quietly. This
# reads all three and says which are still owed, so the morning does not have to
# remember. Read at EAST; see rispecs/mino-session-ritual/SPEC.md §S1.
#
#   scripts/stc-outstanding.sh           # the report
#   scripts/stc-outstanding.sh --quiet   # only what is outstanding, for a prompt
#
# Ref: jgwill/Miadi#549

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
BASE_URL="${MIADI_BASE_URL:-http://127.0.0.1:3335}"
QUIET=0
[ "${1:-}" = "--quiet" ] && QUIET=1

say() { [ "$QUIET" = "1" ] || echo "$@"; }

ENTRIES=$(curl -fsS -m 25 "$BASE_URL/api/stc/triage?limit=200" 2>/dev/null | jq -c '.entries // []')
if [ -z "$ENTRIES" ]; then
  echo "⚠  cannot read $BASE_URL/api/stc/triage — is the portal up?" >&2
  ENTRIES='[]'
fi

# Keys ending :done are receipts. A key is resolved when its :done sibling exists.
DONE_KEYS=$(printf '%s' "$ENTRIES" | jq -r '.[].key | select(endswith(":done"))' | sed 's/:done$//')
is_done() { printf '%s\n' "$DONE_KEYS" | grep -qx "$1"; }

# Live herdr lanes, so a delegation can be told from an orphan.
LANES=""
if command -v herdr >/dev/null 2>&1; then
  LANES=$(herdr workspace list 2>/dev/null | jq -r '.result.workspaces[]?.label' 2>/dev/null)
fi
lane_alive() { [ -n "$LANES" ] && printf '%s\n' "$LANES" | grep -qx "$1"; }

waiting=0; inflight=0; orphaned=0; unsent=0

say ""
say "🌿 What the seat still owes — $(date -Iseconds)"
say "   source: $BASE_URL/api/stc/triage · $REPO_ROOT/.stc"
say ""

# ── waiting on a human ────────────────────────────────────────────────
WAIT=$(printf '%s' "$ENTRIES" | jq -c '.[] | select((.value.execute // "") == "human")')
while IFS= read -r e; do
  [ -z "$e" ] && continue
  k=$(printf '%s' "$e" | jq -r .key)
  is_done "$k" && continue
  waiting=$((waiting+1))
  [ "$waiting" = 1 ] && { say "── WAITING ON A HUMAN ──"; }
  say "  $k"
  say "     $(printf '%s' "$e" | jq -r '.value.waiting_on // .value.next_step // "—"' | cut -c1-96)"
done <<< "$WAIT"
[ "$waiting" -gt 0 ] && say ""

# ── delegated ─────────────────────────────────────────────────────────
DEL=$(printf '%s' "$ENTRIES" | jq -c '.[] | select((.value.execute // "") == "delegate")')
while IFS= read -r e; do
  [ -z "$e" ] && continue
  k=$(printf '%s' "$e" | jq -r .key)
  is_done "$k" && continue
  ws=$(printf '%s' "$e" | jq -r '.value.workspace // ""')
  label=$(printf '%s' "$ws" | awk '{print $2}')
  [ -z "$label" ] && label="$ws"
  if [ -n "$label" ] && lane_alive "$label"; then
    inflight=$((inflight+1))
    [ "$inflight" = 1 ] && say "── IN FLIGHT ──"
    say "  $k  →  $ws"
  else
    orphaned=$((orphaned+1))
    [ "$orphaned" = 1 ] && say "── ORPHANED — delegated, lane gone, no receipt ──"
    say "  $k  →  ${ws:-(no lane recorded)}"
    say "     $(printf '%s' "$e" | jq -r '.value.next_step // "—"' | cut -c1-96)"
  fi
done <<< "$DEL"
{ [ "$inflight" -gt 0 ] || [ "$orphaned" -gt 0 ]; } && say ""

# ── drafts nobody sent ────────────────────────────────────────────────
# A draft is text a human was meant to send. Nothing marks it sent, so it is
# reported until the file is moved to .stc/drafts/sent/ or deleted. That is
# deliberate: an unsent draft should nag.
if [ -d "$REPO_ROOT/.stc/drafts" ]; then
  while IFS= read -r f; do
    [ -z "$f" ] && continue
    unsent=$((unsent+1))
    [ "$unsent" = 1 ] && say "── DRAFTED, NOT SENT ──  (move to .stc/drafts/sent/ once sent)"
    say "  $(basename "$f")"
    say "     $(grep -m1 -E '^\*\*Title:|^## |^# ' "$f" 2>/dev/null | sed 's/^[#* ]*//;s/\*\*//g' | cut -c1-92)"
  done <<< "$(find "$REPO_ROOT/.stc/drafts" -maxdepth 1 -name '*.md' 2>/dev/null | sort)"
  [ "$unsent" -gt 0 ] && say ""
fi

total=$((waiting + orphaned + unsent))
if [ "$total" = 0 ] && [ "$inflight" = 0 ]; then
  say "Nothing outstanding."
else
  echo "outstanding: ${waiting} waiting on you · ${orphaned} orphaned · ${unsent} unsent drafts · ${inflight} in flight"
fi
