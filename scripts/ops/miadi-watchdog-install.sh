#!/bin/bash
# miadi-watchdog-install.sh — puts miadi-watchdog.sh in service, and goes back.
#
# miadi-watchdog.service runs /etc/jgwill/miadi-watchdog.sh, which root owns.
# This replaces that one file. The units, the timer and the server are not
# touched: the timer's next run, two minutes later at most, reads the new file.
#
# Usage: sudo scripts/ops/miadi-watchdog-install.sh <command> [--dest <folder>]
#   install   keep the present script beside it as miadi-watchdog.previous.sh,
#             and put this checkout's version in its place
#   back      put miadi-watchdog.previous.sh in its place again
#   status    say which version is in service
#   --dest    another folder than /etc/jgwill, to try it without root
#
# Each file arrives by a rename, so a run under way keeps the file it started with.

set -euo pipefail

SOURCE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/miadi-watchdog.sh"
DEST="/etc/jgwill"
COMMAND=""

while [[ $# -gt 0 ]]; do
    case "$1" in
        install|back|status) COMMAND="$1"; shift ;;
        --dest) [[ $# -ge 2 ]] || { echo "--dest needs a folder" >&2; exit 2; }; DEST="$2"; shift 2 ;;
        *) COMMAND=""; break ;;
    esac
done
if [[ -z "$COMMAND" ]]; then
    sed -n '2,/^set -euo/p' "$0" | grep '^#' | cut -c3- >&2
    exit 2
fi

PRESENT="${DEST}/miadi-watchdog.sh"
PREVIOUS="${DEST}/miadi-watchdog.previous.sh"

[[ -d "$DEST" ]] || { echo "✗ No folder ${DEST}" >&2; exit 1; }
if [[ "$COMMAND" != status && "$DEST" == /etc/jgwill && "$(id -u)" != 0 ]]; then
    echo "✗ ${PRESENT} belongs to root: run this with sudo." >&2
    exit 1
fi

# put <from> <to>
put() {
    local tmp
    tmp="$(mktemp "${2}.XXXXXX")"
    cat "$1" > "$tmp"
    chmod 755 "$tmp"
    mv -f "$tmp" "$2"
}

same() { [[ -f "$1" && -f "$2" ]] && cmp -s "$1" "$2"; }

case "$COMMAND" in
    install)
        bash -n "$SOURCE"
        if same "$SOURCE" "$PRESENT"; then
            echo "✓ This version is already in service at ${PRESENT}. Nothing changed."
            exit 0
        fi
        if [[ -f "$PRESENT" ]]; then
            put "$PRESENT" "$PREVIOUS"
            echo "✓ The present script is kept at ${PREVIOUS}"
        fi
        put "$SOURCE" "$PRESENT"
        echo "✓ In service at the timer's next run: ${PRESENT}"
        echo "  See it:  tail -3 /var/log/miadi-watchdog.log   (an [OK] line of this version says how fast the site answered)"
        [[ -f "$PREVIOUS" ]] && echo "  Go back: sudo $(realpath "$0") back"
        ;;
    back)
        [[ -f "$PREVIOUS" ]] || { echo "✗ No ${PREVIOUS}: there is nothing to go back to. Nothing changed." >&2; exit 1; }
        if same "$PREVIOUS" "$PRESENT"; then
            echo "✓ The previous script is already in service at ${PRESENT}. Nothing changed."
            exit 0
        fi
        put "$PREVIOUS" "$PRESENT"
        echo "✓ The previous script is in service again at the timer's next run: ${PRESENT}"
        ;;
    status)
        if same "$SOURCE" "$PRESENT"; then
            echo "in service: the version of this checkout"
        elif same "$PREVIOUS" "$PRESENT"; then
            echo "in service: the previous script (${PREVIOUS})"
        elif [[ -f "$PRESENT" ]]; then
            echo "in service: a script that is neither this checkout's nor the previous one"
        else
            echo "in service: nothing, ${PRESENT} is not there"
        fi
        ;;
esac
exit 0
