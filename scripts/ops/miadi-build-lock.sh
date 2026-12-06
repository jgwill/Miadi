#!/bin/bash
# miadi-build-lock.sh — one `next build` at a time on this host.
#
# Source this, don't execute it. It gives:
#   miadi_build_lock_acquire <kind> <project dir> <dist dir>
#       Takes the host-wide lock. When another build holds it, says which one
#       and waits for it to end.
#   miadi_build_lock_release
#   MIADI_BUILD_LOCK          the lock file
#   MIADI_BUILD_LOCK_WAITED   seconds the last acquire waited
#
# Why this exists (jgwill/Miadi#1178): on 2026-12-02 a lane built its worktree
# five times while the :3335 build ran, and on 2026-10-15 two builds collided in
# one checkout. A build takes every core it is given, so two at once make both
# slower than one after the other.
#
# The lock file is outside every checkout: the same file for the shared
# checkout, every worktree and every account. Its directory is 0777 without the
# sticky bit, because under a sticky directory fs.protected_regular refuses a
# second account's open of a file the first account created.
#
# The lock is an flock on an open file, so it ends when the holder ends, however
# it ends. Nothing has to be cleaned up after a killed build.

MIADI_BUILD_LOCK="${MIADI_BUILD_LOCK:-/run/lock/miadi/next-build.lock}"
MIADI_BUILD_LOCK_WAITED=0
MIADI_BUILD_LOCK_FD=""

miadi_build_lock_acquire() {
    local kind="$1" project="$2" dist="$3"
    local dir holder started commit
    dir="$(dirname "$MIADI_BUILD_LOCK")"
    if [[ ! -d "$dir" ]]; then
        mkdir -p "$dir" 2>/dev/null && chmod 0777 "$dir" 2>/dev/null || true
    fi
    if [[ ! -e "$MIADI_BUILD_LOCK" ]]; then
        ( umask 000; : >> "$MIADI_BUILD_LOCK" ) 2>/dev/null || true
    fi
    if ! { exec {MIADI_BUILD_LOCK_FD}<>"$MIADI_BUILD_LOCK"; } 2>/dev/null; then
        MIADI_BUILD_LOCK_FD=""
        echo "✗ Cannot open the build lock ${MIADI_BUILD_LOCK}." >&2
        echo "  Set MIADI_BUILD_LOCK to a file every account that builds can write." >&2
        return 1
    fi

    started=$(date +%s)
    if ! flock -n "$MIADI_BUILD_LOCK_FD"; then
        holder="$(head -c 600 "$MIADI_BUILD_LOCK" 2>/dev/null || true)"
        echo "⏳ Another build holds ${MIADI_BUILD_LOCK}:"
        echo "   ${holder:-it has not named itself yet}"
        echo "   Waiting for it to end. This build starts when it does."
        flock "$MIADI_BUILD_LOCK_FD"
    fi
    MIADI_BUILD_LOCK_WAITED=$(( $(date +%s) - started ))
    if (( MIADI_BUILD_LOCK_WAITED > 0 )); then
        echo "✓ Build lock taken after ${MIADI_BUILD_LOCK_WAITED}s"
    fi

    commit="$(git -C "$project" rev-parse --short HEAD 2>/dev/null || echo unknown)"
    printf '%s build by %s (pid %s) of %s into %s, at commit %s, since %s\n' \
        "$kind" "$(id -un)" "$$" "$project" "$dist" "$commit" "$(date '+%Y-%m-%d %H:%M:%S %Z')" \
        > "$MIADI_BUILD_LOCK" 2>/dev/null || true
    return 0
}

miadi_build_lock_release() {
    [[ -n "$MIADI_BUILD_LOCK_FD" ]] || return 0
    # Cleared before the unlock, so a waiter never reads a build that has ended.
    : > "$MIADI_BUILD_LOCK" 2>/dev/null || true
    flock -u "$MIADI_BUILD_LOCK_FD" 2>/dev/null || true
    exec {MIADI_BUILD_LOCK_FD}>&-
    MIADI_BUILD_LOCK_FD=""
}
