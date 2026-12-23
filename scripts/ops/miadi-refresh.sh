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
#   --build-dir <path>  build in this checkout and move the artifact into
#                    --project-dir's .next (see "Build directory")
#   --in-place       build in --project-dir itself, uncommitted files included
#
# The packages first
# ------------------
# The site reads its workspace packages from packages/*/dist, which git ignores.
# Before the site's build, miadi-package-builds.mjs builds each package whose
# source is newer than its dist, in the checkout the site is built in, and names
# each one (jgwill/Miadi#1363). A package that does not build stops the refresh
# there, like a failed site build: the mode flag and the server are untouched.
#
# One build at a time
# -------------------
# `next build` runs under the host-wide lock of miadi-build-lock.sh. When a lane
# is building, this script says which build holds the lock, waits, and builds
# when it ends. Every build, passed or failed, appends its duration to
# ~/.local/state/miadi-delivery/builds.jsonl (miadi-build-record.mjs).
#
# Build directory (the default since 2026-12-02, jgwill/Miadi#1178)
# ------------------------------------------------------------------
# A prod build runs in a clean checkout of the project dir's HEAD and only the
# artifact moves into --project-dir's .next, where the same stop, swap and
# start put it in service. On 2026-12-02 the same commit compiled in 66 min in
# the shared checkout and in 3 min in a clean worktree.
#
# Without options that checkout is $MIADI_REFRESH_BUILD_DIR
# (/a/ws/jgwill/Miadi/3335-build). The refresh creates it, moves it to HEAD
# (discarding what the previous refresh changed there), links .env and
# .env.local, and builds the packages that changed there. After the swap it
# delivers their dist to the project dir, where services and the site's own
# commands run from it. --build-dir names another checkout, which is not moved to
# HEAD. --in-place builds in the project dir as before.
#
# This changes what ships. A build in place ships every file in the project
# dir, tracked or not. A build dir ships the committed HEAD and nothing else:
# the refresh lists the uncommitted paths under app/, components/, lib/ and
# packages/ that it leaves out.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-paths.sh
source "${SCRIPT_DIR}/miadi-paths.sh"
# shellcheck source=./miadi-build-lock.sh
source "${SCRIPT_DIR}/miadi-build-lock.sh"
# shellcheck source=./miadi-server-lock.sh
source "${SCRIPT_DIR}/miadi-server-lock.sh"

USER_NAME="${MIADI_USER:-mia}"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
SERVER_PORT="${MIADI_PORT:-3335}"
FIRST_PARTY=(mia-co '@medicine-wheel/*' '@miadi/*')

DO_UPDATE=true
USE_LATEST=false
FORCE_BUILD=""
DO_RESTART=true
SET_MODE=""
BUILD_DIR=""
IN_PLACE=false
# The checkout the refresh builds :3335 from by default (jgwill/Miadi#1178).
MANAGED_BUILD_DIR="${MIADI_REFRESH_BUILD_DIR:-/a/ws/jgwill/Miadi/3335-build}"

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
        --build-dir)   BUILD_DIR="$2"; shift 2 ;;
        --in-place)    IN_PLACE=true; shift ;;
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
TARGET_REAL="$(pwd -P)"

# Where the build runs: the project dir, unless --build-dir named another checkout.
BUILD_IN="$TARGET_REAL"
# The managed build checkout: HEAD of the project dir and its .env files. It keeps
# the dist it built itself: the project dir's may come from uncommitted source.
# Only for a refresh that builds, and never when the caller chose --in-place or
# a --build-dir of their own.
if [[ -z "$BUILD_DIR" && "$IN_PLACE" != true ]] \
   && [[ "$FORCE_BUILD" == true || ( -z "$FORCE_BUILD" && "$MODE" == "prod" ) ]] \
   && git -C "$TARGET_REAL" rev-parse --git-dir >/dev/null 2>&1; then
    head_sha="$(git -C "$TARGET_REAL" rev-parse HEAD)"
    if [[ ! -d "$MANAGED_BUILD_DIR" ]]; then
        echo "→ Creating the build checkout ${MANAGED_BUILD_DIR} at ${head_sha:0:8}"
        mkdir -p "$(dirname "$MANAGED_BUILD_DIR")"
        git -C "$TARGET_REAL" worktree add -q --detach "$MANAGED_BUILD_DIR" "$head_sha"
    else
        echo "→ Moving the build checkout ${MANAGED_BUILD_DIR} to ${head_sha:0:8}"
        git -C "$MANAGED_BUILD_DIR" checkout -q -f --detach "$head_sha"
    fi
    for f in .env .env.local; do
        [[ -e "$TARGET_REAL/$f" ]] && ln -sfn "$TARGET_REAL/$f" "$MANAGED_BUILD_DIR/$f"
    done
    left_out="$(git -C "$TARGET_REAL" status --short -- app components lib packages | grep -v '/dist/' || true)"
    if [[ -n "$left_out" ]]; then
        echo "  Not shipped (uncommitted in ${TARGET_REAL}; --in-place would ship them):"
        printf '%s\n' "$left_out" | sed 's/^/    /' | head -40
    fi
    BUILD_DIR="$MANAGED_BUILD_DIR"
