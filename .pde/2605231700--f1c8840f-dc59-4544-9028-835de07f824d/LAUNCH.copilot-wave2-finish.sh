#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="/a/src/Miadi-18"
PDE_DIR="$REPO_ROOT/.pde/2605231700--f1c8840f-dc59-4544-9028-835de07f824d"
PROMPT_FILE="$PDE_DIR/prompt-wave2-finish.txt"
SHARE_FILE="$PDE_DIR/copilot-wave2-session.md"

cd "$REPO_ROOT"

exec copilot \
  --model claude-sonnet-4.6 \
  --effort xhigh \
  --agent rug-agentic-workflow:rug-orchestrator \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/rug-agentic-workflow \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-adversarial-review-kit \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/context-engineering \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/structured-autonomy \
  --add-dir "$REPO_ROOT" \
  --add-dir "$PDE_DIR" \
  --add-dir /workspace/repos/jgwill/miadi-orchestration-kit \
  --add-dir /workspace/repos/miadisabelle/mia-awesome-copilot \
  --add-dir /usr/local/src/mightyeagle \
  --share-gist \
  --share "$SHARE_FILE" \
  --name miadi-issue-354-plan-insight-wave2-finish \
  -p "$(cat "$PROMPT_FILE")" \
  --allow-all-tools \
  --no-ask-user \
  --no-color
