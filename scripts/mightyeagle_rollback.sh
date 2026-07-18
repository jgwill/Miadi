#!/bin/bash
# scripts/mightyeagle_rollback.sh — one-command off-switch for the
# MightyEagle hermes-agent deployment on eury (ep141 amendment A6).
#
# Reversible by design: nothing here deletes state, code, or config.
#   1. stops + disables the hermes-gateway user service (unit file kept)
#   2. unlinks the miadi plugin from ~/.hermes/plugins (repo source kept)
#   3. de-executables .github-hooks/handlers/mightyeagle_dispatch.sh —
#      the /agent and actionnable wirings both gate on [ -x ], so this
#      silences webhook dispatch without touching git history
#
# Re-arm with: scripts/mightyeagle_rollback.sh --rearm
#
# Ref: jgwill/Miadi#493

set -u
REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
DISPATCH="$REPO_ROOT/.github-hooks/handlers/mightyeagle_dispatch.sh"
PLUGIN_LINK="$HOME/.hermes/plugins/miadi"

if [ "${1:-}" = "--rearm" ]; then
  ln -sfn "$REPO_ROOT/runtime/hermes-plugins/miadi" "$PLUGIN_LINK"
  chmod +x "$DISPATCH"
  systemctl --user enable --now hermes-gateway
  echo "🦅 MightyEagle re-armed: gateway enabled, plugin linked, dispatch executable."
  exit 0
fi

systemctl --user disable --now hermes-gateway 2>/dev/null && \
  echo "gateway: stopped + disabled" || echo "gateway: was not running"
if [ -L "$PLUGIN_LINK" ]; then
  rm "$PLUGIN_LINK" && echo "plugin: symlink removed (source kept in repo)"
else
  echo "plugin: no symlink at $PLUGIN_LINK"
fi
if [ -x "$DISPATCH" ]; then
  chmod -x "$DISPATCH" && echo "dispatch: de-executabled (webhook wirings now no-op)"
else
  echo "dispatch: already non-executable"
fi
echo "🦅 MightyEagle stood down. Re-arm: $0 --rearm"
