#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$SCRIPT_DIR/../.." && pwd)"
PREP_ROOT="$SCRIPT_DIR"
CURRENT_PDE_ROOT="$REPO_ROOT/.pde/2604291809--e9a2db94-ca37-43d5-a52d-dc29d8db40c2"
PRIOR_PDE_ROOT="$REPO_ROOT/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120"

ORCH_KIT_ROOT="/workspace/repos/jgwill/miadi-orchestration-kit"
STCKIN_KIT="$ORCH_KIT_ROOT/copilot/stckin-orchestration-kit"
ADVERSARIAL_KIT="$ORCH_KIT_ROOT/copilot/miadi-adversarial-review-kit"
TESTING_AUTOMATION_KIT="/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/testing-automation"
FRONTEND_WEB_DEV_KIT="/workspace/repos/miadisabelle/mia-awesome-copilot/plugins/frontend-web-dev"
AWESOME_COPILOT_ROOT="/workspace/repos/miadisabelle/mia-awesome-copilot"
DOUBLECHECK_KIT="$AWESOME_COPILOT_ROOT/plugins/doublecheck"
STARTER_PROMPT_FILE="$PREP_ROOT/starter-prompt.txt"

required_paths=(
  "$REPO_ROOT"
  "$PREP_ROOT/context-pack.md"
  "$PREP_ROOT/session-notes.md"
  "$CURRENT_PDE_ROOT"
  "$PRIOR_PDE_ROOT"
  "$ORCH_KIT_ROOT"
  "$STCKIN_KIT"
  "$ADVERSARIAL_KIT"
  "$TESTING_AUTOMATION_KIT"
  "$FRONTEND_WEB_DEV_KIT"
  "$AWESOME_COPILOT_ROOT"
  "$DOUBLECHECK_KIT"
  "$STARTER_PROMPT_FILE"
)

for path in "${required_paths[@]}"; do
  if [[ ! -e "$path" ]]; then
    echo "Missing required path: $path" >&2
    exit 1
  fi
done

cat <<EOF
Launching an interactive Copilot review session.
Assume the Miadi dev server is already running at http://localhost:3335 for browser checks.

Read first:
  - $PREP_ROOT/session-notes.md
  - $PREP_ROOT/context-pack.md
  - $REPO_ROOT/CLAUDE.md
  - $REPO_ROOT/README.md
  - $REPO_ROOT/ROADMAP.md
  - $REPO_ROOT/.github/copilot-instructions.md
  - $REPO_ROOT/stories/multiverse_3act_2512012121/episodes/.github/copilot-instructions.md

Context roots already added:
  - $REPO_ROOT
  - $PREP_ROOT
  - $CURRENT_PDE_ROOT
  - $PRIOR_PDE_ROOT
  - $ORCH_KIT_ROOT
  - $AWESOME_COPILOT_ROOT

Plugin dirs loaded:
  - $ADVERSARIAL_KIT
  - $STCKIN_KIT
  - $TESTING_AUTOMATION_KIT
  - $FRONTEND_WEB_DEV_KIT

Recommended companion docs:
  - $ORCH_KIT_ROOT/copilot/session-charter-template.md
  - $ORCH_KIT_ROOT/copilot/miadi-adversarial-review-kit/README.md
  - $ORCH_KIT_ROOT/copilot/stckin-orchestration-kit/README.md
  - $AWESOME_COPILOT_ROOT/plugins/testing-automation/README.md
  - $AWESOME_COPILOT_ROOT/plugins/frontend-web-dev/README.md
  - $AWESOME_COPILOT_ROOT/plugins/doublecheck/README.md
  - $STARTER_PROMPT_FILE

Launch prompt:
  Loaded from $STARTER_PROMPT_FILE
EOF

exec copilot \
  --model gpt-5.4 \
  --reasoning-effort high \
  --plugin-dir "$ADVERSARIAL_KIT" \
  --plugin-dir "$STCKIN_KIT" \
  --plugin-dir "$TESTING_AUTOMATION_KIT" \
  --plugin-dir "$FRONTEND_WEB_DEV_KIT" \
  --plugin-dir "$DOUBLECHECK_KIT" \
  -p "$(cat "$STARTER_PROMPT_FILE")" \
  --add-dir "$REPO_ROOT" \
  --add-dir "$PREP_ROOT" \
  --add-dir "$CURRENT_PDE_ROOT" \
  --add-dir "$PRIOR_PDE_ROOT" \
  --add-dir "$ORCH_KIT_ROOT" \
  --add-dir "$AWESOME_COPILOT_ROOT" \
  --name "miadi-improvement-review"
