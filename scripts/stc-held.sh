#!/bin/bash
# scripts/stc-held.sh
# Read the steers held for the stcbot seat while the fire was banked, and mark
# them done after the work.
#
# A webhook event steers the seat only while the fire in the forge is lit
# (Forge:Open = 1). While it is banked, the prompt the seat would have received
# is held (lib/stc/held-steers.ts) instead of being lost. Lighting the fire does
# not deliver them: the seat reads them when a person asks it to.
#
# Usage:
#   scripts/stc-held.sh list             one line per held steer, oldest first, and the fire's state
#   scripts/stc-held.sh show <id>        the full prompt of one held steer, as it would have been typed
#   scripts/stc-held.sh next             the full prompt of the oldest held steer
#   scripts/stc-held.sh done <id>...     mark those done after their work (removes them)
#   scripts/stc-held.sh done all         mark every held steer done
#   scripts/stc-held.sh json             the raw API answer
#
# Ref: jgwill/Miadi#747

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
BASE_URL="${MIADI_BASE_URL:-http://127.0.0.1:3335}"

# The writer token reads and writes. Resolved as scripts/stc-triage-key.sh does:
# environment first, then the repo .env, then /src/_env.sh.
TOKEN="${MIADI_API_TOKEN_WRITER:-}"
if [ -z "$TOKEN" ] && [ -f "$REPO_ROOT/.env" ]; then
  TOKEN=$(grep -E '^MIADI_API_TOKEN_WRITER=' "$REPO_ROOT/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
fi
if [ -z "$TOKEN" ] && [ -f /src/_env.sh ]; then
  # shellcheck disable=SC1091
  TOKEN=$( . /src/_env.sh 2>/dev/null; printf '%s' "${MIADI_API_TOKEN_WRITER:-} " | tr -d ' ' )
fi
if [ -z "$TOKEN" ]; then
  echo "no MIADI_API_TOKEN_WRITER available — export it, or add it to $REPO_ROOT/.env" >&2
  exit 1
fi

call() { # method [body]
  local resp code
  if [ "$1" = "GET" ]; then
    resp=$(curl -s -m 15 -w $'\n%{http_code}' "$BASE_URL/api/stc/held" -H "Authorization: Bearer $TOKEN" 2>&1)
  else
    resp=$(curl -s -m 15 -w $'\n%{http_code}' -X POST "$BASE_URL/api/stc/held" \
      -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" -d "$2" 2>&1)
  fi
  code=$(printf '%s' "$resp" | tail -1)
  resp=$(printf '%s' "$resp" | sed '$d')
  if [ "$code" != "200" ]; then
    echo "❌ /api/stc/held answered http $code" >&2
    printf '%s\n' "$resp" >&2
    exit 1
  fi
  printf '%s' "$resp"
}

CMD="${1:-list}"
shift || true

case "$CMD" in
  list)
    call GET | jq -r '
      "fire: \(if .fireLit then "lit — webhook events steer the seat" else "banked — webhook events are held here" end)",
      "held: \(.count)",
      (.held[] | "  \(.id)  \(.heldAt)  @\(.bot)  \(.repository) \(.subject)\(if .title then " \"" + .title + "\"" else "" end)\(if .author then " · by " + .author else "" end)")'
    ;;
  show|next)
    call GET | jq -r --arg id "${1:-}" --arg cmd "$CMD" '
      (if $cmd == "next" then .held[0] else (.held[] | select(.id == $id)) end) as $h
      | if $h == null then "nothing held\(if $cmd == "show" then " under " + $id else "" end)" | halt_error(1)
        else "\($h.id) · held \($h.heldAt) · triage key \($h.triageKey)\(if $h.chartId then " · chart " + $h.chartId else "" end)\n\n\($h.prompt)" end'
    ;;
  done)
    [ $# -gt 0 ] || { echo "usage: $0 done <id>...|all" >&2; exit 2; }
    if [ "$1" = "all" ]; then BODY='{"done":"all"}'
    else BODY=$(jq -n '{done: $ARGS.positional}' --args "$@"); fi
    call POST "$BODY" | jq -r '"marked done: \(.count)", (.done[] | "  \(.id)  @\(.bot)  \(.repository) \(.subject)")'
    ;;
  json)
    call GET
    echo
    ;;
  *)
    sed -n '/^# Usage:/,/^# Ref:/p' "$0" | sed 's/^# \{0,1\}//' >&2
    exit 2
    ;;
esac
