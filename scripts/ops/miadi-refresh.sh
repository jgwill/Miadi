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
#   --set-mode <m>   write the mode flag (dev|prod) after a successful build, before the restart
#   --user <name>    service owner (default: mia)
#   --project-dir <path>

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-paths.sh
source "${SCRIPT_DIR}/miadi-paths.sh"
# shellcheck source=./miadi-build-guard.sh
source "${SCRIPT_DIR}/miadi-build-guard.sh"

USER_NAME="${MIADI_USER:-mia}"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
SERVER_PORT="${MIADI_PORT:-3335}"
FIRST_PARTY=(mia-co '@medicine-wheel/*' '@miadi/*')

DO_UPDATE=true
USE_LATEST=false
FORCE_BUILD=""
DO_RESTART=true
SET_MODE=""

while [[ $# -gt 0 ]]; do
    case $1 in
        --latest)      USE_LATEST=true; shift ;;
        --no-update)   DO_UPDATE=false; shift ;;
        --build)       FORCE_BUILD=true; shift ;;
        --no-build)    FORCE_BUILD=false; shift ;;
        --no-restart)  DO_RESTART=false; shift ;;
        --set-mode)    SET_MODE="$2"; shift 2 ;;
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

# Whether this run builds is decided before anything moves, so a host that cannot give the build its
# memory refuses here, saying why (miadi-build-guard.sh, eury 2026-11-29).
BUILD=false
if [[ -n "$FORCE_BUILD" ]]; then
    BUILD="$FORCE_BUILD"
elif [[ "$MODE" == "prod" ]]; then
    BUILD=true
fi
if [[ "$BUILD" == true ]]; then
    miadi_build_preflight || exit 1
fi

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
#
# The build goes into .next-build, never into .next. `next build` empties its
# output directory first, so building into the .next the live server reads made
# every page but / answer "Internal Server Error" (client reference manifest
# missing) for the whole build, about 13 minutes (2026-10-06).
STAGE_DIR=".next-build"

if [[ "$BUILD" == true ]]; then
    # `next build` reads the build cache; the running server does not. Carry it
    # over so the staged build is not a cold one.
    if [[ -d .next/cache && ! -d "$STAGE_DIR/cache" ]]; then
        mkdir -p "$STAGE_DIR"
        mv .next/cache "$STAGE_DIR/cache"
    fi
    echo "→ Building into ${STAGE_DIR} (server still serving from .next)..."
    # In a capped scope at oom_score_adj 1000: past its cap the build ends, never another person's program.
    if ! miadi_build_guarded env MIADI_NEXT_DIST_DIR="$STAGE_DIR" pnpm build; then
        echo "✗ Build failed — mode flag and running server left untouched." >&2
        exit 1
    fi
    if [[ ! -f "$STAGE_DIR/BUILD_ID" ]]; then
        echo "✗ Build incomplete (${STAGE_DIR}/BUILD_ID missing) — refusing to restart." >&2
        exit 1
    fi
    # The artifact is served as .next after the swap, so nothing in it may name
    # the staging directory. Next writes it as distDir:".next-build" into every
    # route module, and as a ".next-build/…" path prefix into
    # required-server-files and diagnostics. The distDir value is padded to the
    # same length so source-map columns stay exact.
    pad="$(printf '%*s' $(( ${#STAGE_DIR} - 5 )) '')"
    esc="${STAGE_DIR//./\\.}"
    { grep -rlF --exclude-dir=cache "\"${STAGE_DIR}" "$STAGE_DIR" 2>/dev/null || true; } \
        | xargs -r -d '\n' sed -i -e "s#\"${esc}\"#\".next\"${pad}#g" -e "s#\"${esc}/#\".next/#g"
    leaks="$(grep -rlF --exclude-dir=cache "$STAGE_DIR" "$STAGE_DIR" 2>/dev/null || true)"
    if [[ -n "$leaks" ]]; then
        echo "✗ These files in ${STAGE_DIR} still name it — refusing to swap:" >&2
        head -10 <<<"$leaks" >&2
        exit 1
    fi
    echo "✓ Build complete (BUILD_ID: $(cat "$STAGE_DIR/BUILD_ID"))"
fi

# Runs only while the server is stopped, so no request sees a half-moved .next.
swap_in_build() {
    rm -rf .next.prev
    [[ -d .next ]] && mv .next .next.prev
    mv "$STAGE_DIR" .next
    # .next/dev is the dev server's output, not part of a build.
    if [[ -d .next.prev/dev && ! -e .next/dev ]]; then
        mv .next.prev/dev .next/dev
    fi
    echo "✓ ${STAGE_DIR} is now .next (previous build kept at .next.prev)"
}

# The mode flag follows a successful build, never leads it (miadi-mode.sh prod).
if [[ -n "$SET_MODE" ]]; then
    echo "$SET_MODE" | sudo tee "$MIADI_MODE_FILE" > /dev/null
    echo "✓ Mode flag: ${SET_MODE}"
fi

# 4. Restart only now that a serveable artifact exists.
if [[ "$DO_RESTART" == true ]]; then
    if [[ "$BUILD" == true ]]; then
        echo "→ Stopping miadi-server to swap the build in..."
        sc stop miadi-server
        swap_in_build
        echo "→ Starting miadi-server..."
        sc start miadi-server
    else
        echo "→ Restarting miadi-server..."
        sc restart miadi-server
    fi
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

[[ "$BUILD" == true ]] && echo "✓ Build left staged at ${STAGE_DIR}; .next not swapped (--no-restart)"
echo "✓ Refresh complete (service untouched)"
