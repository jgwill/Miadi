#!/bin/bash
# .github-hooks/handlers/resolve_miaco_bin.sh
# Shared miaco binary discovery — sourced by milestone + milestone_issue_handler.
# Returns the resolved path on stdout; exits non-zero if no candidate found.
#
# Priority order:
#   1. $MIADI_MIACO_BIN (explicit override)
#   2. command -v miaco (PATH lookup)
#   3. nvm-managed node bins (newest first)
#   4. /usr/local/bin/miaco
#   5. /opt/miaco/bin/miaco
#   6. /src/mia-code/miaco/bin/miaco (legacy dev symlink)

resolve_miaco_bin() {
    if [ -n "${MIADI_MIACO_BIN:-}" ] && [ -x "$MIADI_MIACO_BIN" ]; then
        printf '%s\n' "$MIADI_MIACO_BIN"; return 0
    elif command -v miaco >/dev/null 2>&1; then
        command -v miaco; return 0
    fi
    local _candidate
    for _candidate in \
        $(ls -1 /home/*/.nvm/versions/node/*/bin/miaco 2>/dev/null | sort -t/ -k7 -V -r) \
        /usr/local/bin/miaco \
        /opt/miaco/bin/miaco \
        /src/mia-code/miaco/bin/miaco; do
        if [ -x "$_candidate" ]; then printf '%s\n' "$_candidate"; return 0; fi
    done
    return 1
}
