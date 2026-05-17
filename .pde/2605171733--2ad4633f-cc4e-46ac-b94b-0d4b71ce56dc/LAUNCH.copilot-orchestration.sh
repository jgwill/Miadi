#!/usr/bin/env bash
# Ref: jgwill/Miadi#334, jgwill/Miadi#265
set -euo pipefail

repo_root="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
navigator_root="$repo_root/runtime/hermes-navigator"

prompt=$(cat <<'EOF'
Survey tmux workspace scripting patterns for the current Miadi runtime effort.

Focus on:
- the referenced tmux workspace article
- Tmuxinator as a candidate versus a thin launcher or plain shell logic
- the Hermes Navigator runtime boundary and how it should support branch/workspace startup

Produce:
1. a concise summary of the article's approach,
2. a fit assessment against runtime/hermes-navigator,
3. the key ambiguities that still require human judgment,
4. a recommendation for what to do next.

Do not assume Tmuxinator is the answer; recommend the simplest reliable option that fits the branch.
EOF
)

copilot \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/stckin-orchestration-kit \
  --plugin-dir /workspace/repos/jgwill/miadi-orchestration-kit/copilot/miadi-promotion-context-kit \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/context-engineering \
  --plugin-dir /workspace/repos/miadisabelle/mia-awesome-copilot/plugins/technical-spike \
  --add-dir "$repo_root" \
  --add-dir "$navigator_root" \
  --resume c51ee7ec-de59-4ba1-bb2f-2858d2601af7

#  -p "$prompt"
