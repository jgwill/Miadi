#!/usr/bin/env bash

# Inspect / operate a Honcho deployment via honcho-cli, locally or over SSH.
# Mirrors scripts/qmd_remote.sh for the Honcho memory service.
#
# Usage:
#   ./scripts/honcho_remote.sh doctor
#   ./scripts/honcho_remote.sh peer list
#   ./scripts/honcho_remote.sh peer chat mia-recursive-architect "what do you remember?"
#
# Env overrides: HONCHO_REMOTE_HOST (unset → run locally), HONCHO_REMOTE_CLI,
#                HONCHO_URL, HONCHO_WORKSPACE_ID
set -euo pipefail

HONCHO_REMOTE_HOST="${HONCHO_REMOTE_HOST:-}"
HONCHO_REMOTE_CLI="${HONCHO_REMOTE_CLI:-honcho}"
HONCHO_URL="${HONCHO_URL:-http://localhost:8133}"
HONCHO_WORKSPACE_ID="${HONCHO_WORKSPACE_ID:-miadi}"

if [ $# -lt 1 ]; then
  echo "Usage: $0 <honcho-cli args...>  e.g. '$0 doctor', '$0 peer list'" >&2
  echo "Env overrides: HONCHO_REMOTE_HOST, HONCHO_REMOTE_CLI, HONCHO_URL, HONCHO_WORKSPACE_ID" >&2
  exit 64
fi

if [ -z "$HONCHO_REMOTE_HOST" ]; then
  HONCHO_URL="$HONCHO_URL" HONCHO_WORKSPACE_ID="$HONCHO_WORKSPACE_ID" "$HONCHO_REMOTE_CLI" "$@"
else
  ssh -o BatchMode=yes "$HONCHO_REMOTE_HOST" "
    set -euo pipefail
    printf 'remote_host=%s\n' \"\$(hostname -f 2>/dev/null || hostname)\"
    HONCHO_URL='$HONCHO_URL' HONCHO_WORKSPACE_ID='$HONCHO_WORKSPACE_ID' '$HONCHO_REMOTE_CLI' $*
  "
fi
