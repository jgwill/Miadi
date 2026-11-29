#!/usr/bin/env bash
# _lib.sh — shared helpers for deploy/miadi-server/*.sh
#
# Loads the deployment profile, computes defaults matching the verified
# host-production topology, and exposes user-scope systemctl/journalctl
# helpers. This file is meant to be SOURCED, not executed.
#
# Verified live topology it reproduces (gaia / user mia):
#   unit    ~/.config/systemd/user/miadi-server.service
#   wrapper ~/.config/jgwill/miadi-server.sh   (ExecStart)
#   mode    ~/.config/jgwill/miadi/mode        (dev|prod)
#   cwd     /usr/local/src/mightyeagle         (this repo)  port 3335

set -euo pipefail

DEPLOY_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(cd "$DEPLOY_DIR/../.." && pwd)"

# --- profile loading -------------------------------------------------------
# Precedence: MIADI_PROFILE_FILE (set by --profile) > deploy/miadi-server/profile.env > defaults
_profile_file="${MIADI_PROFILE_FILE:-$DEPLOY_DIR/profile.env}"
if [ -f "$_profile_file" ]; then
  set -a; . "$_profile_file"; set +a
  MIADI_LOADED_PROFILE="$_profile_file"
else
  MIADI_LOADED_PROFILE="(built-in defaults)"
fi

# --- defaults (match verified live topology) -------------------------------
MIADI_USER="${MIADI_USER:-$(id -un)}"
MIADI_PROJECT_DIR="${MIADI_PROJECT_DIR:-$REPO_ROOT}"
MIADI_PORT="${MIADI_PORT:-3335}"
MIADI_SYSTEMD_SERVICE_NAME="${MIADI_SYSTEMD_SERVICE_NAME:-miadi-server}"
MIADI_MODE="${MIADI_MODE:-prod}"
MIADI_HEALTH_PATH="${MIADI_HEALTH_PATH:-/api/health}"

if [ -z "${MIADI_NODE_BIN_DIR:-}" ]; then
  _node="$(command -v node 2>/dev/null || true)"
  MIADI_NODE_BIN_DIR="${_node%/node}"
fi
MIADI_UNIT_PATH_ENV="${MIADI_NODE_BIN_DIR}:${HOME}/.local/bin:/usr/local/bin:/usr/bin:/bin"

# --- config target paths ---------------------------------------------------
CONFIG_HOME="${XDG_CONFIG_HOME:-$HOME/.config}"
JGWILL_DIR="$CONFIG_HOME/jgwill"
WRAPPER_PATH="$JGWILL_DIR/miadi-server.sh"
MODE_FILE="$JGWILL_DIR/miadi/mode"
UNIT_DIR="$CONFIG_HOME/systemd/user"
UNIT_PATH="$UNIT_DIR/${MIADI_SYSTEMD_SERVICE_NAME}.service"
HEALTH_URL="http://localhost:${MIADI_PORT}${MIADI_HEALTH_PATH}"

# --- user-scope systemctl / journalctl -------------------------------------
# Same user → plain --user; different user → sudo -u with that user's runtime dir.
uctl() {
  if [ "$MIADI_USER" = "$(id -un)" ]; then
    systemctl --user "$@"
  else
    sudo -u "$MIADI_USER" XDG_RUNTIME_DIR="/run/user/$(id -u "$MIADI_USER")" \
      systemctl --user "$@"
  fi
}
ujournal() {
  if [ "$MIADI_USER" = "$(id -un)" ]; then
    journalctl --user -u "$MIADI_SYSTEMD_SERVICE_NAME" "$@"
  else
    sudo -u "$MIADI_USER" XDG_RUNTIME_DIR="/run/user/$(id -u "$MIADI_USER")" \
      journalctl --user -u "$MIADI_SYSTEMD_SERVICE_NAME" "$@"
  fi
}

# --- health wait -----------------------------------------------------------
wait_health() {
  local max="${1:-60}" waited=0
  info "Waiting for health at $HEALTH_URL (max ${max}s)..."
  while [ "$waited" -lt "$max" ]; do
    if curl -sf -m 2 "$HEALTH_URL" >/dev/null 2>&1; then ok "Server healthy"; return 0; fi
    sleep 2; waited=$((waited + 2)); printf '\r  ... %ss' "$waited"
  done
  printf '\n'; warn "Health check timed out after ${max}s (server may still be warming up)"
  return 1
}

# --- pretty output ---------------------------------------------------------
_c()   { printf '\033[%sm' "$1"; }
info() { printf '%s→%s %s\n' "$(_c '0;34')" "$(_c 0)" "$*"; }
ok()   { printf '%s✓%s %s\n' "$(_c '0;32')" "$(_c 0)" "$*"; }
warn() { printf '%s⚠%s %s\n' "$(_c '1;33')" "$(_c 0)" "$*"; }
err()  { printf '%s✗%s %s\n' "$(_c '0;31')" "$(_c 0)" "$*" >&2; }
