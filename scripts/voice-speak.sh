#!/usr/bin/env bash
# Publish a voice message WITH its return address.
#
# Why this exists. `24a3c49b` (2026-07-29) gave every voice message a return
# address, and `ReturnAddress.tsx` draws the whole cockpit from it — the reach,
# the attestation, and the link to `/voice/<id>` where the Send button lives.
# But `app/api/voice/publish/route.ts:45` reads `origin` from the REQUEST BODY
# and never derives it, so a publisher that omits the field silently ships a
# card with no way home. `ReturnAddress.tsx:182` is one line:
#
#     if (!origin) return null;
#
# and a card that renders nothing is indistinguishable from a broken feature.
#
# On 2026-07-31 the seat published three voices with the documented curl in
# `TUSHELL-SESSIONS.md`, which carried no origin. William opened the portal,
# saw a stump where the cockpit belonged, and reasonably concluded a branch had
# been lost. Nothing had been lost. The recipe was three days older than the
# feature and no helper existed to close the interval. This is that helper.
#
# Usage:
#   scripts/voice-speak.sh <persona> "text …"            # reads pane from $TMUX_PANE
#   scripts/voice-speak.sh --print <persona> "text …"    # show the payload, send nothing
#
# The address is MEASURED, never assumed: `tmux display-message` is asked in the
# same invocation that sends. A pane id copied from another message would be
# worse than none — it would point a reply at somebody else's terminal.

set -euo pipefail

PORTAL="${MIADI_PORTAL:-http://127.0.0.1:3335}"
DRY=0
if [ "${1:-}" = "--print" ]; then DRY=1; shift; fi

PERSONA="${1:?usage: voice-speak.sh [--print] <persona> \"text\"}"
TEXT="${2:?usage: voice-speak.sh [--print] <persona> \"text\"}"

# ── the return address, measured ─────────────────────────────────────────
# `session` is the durable handle; a pane id is session-scoped and dies with
# the session, which is why both are recorded and only the session is trusted
# to survive. See packages/voice/src/origin.ts.
if [ -z "${TMUX:-}" ]; then
  echo "voice-speak: not inside tmux — refusing to invent a return address." >&2
  echo "  A voice published without one cannot be answered. Run this from the" >&2
  echo "  pane you want replies to reach, or publish deliberately without it." >&2
  exit 2
fi

SESSION="$(tmux display-message -p '#{session_name}')"
PANE="${TMUX_PANE:-$(tmux display-message -p '#{pane_id}')}"
CWD="$(pwd)"
NOW="$(date -u +%Y-%m-%dT%H:%M:%SZ)"
WHO="$(id -un)"
HOST="$(hostname -s)"

PAYLOAD="$(SESSION="$SESSION" PANE="$PANE" CWD="$CWD" NOW="$NOW" \
           WHO="$WHO" HOST="$HOST" PERSONA="$PERSONA" TEXT="$TEXT" \
python3 -c '
import json, os
print(json.dumps({
  "persona": os.environ["PERSONA"],
  "lang": "en",
  "source": "agent",
  "project_path": os.environ["CWD"],
  "text": os.environ["TEXT"],
  "origin": {
    "schemaVersion": 1,
    "user": os.environ["WHO"],
    "host": os.environ["HOST"],
    "target": {
      "multiplexer": "tmux",
      "session": os.environ["SESSION"],
      "pane": os.environ["PANE"],
    },
    "cwd": os.environ["CWD"],
    "muxUser": os.environ["WHO"],
    "observedAt": os.environ["NOW"],
    "serverHost": os.environ["HOST"],
    "serverUser": os.environ["WHO"],
    "reach": "steerable",
    # Honest word. The pane is what this process reports about itself; nothing
    # on the receiving side has verified it. MINO.md §9: never let a check
    # upgrade a claim it has not earned.
    "attested": "self-declared",
  },
}))')"

if [ "$DRY" = "1" ]; then printf '%s\n' "$PAYLOAD"; exit 0; fi

RESP="$(curl -s -X POST "$PORTAL/api/voice/publish" \
        -H 'Content-Type: application/json' -d "$PAYLOAD")"

# Confirm the address survived the trip. Publishing "successfully" without an
# origin is the exact failure this script exists to prevent, so it is checked
# rather than assumed.
printf '%s' "$RESP" | python3 -c '
import json, sys
try:
    m = json.load(sys.stdin).get("message", {})
except Exception:
    print("voice-speak: unreadable response:", sys.stdin.read()[:200]); raise SystemExit(1)
mid = m.get("id", "?")
if m.get("origin"):
    t = m["origin"].get("target", {})
    print(f"spoke: {mid[:8]}  answerable at {t.get('"'"'session'"'"')}:{t.get('"'"'pane'"'"')}")
else:
    print(f"voice-speak: PUBLISHED WITHOUT AN ORIGIN ({mid[:8]}) — that card has no way home.")
    raise SystemExit(1)
'
