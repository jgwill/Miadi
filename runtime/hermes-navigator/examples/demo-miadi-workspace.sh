#!/usr/bin/env bash
# Ref: jgwill/Miadi#250
set -euo pipefail

if [ $# -lt 1 ]; then
  echo "usage: $0 /path/to/repo [issue-ref]" >&2
  exit 64
fi

repo_root=$(cd "$1" && pwd)
issue_ref=${2:-jgwill/Miadi#250}
state_root=${HNAVIG_HOME:-$(mktemp -d)}
export HNAVIG_HOME="$state_root"
TIDE_CMD=${TIDE_CMD:-$(command -v tide || true)}
if [ -z "$TIDE_CMD" ]; then
  TIDE_CMD="python -m hermes_navigator.cli"
fi

mkdir -p "$HNAVIG_HOME"
cat > "$HNAVIG_HOME/domains.yml" <<EOF
domains:
  - name: miadi
    aliases: [main, mia]
    roots:
      - $repo_root
    remotes:
      - "github.com/jgwill/Miadi"
    tmux_pattern: "miadi-*"
EOF

cat > "$HNAVIG_HOME/config.yml" <<EOF
mode: observer
domains_config: $HNAVIG_HOME/domains.yml
session_db: $HNAVIG_HOME/sessions.db
context_log: $HNAVIG_HOME/context/log.ndjson
EOF

echo "HNAVIG_HOME=$HNAVIG_HOME"
echo "TIDE_CMD=$TIDE_CMD"
echo "Repo root: $repo_root"

echo
echo "== detect =="
$TIDE_CMD detect --cwd "$repo_root" --format json
echo

echo "== ecf observe =="
$TIDE_CMD ecf observe --format json | python3 -c 'import json,sys; payload=json.load(sys.stdin); print(json.dumps({"window_count": len(payload), "sample": payload[:5]}, indent=2))'

echo

echo "== scene activate =="
$TIDE_CMD scene activate "$repo_root" --issue "$issue_ref" --format json

echo
echo "== scene list =="
$TIDE_CMD scene list --format json

echo
echo "== snapshot + resume =="
repo_name=$(basename "$repo_root")
$TIDE_CMD scene snapshot "$repo_name" --format json
echo "== context =="
$TIDE_CMD context --format json
$TIDE_CMD scene resume "$repo_name" --format json

echo
echo "Demo state left in: $HNAVIG_HOME"
