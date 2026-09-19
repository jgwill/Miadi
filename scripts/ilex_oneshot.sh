#!/bin/bash
# scripts/ilex_oneshot.sh — call the Yaupon hermes-agent on Ilex over
# Tailscale SSH and receipt the exchange into a conductor session (ep141).
#
# Usage: ilex_oneshot.sh "<prompt>" [session_id]
#   session_id defaults to ep141; events land in _conductor_agent.jsonl
#   with a shared correlationId across the request and result (or miss).
#
# Amendment A5: retry with backoff; a missed call is appended as a clear
# conductor event, never a silent hang.
#
# Ref: jgwill/Miadi#493 · miadisabelle/gmtermux#26

set -u
PROMPT="${1:?usage: ilex_oneshot.sh \"<prompt>\" [session_id]}"
SESSION_ID="${2:-ep141}"
# Ilex by its tailnet name, so whatever address it holds is the one used. The
# fixed 100.119.147.78 has been offline since 2026-08.
ILEX_HOST="${ILEX_HOST:-ilex.tail3b11eb.ts.net}"
ILEX_PORT="${ILEX_PORT:-8022}"
RETRIES="${ILEX_RETRIES:-3}"
PLUGIN_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/../runtime/hermes-plugins/miadi" && pwd)"
CORRELATION_ID="ilex-$(date +%s)-$$"

append_event() { # kind message [detail-json]
  python3 - "$1" "$2" "${3:-null}" << EOF
import json, sys
sys.path.insert(0, "$PLUGIN_DIR")
import miadi_client as mc
kind, message, detail = sys.argv[1], sys.argv[2], json.loads(sys.argv[3])
r = mc.event_append("$SESSION_ID", kind, message, detail=detail,
                    agent_id="yaupon", correlation_id="$CORRELATION_ID")
print("event:", r.get("appended", r.get("error")))
EOF
}

append_event "builder_started_task" \
  "MightyEagle → Yaupon oneshot dispatched over tailscale ($ILEX_HOST:$ILEX_PORT)" \
  "{\"prompt_preview\": $(printf '%s' "$PROMPT" | head -c 160 | python3 -c 'import json,sys; print(json.dumps(sys.stdin.read()))')}"

ATTEMPT=0 DELAY=5 RESULT="" EXIT_CODE=1
while [ "$ATTEMPT" -lt "$RETRIES" ]; do
  ATTEMPT=$((ATTEMPT + 1))
  RESULT=$(ssh -p "$ILEX_PORT" -o BatchMode=yes -o ConnectTimeout=10 "$ILEX_HOST" \
    "hermes -z $(printf '%q' "$PROMPT")" 2>&1)
  EXIT_CODE=$?
  [ "$EXIT_CODE" -eq 0 ] && break
  echo "attempt $ATTEMPT/$RETRIES failed (exit $EXIT_CODE) — retrying in ${DELAY}s" >&2
  sleep "$DELAY"; DELAY=$((DELAY * 2))
done

if [ "$EXIT_CODE" -eq 0 ]; then
  append_event "builder_completed_task" \
    "Yaupon answered (attempt $ATTEMPT/$RETRIES)" \
    "$(printf '%s' "$RESULT" | tail -c 400 | python3 -c 'import json,sys; print(json.dumps({"result_tail": sys.stdin.read()}))')"
  printf '%s\n' "$RESULT"
else
  append_event "builder_failed_task" \
    "Yaupon unreachable after $RETRIES attempts — the phone may be asleep; a missed call is a receipt, not a silence" \
    "$(printf '%s' "$RESULT" | tail -c 300 | python3 -c 'import json,sys; print(json.dumps({"last_error": sys.stdin.read()}))')"
  printf '%s\n' "$RESULT" >&2
  exit "$EXIT_CODE"
fi
