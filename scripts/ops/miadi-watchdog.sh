#!/bin/bash
# miadi-watchdog.sh — restarts :3335 when it is down, and only then (jgwill/Miadi#1021).
#
# miadi-watchdog.timer runs it every 120 s in the service owner's systemd. It
# asks /api/health once. An answer ends the run. Without one it keeps asking:
#
#   nobody listens     for 30 s in a row   the server is stopped   → restart
#   no answer, or an   for 90 s in all     the server is down      → restart
#   error, each time
#   an answer comes    before that         the server is slow      → nothing
#
# One cycle and 90 s is less than two cycles, so a site that is down is
# restarted within two. The first version restarted on one answer slower than
# 8 s: 22 times from 2026-12-20 to 2026-12-23 at 03:20. A restart cuts every
# request under way, so a visitor got an error where the page was only slow.
#
# What it leaves alone
#   - Any mode but prod. It writes what it saw and restarts nothing.
#   - A server that a script is switching: miadi-refresh.sh and miadi-mode.sh
#     hold the lock of miadi-server-lock.sh while they stop, swap and start. The
#     watchdog holds the same lock while it restarts, so neither cuts the other.
#
# What it writes
#   $MIADI_WATCHDOG_LOG, a line per run:
#     [OK]        answered, and how fast
#     [SLOW]      answered late, nothing restarted
#     [SEEN]      down in a mode it does not restart, or it could not look
#     [HELD]      down while a script switches the server
#     [RESTART]   restarted, and why
#     [RECOVERED] answered after the restart, and how long that took
#     [CRITICAL]  no answer after the restart
#   The journal, everything but [OK]. The three lines of a restart are under
#   miadi-server too, beside its own stop and start:
#     journalctl --user -u miadi-server
#
# Usage: miadi-watchdog.sh [--look]
#   --look   ask as a run does, print what a run would do, change and log nothing
#
# This file is installed alone, by miadi-watchdog-install.sh. It sources nothing,
# so a checkout that is moving cannot break it. The mode file and the lock are
# found the way miadi-paths.sh and miadi-server-lock.sh find them, and
# miadi-watchdog.test.mjs holds them together.

set -uo pipefail

OWNER="${MIADI_USER:-mia}"
UNIT="miadi-server"
PORT="${MIADI_PORT:-3335}"
HEALTH_URL="http://localhost:${PORT}/api/health"
LOG="${MIADI_WATCHDOG_LOG:-/var/log/miadi-watchdog.log}"
LOCK="${MIADI_SERVER_LOCK:-/run/lock/miadi/server-switch.lock}"

FIRST_WAIT="${MIADI_WATCHDOG_FIRST_WAIT:-8}"        # the first request of a run
STOPPED_AFTER="${MIADI_WATCHDOG_STOPPED_AFTER:-30}" # nobody listening, in a row
DOWN_AFTER="${MIADI_WATCHDOG_DOWN_AFTER:-90}"       # no good answer, in all
READY_WAIT="${MIADI_WATCHDOG_READY_WAIT:-90}"       # for the answer after a restart

LOOK=false
case "${1:-}" in
    "")        ;;
    --look)    LOOK=true ;;
    -h|--help) sed -n '2,/^set -uo/p' "$0" | grep '^#' | cut -c3-; exit 0 ;;
    *)         echo "Unknown option: $1" >&2; exit 2 ;;
esac

if [[ -z "${MIADI_MODE_FILE:-}" ]] && command -v miadi-config >/dev/null 2>&1; then
    MIADI_MODE_FILE="$(miadi-config get MIADI_MODE_FILE 2>/dev/null)"
fi
MODE_FILE="${MIADI_MODE_FILE:-${MIADI_ETC:-/etc/miadi}/mode}"
if [[ ! -f "$MODE_FILE" && -f /etc/jgwill/miadi/mode ]]; then
    MODE_FILE="/etc/jgwill/miadi/mode"
fi

read_mode() {
    local mode=""
    [[ -r "$MODE_FILE" ]] && mode="$(tr -d '[:space:]' < "$MODE_FILE")"
    echo "${mode:-unknown}"
}

load() { echo "load $(cut -d' ' -f1 /proc/loadavg 2>/dev/null || echo '?') on $(nproc 2>/dev/null || echo '?') processors"; }

# write <word> <text> — the log, and the journal of this unit for all but [OK].
write() {
    if [[ "$LOOK" == true ]]; then
        echo "[$1] $2"
        return
    fi
    { echo "$(date '+%Y-%m-%d %H:%M:%S') [$1] $2" >> "$LOG"; } 2>/dev/null
    [[ "$1" == OK ]] || echo "[$1] $2"
}

# write_restart <priority> <word> <text> — the same, with the journal line filed
# under miadi-server: journalctl -u reads USER_UNIT, and whoever finds the server
# stopped looks there. Printed instead when the journal does not take it.
write_restart() {
    { echo "$(date '+%Y-%m-%d %H:%M:%S') [$2] $3" >> "$LOG"; } 2>/dev/null
    printf 'MESSAGE=[%s] %s\nPRIORITY=%s\nSYSLOG_IDENTIFIER=miadi-watchdog\nUSER_UNIT=%s.service\n' \
        "$2" "$3" "$1" "$UNIT" | logger --journald 2>/dev/null || echo "[$2] $3"
}

