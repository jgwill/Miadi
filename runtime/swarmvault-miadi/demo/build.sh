#!/usr/bin/env bash
# Build (or refresh) the SwarmVault demo vault from demo/sources.txt.
# Usage: demo/build.sh [vault-dir]    (default: runtime/swarmvault-miadi/test-it)
# Re-running is safe: unchanged sources are skipped by swarmvault ingest.
set -euo pipefail

here="$(cd "$(dirname "$0")" && pwd)"
vault="${1:-$here/../test-it}"

export MIADI_INQUIRY_DIR="${MIADI_INQUIRY_DIR:-/a/src/IAIP/prototypes/artefacts}"
export MIADI_CHRONICLE_ROOT="${MIADI_CHRONICLE_ROOT:-/srv/miadi/episodes/miadi-chronicle}"
export MIADI_WIKIS_DIR="${MIADI_WIKIS_DIR:-/workspace/wikis}"

mkdir -p "$vault"
cd "$vault"
[ -f swarmvault.config.json ] || swarmvault init

missing=0
while IFS= read -r line; do
  case "$line" in ''|\#*) continue ;; esac
  src="$(eval echo "$line")"
  if [ ! -e "$src" ]; then
    echo "MISSING $src" >&2
    missing=$((missing + 1))
    continue
  fi
  if [ -d "$src" ]; then
    echo "ingest dir  $src"
    swarmvault ingest "$src" --no-guide \
      --include '**/*.md' '**/*.yaml' \
      --exclude '**/.pde/**' '**/node_modules/**' \
      --max-files 40
  else
    echo "ingest file $src"
    swarmvault ingest "$src" --no-guide
  fi
done < "$here/sources.txt"

swarmvault compile
echo "done: vault=$vault missing=$missing"
echo "candidates staged for review: $(swarmvault candidate list | grep -c ':' || true)"
