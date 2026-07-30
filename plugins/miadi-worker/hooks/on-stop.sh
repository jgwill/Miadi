#!/usr/bin/env bash
#
# on-stop.sh — the bell, and the receipt, in one hook.
#
# THE WHOLE IDEA, in William's words (2026-07-30):
#   "if there's a new agent created … we can identify and we can register that
#    worker. And therefore if he has its own inbox, could the platform — when he
#    receives something in his inbox — [have it] steered inside of his
#    multiplexer, instead of having these complex instructions of 'you have to
#    look at your inbox'?"
#
# WHY THIS IS NOT A KEYSTROKE. A Stop hook may answer `{"decision":"block",
# "reason":"…"}`, and the client then continues the agent with `reason` as its
# input. So mail is handed to the worker IN-PROCESS at its own turn boundary:
# no terminal write, no pane targeting, no control-character surface, no chance of
# landing in a pane that now belongs to somebody else. Every defect this repo
# fixed on 2026-07-29 — a `\n` that defeated submit:false, a TAB that survived the
# first fix, a fallback that typed into whatever pane had focus — was a property of
# delivery-by-keyboard. This is delivery without a keyboard.
#
# SELF-SUFFICIENT, BY INSTRUCTION. William: "we don't use any data from the
# global. Our plugin would add all hooks needed when loading it." So this reads
# nothing from ~/.claude/settings.json and nothing from /a/src/scripts/claude_hooks.
# If the platform did not hand a worker this plugin, the platform learns nothing
# about it — and that silence is a declared state, not an oversight.
#
# FAILS OPEN, ALWAYS. A hook that can wedge a worker is worse than no hook. Every
# error path here ends in `approve`: an unreachable platform, a missing token, a
# malformed reply, a timeout. The worker stops normally and the platform simply
# does not hear about it.
#
# Input: the Stop hook payload on stdin.
# Output: one JSON object on stdout.

set -uo pipefail

BELL_PROTOCOL="MIADI-BELL/1"
PLATFORM="${MIADI_PLATFORM_URL:-http://localhost:3335}"
# Identity comes from the environment the spawner set, never from this script's
# guesswork. Absent identity means "not a registered worker" and we stay silent.
WORKER_ID="${MIADI_WORKER_ID:-}"
WORKER_LAYER="${MIADI_WORKER_LAYER:-agent}"
TOKEN="${MIADI_WORKER_TOKEN:-}"
CURL_TIMEOUT="${MIADI_BELL_TIMEOUT:-5}"

# Always emit exactly one decision, whatever happens after this point.
approve() {
  printf '%s\n' '{"decision":"approve","suppressOutput":true}'
  exit 0
}

payload="$(cat 2>/dev/null || true)"

# Not a platform-spawned worker: nothing to report to, nothing to fetch.
[ -n "$WORKER_ID" ] || approve

# `stop_hook_active` is true when this Stop was itself produced by a hook's block.
# Reading mail again here is how a worker ends up in a loop arguing with itself,
# so the bell rings once per genuine stop and never in answer to its own ring.
if command -v jq >/dev/null 2>&1 && [ -n "$payload" ]; then
  active="$(printf '%s' "$payload" | jq -r '.stop_hook_active // false' 2>/dev/null || echo false)"
  [ "$active" != "true" ] || approve
fi

auth=()
[ -n "$TOKEN" ] && auth=(-H "Authorization: Bearer ${TOKEN}")

# ── The receipt ──────────────────────────────────────────────────────────────
# Announce that this worker stopped. Best-effort and unconditional: the platform
# decides what a stop means, because a text classifier over final messages was
# measured at 83.3% unclassifiable and must not be built.
curl -s -o /dev/null --max-time "$CURL_TIMEOUT" -X POST \
  -H "Content-Type: application/json" "${auth[@]+"${auth[@]}"}" \
  --data-binary "$(printf '%s' "$payload" | jq -c --arg w "$WORKER_ID" --arg l "$WORKER_LAYER" \
      '{worker_id:$w, layer:$l, event:"stop", session_id:.session_id, cwd:.cwd, transcript_path:.transcript_path}' \
      2>/dev/null || printf '{"worker_id":"%s","layer":"%s","event":"stop"}' "$WORKER_ID" "$WORKER_LAYER")" \
  "${PLATFORM}/api/a2a/v2/worker-stopped" 2>/dev/null || true

# ── The bell ─────────────────────────────────────────────────────────────────
# Ask this worker's own inbox whether anything is waiting.
inbox="$(curl -s --max-time "$CURL_TIMEOUT" "${auth[@]+"${auth[@]}"}" \
  "${PLATFORM}/api/a2a/v2/inbox?moduleId=${WORKER_ID}&layer=${WORKER_LAYER}" 2>/dev/null || true)"

[ -n "$inbox" ] || approve
command -v jq >/dev/null 2>&1 || approve

count="$(printf '%s' "$inbox" | jq -r '.count // 0' 2>/dev/null || echo 0)"
case "$count" in ''|*[!0-9]*) approve ;; esac
[ "$count" -gt 0 ] || approve

# Hand over the mail. `reason` becomes the worker's next input, so it names the
# protocol, the count, and the ids — enough for the worker to fetch and ack each
# one with its own tools, and nothing that looks like a command.
reason="$(printf '%s' "$inbox" | jq -r --arg p "$BELL_PROTOCOL" --arg c "$count" '
  "\($p) — \($c) message(s) waiting in your inbox.\n" +
  "ids: " + ([.envelopes[]? | .messageId] | join(", ")) + "\n" +
  "Read each one, do the work it asks, then ack it. Do not stop until every id above is acked or you have a question that needs a human."
' 2>/dev/null || true)"

[ -n "$reason" ] || approve

printf '%s\n' "$(jq -nc --arg r "$reason" '{decision:"block", reason:$r}')"
exit 0