sc() {
    local run
    run="/run/user/$(id -u "$OWNER")"
    if [[ "$(id -un)" == "$OWNER" ]]; then
        XDG_RUNTIME_DIR="$run" systemctl --user "$@"
    else
        sudo -n -u "$OWNER" XDG_RUNTIME_DIR="$run" systemctl --user "$@"
    fi
}

# ask <seconds> — sets SAW to ok, refused, silent, error or blind, TOOK and STATUS.
# blind is curl itself failing (127: it is not there). It says nothing about the
# server, so it never leads to a restart.
ask() {
    local out rc
    out="$(curl -s -o /dev/null -w '%{http_code} %{time_total}' --max-time "$1" "$HEALTH_URL" 2>/dev/null)"
    rc=$?
    STATUS="${out%% *}"
    TOOK="${out##* }"
    case "$rc" in
        0)  if [[ "$STATUS" == 2* ]]; then SAW=ok; else SAW=error; fi ;;
        7)  SAW=refused ;;
        18|28|52|55|56) SAW=silent ;;
        *)  SAW=blind; STATUS="$rc" ;;
    esac
}

SECONDS=0
ask "$FIRST_WAIT"
if [[ "$SAW" == ok ]]; then
    write OK "Miadi healthy (${TOOK}s)"
    exit 0
fi

# Not a verdict yet: a busy server answers late, and a server that a person or a
# script restarts is away for a few seconds.
refused_since=""
while :; do
    if [[ "$SAW" == blind ]]; then
        write SEEN "the watchdog could not ask :${PORT} (curl exit ${STATUS}): nothing restarted"
        exit 0
    fi
    if [[ "$SAW" == refused ]]; then
        refused_since="${refused_since:-$SECONDS}"
        if (( SECONDS - refused_since >= STOPPED_AFTER )); then
            reason="nobody listened on :${PORT} for $(( SECONDS - refused_since ))s"
            break
        fi
    else
        refused_since=""
    fi
    left=$(( DOWN_AFTER - SECONDS ))
    if (( left <= 0 )); then
        case "$SAW" in
            error) reason="no good answer from :${PORT} for ${SECONDS}s, the last one was HTTP ${STATUS}" ;;
            *)     reason="no answer from :${PORT} for ${SECONDS}s" ;;
        esac
        break
    fi
    # A refusal and an error come back at once, a silence has already waited.
    [[ "$SAW" == silent ]] || sleep 1
    # One request for all the time left. Cut in shorter ones, a server that needs
    # 35 s for each answer would never be heard. A connection that breaks ends it
    # early, and the next one asks again.
    ask "$left"
    if [[ "$SAW" == ok ]]; then
        write SLOW "answered after ${SECONDS}s ($(load)): nothing restarted"
        exit 0
    fi
done
reason="${reason} ($(load))"

# The lock first, then the mode: miadi-mode.sh changes the mode under the lock.
mkdir -p "$(dirname "$LOCK")" 2>/dev/null && chmod 0777 "$(dirname "$LOCK")" 2>/dev/null
[[ -e "$LOCK" ]] || ( umask 000; : >> "$LOCK" ) 2>/dev/null
if { exec {lock_fd}<>"$LOCK"; } 2>/dev/null; then
    if ! flock -n "$lock_fd"; then
        holder="$(head -c 300 "$LOCK" 2>/dev/null | tr '\n' ' ')"
        write HELD "${reason}: left alone, the server is being switched by ${holder:-a script that has not named itself}"
        exit 0
    fi
fi

mode="$(read_mode)"
if [[ "$mode" != prod ]]; then
    write SEEN "${reason}: nothing restarted, the mode is ${mode}"
    exit 0
fi

# A switch that ended just before the lock was taken has left a server that answers.
ask "$FIRST_WAIT"
if [[ "$SAW" == ok ]]; then
    write SLOW "answered after ${SECONDS}s ($(load)): nothing restarted"
    exit 0
fi

if [[ "$LOOK" == true ]]; then
    write RESTART "would restart ${UNIT}: ${reason}"
    exit 0
fi

[[ -n "${lock_fd:-}" ]] && echo "the watchdog (pid $$), restarting since $(date '+%H:%M:%S')" > "$LOCK" 2>/dev/null
write_restart 4 RESTART "the watchdog restarts ${UNIT}: ${reason}"
sc restart "$UNIT"
restart_rc=$?

SECONDS=0
while (( SECONDS < READY_WAIT )); do
    left=$(( READY_WAIT - SECONDS ))
    ask "$(( left < 10 ? left : 10 ))"
    if [[ "$SAW" == ok ]]; then
        write_restart 5 RECOVERED "${UNIT} answered ${SECONDS}s after the watchdog's restart"
        break
    fi
    [[ "$SAW" == silent ]] || sleep 1
done
if [[ "$SAW" != ok ]]; then
    write_restart 3 CRITICAL "${UNIT} did not answer in the ${SECONDS}s after the watchdog's restart (systemctl exit ${restart_rc}, last seen: ${SAW}). Read: journalctl --user -u ${UNIT} -n 50"
fi
[[ -n "${lock_fd:-}" ]] && : > "$LOCK" 2>/dev/null
exit 0
