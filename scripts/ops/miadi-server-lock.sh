#!/bin/bash
# miadi-server-lock.sh — one hand on the :3335 server at a time.
#
# Source this, don't execute it. It gives:
#   miadi_server_lock_acquire <who>
#       Takes the lock before a script stops, swaps or restarts miadi-server.
#       Waits when another one holds it, and says which.
#   miadi_server_lock_release
#   MIADI_SERVER_LOCK   the lock file
#
# While it is held, miadi-watchdog.sh leaves the server alone, and while the
# watchdog restarts the server, a switch waits (jgwill/Miadi#1021). It is not the
# build lock: a build runs for minutes while the server still serves, and a
# server that dies during a build must still be restarted.
#
# An flock on an open file, like miadi-build-lock.sh, and in the same directory
# for the same reason. It ends with the process that holds it. The name written in
# the file can stay after that: `flock -n <file> true` says whether it is held.

MIADI_SERVER_LOCK="${MIADI_SERVER_LOCK:-/run/lock/miadi/server-switch.lock}"
MIADI_SERVER_LOCK_FD=""

miadi_server_lock_acquire() {
    local who="$1" dir
    dir="$(dirname "$MIADI_SERVER_LOCK")"
    if [[ ! -d "$dir" ]]; then
        mkdir -p "$dir" 2>/dev/null && chmod 0777 "$dir" 2>/dev/null || true
    fi
    if [[ ! -e "$MIADI_SERVER_LOCK" ]]; then
        ( umask 000; : >> "$MIADI_SERVER_LOCK" ) 2>/dev/null || true
    fi
    if ! { exec {MIADI_SERVER_LOCK_FD}<>"$MIADI_SERVER_LOCK"; } 2>/dev/null; then
        # The switch goes on: a build that is ready is worth more than the lock.
        MIADI_SERVER_LOCK_FD=""
        echo "⚠ Cannot open ${MIADI_SERVER_LOCK}: the watchdog does not know the server is being switched." >&2
        return 0
    fi
    if ! flock -n "$MIADI_SERVER_LOCK_FD"; then
        echo "⏳ The server is held by $(head -c 300 "$MIADI_SERVER_LOCK" 2>/dev/null || true)"
        echo "   Waiting for it to end."
        flock "$MIADI_SERVER_LOCK_FD"
    fi
    printf '%s (%s, pid %s), since %s\n' "$who" "$(id -un)" "$$" "$(date '+%H:%M:%S')" \
        > "$MIADI_SERVER_LOCK" 2>/dev/null || true
    return 0
}

miadi_server_lock_release() {
    [[ -n "$MIADI_SERVER_LOCK_FD" ]] || return 0
    : > "$MIADI_SERVER_LOCK" 2>/dev/null || true
    flock -u "$MIADI_SERVER_LOCK_FD" 2>/dev/null || true
    exec {MIADI_SERVER_LOCK_FD}>&-
    MIADI_SERVER_LOCK_FD=""
}
