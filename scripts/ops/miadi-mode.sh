#!/bin/bash
# miadi-mode.sh
# Quick mode switching for Miadi (dev/prod)
#
# Usage:
#   miadi-mode.sh dev        # Switch to dev mode and restart
#   miadi-mode.sh prod       # Switch to prod mode and restart (builds first)
#   miadi-mode.sh status     # Show current mode
#   miadi-mode.sh show       # Show current mode
#   miadi-mode.sh            # Show current mode

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-paths.sh
source "${SCRIPT_DIR}/miadi-paths.sh"
# shellcheck source=./miadi-server-lock.sh
source "${SCRIPT_DIR}/miadi-server-lock.sh"

MODE_FILE="$MIADI_MODE_FILE"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
USER_NAME="${MIADI_USER:-mia}"
USER_ID=$(id -u "$USER_NAME" 2>/dev/null) || { echo "ERROR: User not found: $USER_NAME"; exit 1; }
XDG_RUNTIME_DIR="/run/user/$USER_ID"

# ═══════════════════════════════════════════════════════════════════════════
# Functions
# ═══════════════════════════════════════════════════════════════════════════
get_mode() {
    if [[ -f "$MODE_FILE" ]]; then
        cat "$MODE_FILE" | tr -d '[:space:]'
    else
        echo "unknown"
    fi
}

set_mode() {
    local new_mode="$1"
    echo "$new_mode" | sudo tee "$MODE_FILE" > /dev/null
}

switch_to_dev() {
    echo "→ Switching to development mode..."
    # Held until this script ends: miadi-watchdog.sh leaves the server alone.
    miadi_server_lock_acquire "miadi-mode.sh dev"
    set_mode "dev"

    sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
        systemctl --user stop miadi-server 2>/dev/null || true
    sleep 1

    sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
        systemctl --user start miadi-server

    sleep 2
    if sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
        systemctl --user is-active --quiet miadi-server; then
        echo "✓ Mode: dev (pnpm dev)"
    else
        echo "✗ Failed to start server"
        exit 1
    fi
}

switch_to_prod() {
    echo "→ Switching to production mode..."

    # miadi-refresh.sh builds into .next-build while the server keeps serving
    # .next, sets the mode flag only after the build succeeds, and swaps the
    # build in while the server is stopped. A `pnpm build` here wrote straight
    # into the .next the live server reads, and every page but / answered
    # "Internal Server Error" for the whole build (2026-10-25, #731).
    # It runs as the service owner with the owner's pnpm: under sudo, PATH finds
    # the system pnpm, whose install wants to purge node_modules.
    if [[ "$(id -un)" != "$USER_NAME" ]]; then
        echo "✗ Run this as ${USER_NAME}: the build installs with ${USER_NAME}'s pnpm"
        exit 1
    fi
    if ! "${SCRIPT_DIR}/miadi-refresh.sh" --no-update --build \
        --set-mode prod --user "$USER_NAME" --project-dir "$PROJECT_DIR"; then
        echo "✗ Switch to prod failed (see the refresh output above)"
        exit 1
    fi
    echo "✓ Mode: prod (pnpm start)"
}

show_status() {
    local mode=$(get_mode)
    local status="stopped"

    if sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
        systemctl --user is-active --quiet miadi-server 2>/dev/null; then
        status="running"
    fi

    echo "Mode:   $mode"
    echo "Status: $status"
    echo ""
    echo "URLs:"
    echo "  Local:  http://localhost:3335"
    echo "  Public: https://heartily-optimum-bobcat.ngrok-free.app"
}

# ═══════════════════════════════════════════════════════════════════════════
# Main
# ═══════════════════════════════════════════════════════════════════════════
case "${1:-status}" in
    dev)
        switch_to_dev
        ;;
    prod)
        switch_to_prod
        ;;
    status|show|"")
        show_status
        ;;
    -h|--help)
        echo "Usage: $0 {dev|prod|status}"
        echo ""
        echo "  dev     - Switch to development mode (pnpm dev)"
        echo "  prod    - Switch to production mode (pnpm build + start)"
        echo "  status  - Show current mode and status"
        ;;
    *)
        echo "Unknown mode: $1"
        echo "Use: $0 {dev|prod|status}"
        exit 1
        ;;
esac
