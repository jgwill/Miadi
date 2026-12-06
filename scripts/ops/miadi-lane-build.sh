#!/bin/bash
# miadi-lane-build.sh — a lane's `next build` of its own worktree.
#
# The build half of the worktree preview recipe (README.md, "A lane's preview
# build"). It does three things a hand-typed `next build` does not:
#
#   - takes the host-wide build lock, so it never runs beside the :3335 build or
#     another lane's. When the lock is held it says which build holds it, waits,
#     and starts when that build ends (miadi-build-lock.sh);
#   - runs at low priority (nice -n 10 ionice -c3), so the host stays usable;
#   - appends the build's duration to builds.jsonl (miadi-build-record.mjs).
#
# Run it from the worktree. It builds into .next-preview unless told otherwise,
# and never into the .next a server is reading.
#
# Usage: scripts/ops/miadi-lane-build.sh [OPTIONS] [-- <next build arguments>]
#   --dist-dir <dir>      build output (default: MIADI_NEXT_DIST_DIR, else .next-preview)
#   --project-dir <path>  the worktree to build (default: the current directory)
#
# Ref: jgwill/Miadi#1178

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=./miadi-build-lock.sh
source "${SCRIPT_DIR}/miadi-build-lock.sh"

PROJECT_DIR="$PWD"
DIST_DIR="${MIADI_NEXT_DIST_DIR:-.next-preview}"

while [[ $# -gt 0 ]]; do
    case $1 in
        --dist-dir)    DIST_DIR="$2"; shift 2 ;;
        --project-dir) PROJECT_DIR="$2"; shift 2 ;;
        -h|--help)     sed -n '2,/^set -euo/p' "$0" | grep '^#' | cut -c3-; exit 0 ;;
        --)            shift; break ;;
        *) echo "Unknown option: $1" >&2; exit 1 ;;
    esac
done

PROJECT_DIR="$(cd "$PROJECT_DIR" && pwd -P)"
cd "$PROJECT_DIR"

LOW=(nice -n 10)
if command -v ionice >/dev/null 2>&1; then
    LOW+=(ionice -c3)
fi

miadi_build_lock_acquire lane "$PROJECT_DIR" "$DIST_DIR"

echo "→ Building ${PROJECT_DIR} into ${DIST_DIR} (${LOW[*]})..."
build_start=$(date +%s)
build_rc=0
MIADI_NEXT_DIST_DIR="$DIST_DIR" "${LOW[@]}" npx next build "$@" || build_rc=$?
build_end=$(date +%s)

node "${SCRIPT_DIR}/miadi-build-record.mjs" --kind lane --project "$PROJECT_DIR" --dist "$DIST_DIR" \
    --start "$build_start" --end "$build_end" --exit "$build_rc" --lock-wait "$MIADI_BUILD_LOCK_WAITED" \
    || echo "⚠ The build was not recorded in builds.jsonl" >&2

miadi_build_lock_release
exit "$build_rc"
