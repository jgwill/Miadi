#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="/a/src/Miadi-18"
PROMPT_FILE="$SCRIPT_DIR/prompt-wave1.txt"
SESSION_SHARE="$SCRIPT_DIR/copilot-wave1-session.md"

cd "$REPO_ROOT"

copilot \
  --model claude-sonnet-4.6 \
  --effort xhigh \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/context-engineering \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/structured-autonomy \
  --add-dir "$REPO_ROOT" \
  --add-dir "$SCRIPT_DIR" \
  --share "$SESSION_SHARE" \
  --name "miadi-issue-354-plan-insight-wave1" \
  -p "$(cat "$PROMPT_FILE")" \
  --allow-all-tools \
  --no-ask-user \
  --no-color