fi
if [[ -n "$BUILD_DIR" ]]; then
    [[ -d "$BUILD_DIR" ]] || { echo "ERROR: build dir not found: $BUILD_DIR" >&2; exit 1; }
    BUILD_IN="$(cd "$BUILD_DIR" && pwd -P)"
    echo "  Build dir: ${BUILD_IN} (its artifact moves into ${TARGET_REAL}/.next)"
fi

# Runs in the current directory.
refresh_deps() {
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
}

refresh_deps
if [[ "$BUILD_IN" != "$TARGET_REAL" ]]; then
    # The server runs on the project dir's node_modules and the build reads the
    # build dir's, so both take the same update.
    echo "→ Same update and install in the build dir..."
    ( cd "$BUILD_IN" && refresh_deps )
fi

# 3. Build BEFORE touching the running service, so a failure costs nothing.
#
# The build goes into .next-build, never into .next. `next build` empties its
# output directory first, so building into the .next the live server reads made
# every page but / answer "Internal Server Error" (client reference manifest
# missing) for the whole build, about 13 minutes (2026-10-06).
STAGE_DIR=".next-build"
# What the swap moves into .next: the staged build, or the artifact a build dir
# sent over.
SWAP_FROM="$STAGE_DIR"
BUILD=false
if [[ -n "$FORCE_BUILD" ]]; then
    BUILD="$FORCE_BUILD"
elif [[ "$MODE" == "prod" ]]; then
    BUILD=true
fi

