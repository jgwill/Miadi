#!/bin/bash
# miadi-refresh.sh — daily first-party dependency refresh + guarded restart.
#
# Why this exists
# ---------------
# Other teams publish mia-co, @medicine-wheel/* and @miadi/* on their own
# cadence, often several times a day. This brings the workspace to their latest
# published versions, reinstalls, and puts the running service back on its feet
# in one call.
#
# pnpm 11 turns supply-chain protection on by default: minimumReleaseAge=1440
# rejects any package published less than 24h ago. pnpm-workspace.yaml excludes
# the three scopes we author *by pattern*, so fresh first-party publishes install
# immediately and nobody hand-pins a name@version ever again. Every third-party
# dependency keeps the full cooldown. This replaces the .npmrc backup/restore
# dance in scripts/mia-co-upgrade.sh, which only ever covered mia-co.
#
# Guarded flip
# ------------
# The build runs BEFORE the mode flag changes, and the server is only stopped
# once a build has succeeded. If the build fails, the mode flag and the running
# server are left exactly as they were. (miadi-prod-rebuild.sh sets prod first
# and exits on build failure — which strands a stopped server in prod mode with
# no .next/BUILD_ID, i.e. an outage that needs a human.)
#
# Usage: ./miadi-refresh.sh [OPTIONS]
#   --latest         jump version ranges (default: newest within existing ranges)
#   --no-update      skip the dependency update, just install/build/restart
#   --build          force a build even in dev mode
#   --no-build       never build (dev refresh only)
#   --no-restart     leave the service alone
#   --user <name>    service owner (default: mia)
#   --project-dir <path>

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-paths.sh
source "${SCRIPT_DIR}/miadi-paths.sh"

USER_NAME="${MIADI_USER:-mia}"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
SERVER_PORT="${MIADI_PORT:-3335}"
FIRST_PARTY=(mia-co '@medicine-wheel/*' '@miadi/*')

DO_UPDATE=true
USE_LATEST=false
FORCE_BUILD=""
DO_RESTART=true

while [[ $# -gt 0 ]]; do
    case $1 in
        --latest)      USE_LATEST=true; shift ;;
        --no-update)   DO_UPDATE=false; shift ;;
        --build)       FORCE_BUILD=true; shift ;;
        --no-build)    FORCE_BUILD=false; shift ;;
        --no-restart)  DO_RESTART=false; shift ;;
        --user)        USER_NAME="$2"; shift 2 ;;
        --project-dir) PROJECT_DIR="$2"; shift 2 ;;
        -h|--help)     sed -n '2,/^set -euo/p' "$0" | grep '^#' | cut -c3-; exit 0 ;;
        *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
done

USER_ID=$(id -u "$USER_NAME" 2>/dev/null) || { echo "ERROR: no such user: $USER_NAME" >&2; exit 1; }
XDG="/run/user/${USER_ID}"
HEALTH_URL="http://localhost:${SERVER_PORT}/api/health"

sc() { sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG" systemctl --user "$@"; }

MODE="dev"
[[ -f "$MIADI_MODE_FILE" ]] && MODE=$(tr -d '[:space:]' < "$MIADI_MODE_FILE")

echo "═══════════════════════════════════════════════════════════"
echo "  Miadi refresh — mode: ${MODE}   prefix: ${MIADI_ETC}"
echo "═══════════════════════════════════════════════════════════"

cd "$PROJECT_DIR"

# 1. Bring first-party packages to their latest published versions.
if [[ "$DO_UPDATE" == true ]]; then
    echo "→ Updating first-party packages: ${FIRST_PARTY[*]}"
    if [[ "$USE_LATEST" == true ]]; then
        pnpm update "${FIRST_PARTY[@]}" --recursive --latest
    else
        pnpm update "${FIRST_PARTY[@]}" --recursive
    fi
fi

# 2. Install. The release-age gate no longer rejects our own fresh publishes.
echo "→ Installing..."
pnpm install

# 3. Build BEFORE touching the running service, so a failure costs nothing.
BUILD=false
if [[ -n "$FORCE_BUILD" ]]; then
    BUILD="$FORCE_BUILD"
elif [[ "$MODE" == "prod" ]]; then
    BUILD=true
fi

if [[ "$BUILD" == true ]]; then
    echo "→ Building (server still serving; nothing has been stopped yet)..."
    if ! pnpm build; then
        echo "✗ Build failed — mode flag and running server left untouched." >&2
        exit 1
    fi
    if [[ ! -f "$PROJECT_DIR/.next/BUILD_ID" ]]; then
        echo "✗ Build incomplete (.next/BUILD_ID missing) — refusing to restart." >&2
        exit 1
    fi
    echo "✓ Build complete (BUILD_ID: $(cat "$PROJECT_DIR/.next/BUILD_ID"))"
fi

# 4. Restart only now that a serveable artifact exists.
if [[ "$DO_RESTART" == true ]]; then
    echo "→ Restarting miadi-server..."
    sc restart miadi-server
    sleep 3

    echo "→ Waiting for health (up to 60s)..."
    for _ in $(seq 1 30); do
        if curl -sf -m 2 "$HEALTH_URL" >/dev/null 2>&1; then
            echo "✓ Healthy: ${HEALTH_URL}"
            exit 0
        fi
        sleep 2
    done
    echo "⚠ Health check timed out — inspect: journalctl --user -u miadi-server -n 50" >&2
    exit 1
fi

echo "✓ Refresh complete (service untouched)"
