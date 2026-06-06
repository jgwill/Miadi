#!/bin/bash
# Local dry-run for the @stckin webhook hook.
# Usage: ./scripts/test-stckin-hook.sh [payload-file]

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
HOOK_PATH="$REPO_ROOT/.github-hooks/stckin"
PAYLOAD_FILE="${1:-$REPO_ROOT/.github-hooks/tests/fixtures/stckin-mention.json}"

if [ ! -x "$HOOK_PATH" ]; then
  echo "Hook is missing or not executable: $HOOK_PATH" >&2
  exit 1
fi

if [ ! -f "$PAYLOAD_FILE" ]; then
  echo "Payload file not found: $PAYLOAD_FILE" >&2
  exit 1
fi

export WEBHOOK_EVENT_TYPE="issue_comment"
export WEBHOOK_EVENT_ID="test:stckin:$(date +%s)"
export WEBHOOK_STRUCTURED_KEY="Workspace.jgwill.Miadi:stckin.$(date +%y%m%d%H%M%S)"
export WEBHOOK_REPOSITORY="jgwill/Miadi"
export WEBHOOK_TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)"
export WEBHOOK_SENDER="copilot-wave2"
export WEBHOOK_ACTION="created"

echo "🧪 Running @stckin dry-run with $PAYLOAD_FILE"
cat "$PAYLOAD_FILE" | "$HOOK_PATH"
