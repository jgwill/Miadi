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
#   --project-dir <dir>  Project directory the server runs from (default: /a/src/Miadi-18)
#   --build-dir <dir>    Build HERE and move only the artifact into --project-dir.
#                        For when the project dir is a shared tree other seats are
#                        working in: no checkout, no build churn, nothing of theirs
#                        touched. Defaults to --project-dir (build in place).
#   --wait               Wait for server health check (default: true)
#   --no-restart         Only build, don't restart

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-paths.sh
source "${SCRIPT_DIR}/miadi-paths.sh"
# shellcheck source=./miadi-build-guard.sh
source "${SCRIPT_DIR}/miadi-build-guard.sh"

# ═══════════════════════════════════════════════════════════════════════════
# Defaults
# ═══════════════════════════════════════════════════════════════════════════
USER_NAME="${MIADI_USER:-mia}"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
BUILD_DIR=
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
        --build-dir)  BUILD_DIR="$2"; shift 2 ;;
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
BUILD_DIR="${BUILD_DIR:-$PROJECT_DIR}"

if [[ ! -d "$BUILD_DIR" ]]; then
    echo "ERROR: build dir '$BUILD_DIR' does not exist" >&2
    exit 1
fi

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
[[ "$BUILD_DIR" != "$PROJECT_DIR" ]] && echo "  Build in: $BUILD_DIR (artifact will be moved)"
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
cd "$BUILD_DIR"

# `sudo -u <me>` re-enters with a stripped environment and the build loses the
# caches and network settings it needs. When we are already that user, don't.
run_as_user() {
    if [[ "$(id -un)" == "$USER_NAME" ]]; then
        "$@"
    else
        sudo -u "$USER_NAME" "$@"
    fi
}

# Refuse before anything moves when the host cannot give the build its memory (miadi-build-guard.sh).
miadi_build_preflight || exit 1

# ───────────────────────────────────────────────────────────────────────────
# Build-elsewhere preflight. Only runs when --build-dir named a tree other
# than PROJECT_DIR; a plain in-place rebuild skips all of it untouched.
#
# Every step below is a hole a hand-run fell into on 2026-08-11, in order.
# ───────────────────────────────────────────────────────────────────────────
if [[ "$BUILD_DIR" != "$PROJECT_DIR" ]]; then
    # 1. node_modules must NOT be a symlink into the occupied tree. pnpm's
    #    deps-status check wants to purge a modules dir whose workspace set has
    #    drifted, refuses without a TTY, and helpfully suggests CI=true — which
    #    would delete the shared tree's node_modules under everyone working in
    #    it. The tree law arriving through an unlisted door.
    if [[ -L node_modules ]]; then
        echo_warn "node_modules is a symlink → $(readlink node_modules); replacing with a real install"
        rm node_modules
    fi
    if [[ ! -d node_modules ]]; then
        run_as_user pnpm install --frozen-lockfile || {
            echo_error "install failed in build dir — nothing was flipped"; exit 1; }
    fi

    # 2. .env and .env.local are gitignored, so a fresh worktree has none and
    #    the build dies collecting page data for routes that need Redis.
    for f in .env .env.local; do
        if [[ ! -f "$f" && -f "$PROJECT_DIR/$f" ]]; then
            cp -p "$PROJECT_DIR/$f" "$f"
            echo_info "copied $f from $PROJECT_DIR"
        fi
    done

    # 3. A fresh worktree has no dist/ in ANY workspace package, so the app
    #    build fails on module-not-found for @miadi/* long before it reaches
    #    a page. Build them once; cheap and idempotent afterwards.
    #
    # The guard below was `ls packages/*/dist/index.js`, which is an ANY gate
    # where an ALL gate was meant: 25 of 36 packages matched, so the whole step
    # was skipped and the packages that had no dist stayed without one. It cost
    # a failed rebuild on 2026-08-13, and it failed in the direction that looks
    # like success — the step reported nothing and moved on. Named packages only,
    # because dist/ is gitignored and `@miadi/voice-client`'s tsconfig path now
    # resolves to its published entry (dist) rather than into its source.
    NEEDS_DIST=0
    for p in voice-client; do
        [[ -f "packages/$p/dist/index.js" ]] || NEEDS_DIST=1
    done
    if [[ "$NEEDS_DIST" -eq 1 ]] || ! ls packages/*/dist/index.js >/dev/null 2>&1; then
        echo_info "workspace packages have no dist — building them first"
        run_as_user pnpm -r --filter='./packages/**' --no-bail run build || {
            echo_error "workspace package build failed — nothing was flipped"; exit 1; }
    fi
fi

# In a capped scope at oom_score_adj 1000, as the service user: past its cap the build ends, never
# another person's program (miadi-build-guard.sh, eury 2026-11-29).
if run_as_user bash -c 'source "$0" && miadi_build_guarded "$@"' "${SCRIPT_DIR}/miadi-build-guard.sh" pnpm build; then
    echo_success "Build completed successfully"
else
    echo_error "Build failed — server left running, nothing was flipped"
    exit 1
fi

# ───────────────────────────────────────────────────────────────────────────
# Move the artifact. Still before any stop, so a failed move costs no downtime.
#
# Next embeds the build directory's absolute path in exactly two files. Every
# other reference is relative, so this is a rewrite of two lines rather than a
# reason to build in the occupied tree.
# ───────────────────────────────────────────────────────────────────────────
if [[ "$BUILD_DIR" != "$PROJECT_DIR" ]]; then
    STAMP="$(date +%y%m%d%H%M)"
    if [[ -d "$PROJECT_DIR/.next" ]]; then
        mv "$PROJECT_DIR/.next" "$PROJECT_DIR/.next.pre-$STAMP"
        echo_info "previous artifact kept at .next.pre-$STAMP"
    fi
    cp -a "$BUILD_DIR/.next" "$PROJECT_DIR/.next"
    # The build cache is not part of the artifact: `next start` never reads it, and
    # Turbopack's records in .next/cache/turbopack/*.sst carry the build dir's path in
    # binary form, so the check below counted 16 of them and rolled back a good
    # build on 2026-10-07.
    rm -rf "$PROJECT_DIR/.next/cache"
    for f in required-server-files.json required-server-files.js; do
        [[ -f "$PROJECT_DIR/.next/$f" ]] && \
            sed -i "s#${BUILD_DIR}#${PROJECT_DIR}#g" "$PROJECT_DIR/.next/$f"
    done
    # grep exits 1 when nothing matches, the clean case; under pipefail that killed the
    # script right here, after the copy and before the restart (2026-10-07).
    remaining="$( (grep -rl "$BUILD_DIR" "$PROJECT_DIR/.next" 2>/dev/null || true) | wc -l)"
    if [[ "$remaining" != "0" ]]; then
        echo_error "artifact still references $BUILD_DIR in $remaining file(s) — rolling back"
        rm -rf "$PROJECT_DIR/.next"
        [[ -d "$PROJECT_DIR/.next.pre-$STAMP" ]] && mv "$PROJECT_DIR/.next.pre-$STAMP" "$PROJECT_DIR/.next"
        exit 1
    fi
    echo_success "artifact moved into $PROJECT_DIR (build id: $(cat "$PROJECT_DIR/.next/BUILD_ID"))"
    cd "$PROJECT_DIR"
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
