#!/bin/bash
# miadi-prod-rebuild.sh
# Rebuild and restart Miadi in production mode
#
# This script:
#   1. Stops the server
#   2. Switches to prod mode
#   3. Runs pnpm build
#   4. Starts the server in prod mode
#   5. Waits for health check
#
# Usage: ./miadi-prod-rebuild.sh [OPTIONS]
#   --user <username>    Run as user (default: mia)
#   --project-dir <dir>  Project directory (default: /a/src/Miadi-18)
#   --wait               Wait for server health check (default: true)
#   --no-restart         Only build, don't restart

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-paths.sh
source "${SCRIPT_DIR}/miadi-paths.sh"

# ═══════════════════════════════════════════════════════════════════════════
# Defaults
# ═══════════════════════════════════════════════════════════════════════════
USER_NAME="${MIADI_USER:-mia}"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
WAIT_FOR_HEALTH=true
DO_RESTART=true
SERVER_PORT=3335
HEALTH_URL="http://localhost:${SERVER_PORT}/api/health"
MAX_WAIT=60
WAIT_INTERVAL=2

# ═══════════════════════════════════════════════════════════════════════════
# Parse arguments
# ═══════════════════════════════════════════════════════════════════════════
while [[ $# -gt 0 ]]; do
    case $1 in
        --user)       USER_NAME="$2"; shift 2 ;;
        --project-dir) PROJECT_DIR="$2"; shift 2 ;;
        --no-wait)    WAIT_FOR_HEALTH=false; shift ;;
        --no-restart) DO_RESTART=false; shift ;;
        -h|--help)
            sed -n '2,/^$/p' "$0" | grep '^#' | cut -c3-
            exit 0
            ;;
        *) echo "Unknown option: $1"; exit 1 ;;
    esac
done

# ═══════════════════════════════════════════════════════════════════════════
# Validation
# ═══════════════════════════════════════════════════════════════════════════
if ! id "$USER_NAME" &>/dev/null; then
    echo "ERROR: User '$USER_NAME' does not exist" >&2
    exit 1
fi

if [[ ! -d "$PROJECT_DIR" ]]; then
    echo "ERROR: Project directory not found: $PROJECT_DIR" >&2
    exit 1
fi

if [[ ! -f "$MIADI_SERVER_SCRIPT" ]]; then
    echo "ERROR: $MIADI_SERVER_SCRIPT not found" >&2
    echo "  Run miadi-autostart.sh first to setup services" >&2
    exit 1
fi

# ═══════════════════════════════════════════════════════════════════════════
# Colors
# ═══════════════════════════════════════════════════════════════════════════
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

echo_info() { echo -e "${BLUE}→${NC} $1"; }
echo_success() { echo -e "${GREEN}✓${NC} $1"; }
echo_warn() { echo -e "${YELLOW}⚠${NC} $1"; }
echo_error() { echo -e "${RED}✗${NC} $1" >&2; }

# ═══════════════════════════════════════════════════════════════════════════
# Header
# ═══════════════════════════════════════════════════════════════════════════
echo ""
echo "═══════════════════════════════════════════════════════════════════"
echo "  Miadi Production Rebuild & Restart"
echo "═══════════════════════════════════════════════════════════════════"
echo "  User:     $USER_NAME"
echo "  Project:  $PROJECT_DIR"
echo "  Mode:     production"
echo "═══════════════════════════════════════════════════════════════════"
echo ""

# ═══════════════════════════════════════════════════════════════════════════
# 1. Build FIRST — a failed build must cost no downtime
#
# This script used to stop the server, flip the mode flag, and only then build.
# Paid for on 2026-08-03: the build failed on a Google-font fetch and the portal
# stayed down until someone noticed. Order is now build → stop → flip → start,
# the same order miadi-refresh.sh has always used.
# ═══════════════════════════════════════════════════════════════════════════
echo_info "Building project (this may take 2-5 minutes)..."
cd "$PROJECT_DIR"

# `sudo -u <me>` re-enters with a stripped environment and the build loses the
# caches and network settings it needs. When we are already that user, don't.
run_as_user() {
    if [[ "$(id -un)" == "$USER_NAME" ]]; then
        "$@"
    else
        sudo -u "$USER_NAME" "$@"
    fi
}

if run_as_user pnpm build; then
    echo_success "Build completed successfully"
else
    echo_error "Build failed — server left running, nothing was flipped"
    exit 1
fi

# ═══════════════════════════════════════════════════════════════════════════
# 2. Stop current server
# ═══════════════════════════════════════════════════════════════════════════
echo_info "Stopping current server..."
if sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/$(id -u "$USER_NAME") \
    systemctl --user is-active --quiet miadi-server; then
    sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/$(id -u "$USER_NAME") \
        systemctl --user stop miadi-server
    sleep 2
    echo_success "Server stopped"
else
    echo_warn "Server not running"
fi

# ═══════════════════════════════════════════════════════════════════════════
# 3. Switch to prod mode
# ═══════════════════════════════════════════════════════════════════════════
echo_info "Switching to production mode..."
echo "prod" | sudo tee "$MIADI_MODE_FILE" > /dev/null
echo_success "Mode set to: production"

# ═══════════════════════════════════════════════════════════════════════════
# 4. Restart server
# ═══════════════════════════════════════════════════════════════════════════
if [[ "$DO_RESTART" == true ]]; then
    echo_info "Starting server in production mode..."
    sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/$(id -u "$USER_NAME") \
        systemctl --user start miadi-server

    sleep 2

    # Verify it started
    if sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/$(id -u "$USER_NAME") \
        systemctl --user is-active --quiet miadi-server; then
        echo_success "Server started"
    else
        echo_error "Server failed to start. Check logs:"
        echo "  journalctl --user -u miadi-server -n 20"
        exit 1
    fi

    # ═══════════════════════════════════════════════════════════════════════════
    # 5. Wait for health check
    # ═══════════════════════════════════════════════════════════════════════════
    if [[ "$WAIT_FOR_HEALTH" == true ]]; then
        echo_info "Waiting for server to be healthy (max ${MAX_WAIT}s)..."

        elapsed=0
        while [[ $elapsed -lt $MAX_WAIT ]]; do
            if curl -sf "$HEALTH_URL" > /dev/null 2>&1; then
                echo_success "Server is healthy and responding"
                break
            fi

            echo -ne "\r  Waiting... ${elapsed}s"
            sleep $WAIT_INTERVAL
            ((elapsed += WAIT_INTERVAL))
        done

        if [[ $elapsed -ge $MAX_WAIT ]]; then
            echo_warn "Health check timed out (server may still be warming up)"
        fi
    fi
fi

# ═══════════════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════════════
echo ""
echo "═══════════════════════════════════════════════════════════════════"
echo "  ✓ Production rebuild complete"
echo "═══════════════════════════════════════════════════════════════════"
echo ""
echo "  Status:"
if sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/$(id -u "$USER_NAME") \
    systemctl --user is-active --quiet miadi-server; then
    echo_success "Server running in production mode"
else
    echo_warn "Server is not running"
fi
echo ""
echo "  Mode: $(cat "$MIADI_MODE_FILE")"
echo "  Local:  http://localhost:3335"
echo "  Public: https://heartily-optimum-bobcat.ngrok-free.app"
echo ""
echo "  Logs:"
echo "    journalctl --user -u miadi-server -f"
echo ""
