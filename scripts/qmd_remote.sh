#!/usr/bin/env bash

# ORIGINAL is at : /home/mia/workspace/scripts/remote_qmd_query_eury.sh
#
set -euo pipefail

REMOTE_HOST="${REMOTE_HOST:-mia@eury}"
REMOTE_WORKSPACE="${REMOTE_WORKSPACE:-/home/mia/workspace}"
REMOTE_QMD_REPO="${REMOTE_QMD_REPO:-$REMOTE_WORKSPACE/repos/miadisabelle/mia-qmd}"
REMOTE_BUN="${REMOTE_BUN:-/home/mia/.bun/bin/bun}"
QMD_MODE="${QMD_MODE:-search}"
COLLECTIONS="${COLLECTIONS:-wikis-md,GUILLAUME-md,iaip-artefacts-md,miadi-md,llms-txt}"

if [ $# -lt 1 ]; then
  echo "Usage: $0 \"query text\"" >&2
  echo "Env overrides: REMOTE_HOST, REMOTE_WORKSPACE, REMOTE_QMD_REPO, REMOTE_BUN, QMD_MODE, COLLECTIONS" >&2
  exit 64
fi

QUERY="$1"

ssh -o BatchMode=yes "$REMOTE_HOST" "
  set -euo pipefail
  cd '$REMOTE_QMD_REPO'
  if [ ! -x '$REMOTE_BUN' ]; then
    echo 'bun not found at $REMOTE_BUN' >&2
    exit 127
  fi
  printf 'remote_host=%s\n' \"\$(hostname -f 2>/dev/null || hostname)\"
  printf 'mode=%s\n' '$QMD_MODE'
  printf 'collections=%s\n' '$COLLECTIONS'
  cmd=( '$REMOTE_BUN' src/cli/qmd.ts '$QMD_MODE' \"$QUERY\" )
  IFS=, read -r -a cols <<< '$COLLECTIONS'
  for col in \"\${cols[@]}\"; do
    cmd+=( -c \"\$col\" )
  done
  \"\${cmd[@]}\"
"
