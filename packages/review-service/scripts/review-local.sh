#!/usr/bin/env bash
# review-local.sh — run a Miadi Review request against the review service running on THIS host.
#
# The hosted service (Vercel) stops a request after 60 seconds, and generating a review or a
# transcript of a long video (a screenwalk is an hour) takes minutes. This script starts the same app from
# packages/review-service/app on a local port, with its own .env.local (the same database and the
# same Gemini key), runs the skill's client against it, and stops the server it started.
# A review made this way is in the same database, so it is served by the hosted site too.
#
# Usage (any client command and its arguments):
#   scripts/review-local.sh create 'https://youtu.be/<id>'
#   scripts/review-local.sh create 'https://youtu.be/<id>' --transcript-file transcript.md
#   scripts/review-local.sh add-version <review-id>
#   scripts/review-local.sh transcript <review-id> --generate
#   scripts/review-local.sh add-version <review-id> --stored-transcript
#
# Environment:
#   MIADI_REVIEW_LOCAL_PORT     port for the local app (default 3399)
#   MIADI_REVIEW_LOCAL_TIMEOUT  client timeout in seconds (default 900)
#   MIADI_REVIEW_LOCAL_KEEP=1   leave the server running afterwards
set -uo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
APP="$HERE/app"
CLIENT="$HERE/skills/miadi-review/scripts/miadi_review.py"
PORT="${MIADI_REVIEW_LOCAL_PORT:-3399}"
TIMEOUT="${MIADI_REVIEW_LOCAL_TIMEOUT:-900}"
BASE="http://127.0.0.1:$PORT"
LOG="${TMPDIR:-/tmp}/miadi-review-local-$PORT.log"

[ $# -ge 1 ] || { sed -n '2,20p' "$0"; exit 2; }
[ -f "$APP/.env.local" ] || { echo "review-local: $APP/.env.local is missing (vercel env pull writes it)" >&2; exit 1; }
[ -d "$APP/node_modules/next" ] || { echo "review-local: run 'npm install' in $APP first" >&2; exit 1; }

started=""
if curl -s -o /dev/null -m 5 "$BASE/"; then
  echo "review-local: using the server already on $BASE"
else
  echo "review-local: starting the review app on $BASE (log: $LOG)"
  # Its own session and process group, so the stop below reaches next dev and every child it spawns.
  ( cd "$APP" && exec setsid npx next dev -p "$PORT" -H 127.0.0.1 ) >"$LOG" 2>&1 &
  started=$!
  for _ in $(seq 1 90); do
    curl -s -o /dev/null -m 5 "$BASE/" && break
    kill -0 "$started" 2>/dev/null || { echo "review-local: the app exited; see $LOG" >&2; exit 1; }
    sleep 2
  done
  curl -s -o /dev/null -m 5 "$BASE/" || { echo "review-local: the app did not answer on $BASE; see $LOG" >&2; kill "$started" 2>/dev/null; exit 1; }
fi

# The client reads MIADI_REVIEW_TOKEN from the app's own .env.local, so this host and the app agree.
MIADI_REVIEW_ENV_FILE="${MIADI_REVIEW_ENV_FILE:-$APP/.env.local}" \
  python3 "$CLIENT" --base-url "$BASE" --timeout "$TIMEOUT" "$@"
status=$?

if [ -n "$started" ] && [ "${MIADI_REVIEW_LOCAL_KEEP:-}" != "1" ]; then
  kill -- "-$started" 2>/dev/null || kill "$started" 2>/dev/null
  for _ in $(seq 1 10); do curl -s -o /dev/null -m 2 "$BASE/" || break; sleep 1; done
  echo "review-local: stopped the app on $BASE"
fi
exit $status
