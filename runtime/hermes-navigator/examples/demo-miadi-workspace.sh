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

mkdir -p "$HNAVIG_HOME"
cat > "$HNAVIG_HOME/universes.yml" <<EOF
universes:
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
universes_config: $HNAVIG_HOME/universes.yml
session_db: $HNAVIG_HOME/sessions.db
context_log: $HNAVIG_HOME/context/log.ndjson
EOF

echo "HNAVIG_HOME=$HNAVIG_HOME"
echo "Repo root: $repo_root"

echo
echo "== detect =="
python -m hermes_navigator.cli detect --cwd "$repo_root" --format json
echo
echo
echo "== ecf observe =="
python -m hermes_navigator.cli ecf observe --format json | python3 -c 'import json,sys; payload=json.load(sys.stdin); print(json.dumps({"window_count": len(payload), "sample": payload[:5]}, indent=2))'

echo

echo "== context snapshot =="
python - <<'PY'
from hermes_navigator.config import load_config
from hermes_navigator.context_engine import ContextEngine
from hermes_navigator.universe_detector import UniverseDetector

cfg = load_config()
engine = ContextEngine(
    detector=UniverseDetector(cfg.universes_config_path),
    store_path=cfg.context_log_path.parent,
)
snapshot = engine.take_snapshot()
print(f"seeded snapshot {snapshot.snapshot_id} with {len(snapshot.terminals)} terminals")
PY
python -m hermes_navigator.cli context --format json

echo

echo "== scene activate =="
python -m hermes_navigator.cli scene activate "$repo_root" --issue "$issue_ref" --format json

echo
echo "== scene list =="
python -m hermes_navigator.cli scene list --format json

echo
echo "== snapshot + resume =="
repo_name=$(basename "$repo_root")
python -m hermes_navigator.cli scene snapshot "$repo_name" --format json
python -m hermes_navigator.cli scene resume "$repo_name" --format json

echo
echo "Demo state left in: $HNAVIG_HOME"