if [[ "$BUILD" == true ]]; then
    # `next build` reads the build cache; the running server does not. Carry it
    # over so the staged build is not a cold one.
    if [[ -d .next/cache && ! -d "$STAGE_DIR/cache" ]]; then
        mkdir -p "$STAGE_DIR"
        mv .next/cache "$STAGE_DIR/cache"
    fi
    if [[ "$BUILD_IN" != "$TARGET_REAL" ]]; then
        # .env and .env.local are not in git, so a worktree has none until it
        # is given them, and the build reads both.
        for f in .env .env.local; do
            if [[ -e "$f" && ! -e "$BUILD_IN/$f" ]]; then
                echo "✗ ${BUILD_IN} has no ${f}, and the build reads it." >&2
                echo "  Link it: ln -s ${TARGET_REAL}/${f} ${BUILD_IN}/${f}" >&2
                exit 1
            fi
        done
        cd "$BUILD_IN"
    fi
    # One build at a time on the host: a lane's build ends before this one starts.
    miadi_build_lock_acquire refresh "$BUILD_IN" "$STAGE_DIR"
    if ! node "${SCRIPT_DIR}/miadi-package-builds.mjs" --project "$BUILD_IN"; then
        miadi_build_lock_release
        echo "✗ A package did not build — the site's build was not started, mode flag and running server left untouched." >&2
        exit 1
    fi
    echo "→ Building ${BUILD_IN} into ${STAGE_DIR} (server still serving from .next)..."
    build_start=$(date +%s)
    build_rc=0
    MIADI_NEXT_DIST_DIR="$STAGE_DIR" pnpm build || build_rc=$?
    build_end=$(date +%s)
    record_args=(--kind refresh --project "$BUILD_IN" --dist "$STAGE_DIR"
        --start "$build_start" --end "$build_end" --exit "$build_rc"
        --lock-wait "$MIADI_BUILD_LOCK_WAITED")
    if [[ "$BUILD_IN" != "$TARGET_REAL" ]]; then
        record_args+=(--target "$TARGET_REAL")
    fi
    node "${SCRIPT_DIR}/miadi-build-record.mjs" "${record_args[@]}" \
        || echo "⚠ The build was not recorded in builds.jsonl" >&2
    miadi_build_lock_release
    if (( build_rc != 0 )); then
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

    # Build-dir mode: bring the artifact into the project dir. Still before any
    # stop, so a refusal here costs no downtime.
    if [[ "$BUILD_IN" != "$TARGET_REAL" ]]; then
        from="${BUILD_IN}/${STAGE_DIR}"

        # The server will run this artifact on the project dir's Next.
        next_built="$(node -p "require('${BUILD_IN}/node_modules/next/package.json').version")"
        next_served="$(node -p "require('${TARGET_REAL}/node_modules/next/package.json').version")"
        if [[ "$next_built" != "$next_served" ]]; then
            echo "✗ Built with next ${next_built}, but ${TARGET_REAL} would serve it with next ${next_served} — refusing to move it." >&2
            exit 1
        fi

        # Turbopack links each external package from <dist>/node_modules into
        # node_modules/.pnpm by a relative path. After the move that path is
        # read from the project dir, so it has to exist there.
        if [[ -d "$from/node_modules" ]]; then
            while IFS= read -r link; do
                to="$(readlink "$link")"
                if [[ "$to" == /* ]]; then
                    echo "✗ ${link} points at an absolute path (${to}) — refusing to move the artifact." >&2
                    exit 1
                fi
                if [[ ! -e "$(realpath -m "${TARGET_REAL}/.next/node_modules/${to}")" ]]; then
                    echo "✗ ${TARGET_REAL} does not have what $(basename "$link") links to (${to})." >&2
                    echo "  The two trees hold different installs — refusing to move the artifact." >&2
                    exit 1
                fi
            done < <(find "$from/node_modules" -maxdepth 1 -type l)
        fi

        # Next writes the build directory's absolute path into
        # required-server-files (.json and .js). Every other path is relative.
        # The path is matched whole: one that only starts with the build dir's
        # name (a sibling, or a project dir named after it) is left alone.
        from_ere="$(printf '%s' "$BUILD_IN" | sed 's/[][\.*^$+?(){}|#]/\\&/g')"
        to_esc="$(printf '%s' "$TARGET_REAL" | sed 's/[&#\]/\\&/g')"
        whole="${from_ere}([^A-Za-z0-9._-]|\$)"
        { grep -rlF --exclude-dir=cache "$BUILD_IN" "$from" 2>/dev/null || true; } \
            | xargs -r -d '\n' sed -E -i -e "s#${whole}#${to_esc}\1#g"
        leaks="$(grep -rlE --exclude-dir=cache -e "$whole" "$from" 2>/dev/null || true)"
        if [[ -n "$leaks" ]]; then
            echo "✗ These files still name the build dir ${BUILD_IN} — refusing to move the artifact:" >&2
            head -10 <<<"$leaks" >&2
            exit 1
        fi

        cd "$PROJECT_DIR"
        # Only this block ever writes .next-incoming, so one found here is the
        # rest of an earlier run that was refused or interrupted.
        SWAP_FROM=".next-incoming"
        rm -rf "$SWAP_FROM"
        mkdir "$SWAP_FROM"
        # Everything but the cache: `next start` never reads it, and it stays
        # where the next build in the build dir looks for it.
        find "$from" -mindepth 1 -maxdepth 1 ! -name cache -exec mv -t "$SWAP_FROM" {} +
        echo "✓ Artifact moved from ${from} to ${TARGET_REAL}/${SWAP_FROM}"
    fi
fi

# Runs only while the server is stopped, so no request sees a half-moved .next.
swap_in_build() {
    rm -rf .next.prev
    [[ -d .next ]] && mv .next .next.prev
    mv "$SWAP_FROM" .next
    # .next/dev is the dev server's output, not part of a build.
    if [[ -d .next.prev/dev && ! -e .next/dev ]]; then
        mv .next.prev/dev .next/dev
    fi
    echo "✓ ${SWAP_FROM} is now .next (previous build kept at .next.prev)"
}

# The mode flag follows a successful build, never leads it (miadi-mode.sh prod).
if [[ -n "$SET_MODE" ]]; then
    echo "$SET_MODE" | sudo tee "$MIADI_MODE_FILE" > /dev/null
    echo "✓ Mode flag: ${SET_MODE}"
fi

# 4. Restart only now that a serveable artifact exists.
if [[ "$DO_RESTART" == true ]]; then
    # Held until this script ends, so miadi-watchdog.sh does not start the server
    # in the middle of the swap (jgwill/Miadi#1021).
    miadi_server_lock_acquire "miadi-refresh.sh"
    if [[ "$BUILD" == true ]]; then
        echo "→ Stopping miadi-server to swap the build in..."
        sc stop miadi-server
        swap_in_build
        echo "→ Starting miadi-server..."
        sc start miadi-server
        if [[ "$BUILD_IN" != "$TARGET_REAL" ]]; then
            # The site is already up on its new build: a dist that cannot be
            # copied is said, and does not fail the refresh.
            node "${SCRIPT_DIR}/miadi-package-builds.mjs" --project "$BUILD_IN" --deliver "$TARGET_REAL" \
                || echo "⚠ The built packages were not all delivered to ${TARGET_REAL}/packages" >&2
        fi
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

[[ "$BUILD" == true ]] && echo "✓ Build left staged at ${SWAP_FROM}; .next not swapped (--no-restart)"
echo "✓ Refresh complete (service untouched)"
