#!/bin/bash
# .github-hooks/handlers/resolve_engine_bin.sh
# Shared engine binary discovery — sourced by milestone + milestone_issue_handler.
#
# Provides two public functions:
#   resolve_engine_bin <engine>
#       Returns the absolute path for <engine> binary (claude|copilot|codex|gemini).
#       Prints the path to stdout; exits non-zero if no candidate found.
#       Priority:
#         1. MIA_CODE_<ENGINE>_BIN environment variable (explicit override)
#         2. command -v <binary> (current PATH lookup)
#         3. nvm-managed node bins (all users, newest version first)
#         4. Well-known absolute fallbacks per engine
#
#   export_engine_bins
#       Resolves all known engines and exports MIA_CODE_*_BIN env vars.
#       Call this once before invoking miaco to ensure engine binaries are
#       discoverable in PATH-restricted (webhook server) contexts.

# ─── Per-engine candidate lists ────────────────────────────────────────────
# Each engine has known absolute fallback locations that are independent of
# the current PATH or nvm activation.

_nvm_bins_for() {
    # Emit nvm bin paths for binary $1 across all users, newest node version first.
    # Path structures differ:
    #   /home/<user>/.nvm/versions/node/<ver>/bin/<bin>  → version at field 7 (1-indexed)
    #   /root/.nvm/versions/node/<ver>/bin/<bin>          → version at field 6
    local _bin="$1"
    ls -1 /home/*/.nvm/versions/node/*/bin/"${_bin}" 2>/dev/null | \
        sort -t/ -k7 -V -r
    ls -1 /root/.nvm/versions/node/*/bin/"${_bin}" 2>/dev/null | \
        sort -t/ -k6 -V -r
}

resolve_engine_bin() {
    local engine="${1:-}"
    if [ -z "$engine" ]; then
        return 1
    fi

    # Map engine name → binary name + env var key
    local _binary _env_var
    case "$engine" in
        claude)  _binary="claude";  _env_var="MIA_CODE_CLAUDE_BIN"  ;;
        copilot) _binary="copilot"; _env_var="MIA_CODE_COPILOT_BIN" ;;
        codex)   _binary="codex";   _env_var="MIA_CODE_CODEX_BIN"   ;;
        gemini)  _binary="gemini";  _env_var="MIA_CODE_GEMINI_BIN"  ;;
        hermes)  _binary="hermes";  _env_var="MIA_CODE_HERMES_BIN"  ;;
        *)       return 1 ;;
    esac

    # 1. Explicit override via env var
    local _override
    _override="${!_env_var:-}"
    if [ -n "$_override" ] && [ -x "$_override" ]; then
        printf '%s\n' "$_override"; return 0
    fi

    # 2. Current PATH lookup
    if command -v "$_binary" >/dev/null 2>&1; then
        command -v "$_binary"; return 0
    fi

    # 3. nvm-managed bins (all users, newest first)
    local _candidate
    while IFS= read -r _candidate; do
        if [ -x "$_candidate" ]; then
            printf '%s\n' "$_candidate"; return 0
        fi
    done < <(_nvm_bins_for "$_binary")

    # 4. Well-known absolute fallbacks per engine
    local _fallbacks=()
    case "$engine" in
        claude)
            _fallbacks=(
                "/home/mia/.local/bin/claude"
                "/home/jgi/.local/bin/claude"
                "/usr/local/bin/claude"
                "/opt/claude/bin/claude"
            )
            ;;
        copilot)
            _fallbacks=(
                "/usr/local/bin/copilot"
                "/opt/copilot/bin/copilot"
            )
            ;;
        codex)
            _fallbacks=(
                "/usr/local/bin/codex"
                "/opt/codex/bin/codex"
            )
            ;;
        gemini)
            _fallbacks=(
                "/home/mia/.local/bin/gemini"
                "/home/jgi/.local/bin/gemini"
                "/usr/local/bin/gemini"
                "/opt/gemini/bin/gemini"
            )
            ;;
        hermes)
            _fallbacks=(
                "/home/mia/.local/bin/hermes"
                "/home/mia/.hermes/hermes-agent/venv/bin/hermes"
                "/usr/local/bin/hermes"
            )
            ;;
    esac

    for _candidate in "${_fallbacks[@]}"; do
        if [ -x "$_candidate" ]; then
            printf '%s\n' "$_candidate"; return 0
        fi
    done

    return 1
}

export_engine_bins() {
    # Resolve and export MIA_CODE_*_BIN for all engines.
    # Only sets the var if we find an actual binary (avoids overwriting a
    # user-provided override with an empty string).
    local _resolved

    _resolved=$(resolve_engine_bin claude 2>/dev/null) && \
        export MIA_CODE_CLAUDE_BIN="$_resolved" || true

    _resolved=$(resolve_engine_bin copilot 2>/dev/null) && \
        export MIA_CODE_COPILOT_BIN="$_resolved" || true

    _resolved=$(resolve_engine_bin codex 2>/dev/null) && \
        export MIA_CODE_CODEX_BIN="$_resolved" || true

    _resolved=$(resolve_engine_bin gemini 2>/dev/null) && \
        export MIA_CODE_GEMINI_BIN="$_resolved" || true

    _resolved=$(resolve_engine_bin hermes 2>/dev/null) && \
        export MIA_CODE_HERMES_BIN="$_resolved" || true
}
