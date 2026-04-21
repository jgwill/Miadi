#!/bin/bash
# .github-hooks/handlers/resolve_miaco_bin.sh
# Shared miaco binary discovery — sourced by milestone + milestone_issue_handler.
# Returns the resolved path on stdout; exits non-zero if no candidate found.
#
# Priority order:
#   1. $MIADI_MIACO_BIN (explicit override — trusted as-is, no probe)
#   2. <workspace>/node_modules/.bin/miaco (repo-local; compat-probed)
#   3. $(pwd)/node_modules/.bin/miaco (cwd-local; compat-probed)
#   4. command -v miaco (PATH lookup; compat-probed)
#   5. nvm-managed node bins (all users, newest first; compat-probed)
#   6. /usr/local/bin/miaco (compat-probed)
#   7. /opt/miaco/bin/miaco (compat-probed)
#   8. /src/mia-code/miaco/bin/miaco (legacy dev symlink; compat-probed)
#
# Workspace path:
#   Pass as first argument OR set $WORKSPACE_PATH in the environment before
#   calling.  Used to locate repo-local node_modules/.bin/miaco.

# _probe_miaco_compat <binary>
#   Returns 0 if the binary's "decompose run --help" output lists --child-kind.
#   This confirms support for --child-kind, --meta, and --format json which are
#   all introduced together in the same miaco version.
_probe_miaco_compat() {
    local _bin="$1"
    "$_bin" decompose run --help 2>&1 | grep -q -- '--child-kind'
}

resolve_miaco_bin() {
    local _workspace="${1:-${WORKSPACE_PATH:-}}"

    # 1. Explicit override — caller's choice, trusted without probing
    if [ -n "${MIADI_MIACO_BIN:-}" ] && [ -x "$MIADI_MIACO_BIN" ]; then
        printf '%s\n' "$MIADI_MIACO_BIN"; return 0
    fi

    # 2+3. Repo-local / cwd-local node_modules bin (highest-confidence source)
    local _candidate
    for _candidate in \
        "${_workspace:+${_workspace}/node_modules/.bin/miaco}" \
        "$(pwd)/node_modules/.bin/miaco"; do
        [ -z "$_candidate" ] && continue
        if [ -x "$_candidate" ] && _probe_miaco_compat "$_candidate"; then
            printf '%s\n' "$_candidate"; return 0
        fi
    done

    # 4. PATH lookup — only accept if compat probe passes
    if command -v miaco >/dev/null 2>&1; then
        local _path_bin
        _path_bin=$(command -v miaco)
        if _probe_miaco_compat "$_path_bin"; then
            printf '%s\n' "$_path_bin"; return 0
        fi
    fi

    # 5. nvm-managed node bins (all users, newest version first; compat-probed)
    while IFS= read -r _candidate; do
        if [ -x "$_candidate" ] && _probe_miaco_compat "$_candidate"; then
            printf '%s\n' "$_candidate"; return 0
        fi
    done < <(
        ls -1 /home/*/.nvm/versions/node/*/bin/miaco 2>/dev/null | sort -t/ -k7 -V -r
        ls -1 /root/.nvm/versions/node/*/bin/miaco 2>/dev/null | sort -t/ -k6 -V -r
    )

    # 6-8. Well-known absolute fallbacks
    for _candidate in \
        /usr/local/bin/miaco \
        /opt/miaco/bin/miaco \
        /src/mia-code/miaco/bin/miaco; do
        if [ -x "$_candidate" ] && _probe_miaco_compat "$_candidate"; then
            printf '%s\n' "$_candidate"; return 0
        fi
    done

    return 1
}
