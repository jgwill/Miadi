#!/bin/bash
# fn_tide.sh — bash wrappers around the Miadi /api/tide/* HTTP surface.
#
# These wrap the Next.js routes (NOT the `tide` CLI directly): the web app is the
# single typed boundary (@miadi/tide) to the ironsilk `tide` runtime. Source this
# file, then call the functions. Each function supports --help.
#
#   source scripts/fn_tide.sh
#   tide_help                 # list everything
#   tide_health               # which transport is live (socket vs cli) + daemon ping
#   tide_context              # full live snapshot
#   tide_terminals            # current tmux terminal inventory
#   tide_detect --cwd "$PWD"  # read-only domain detection for a path/pane
#   tide_peek 56 80           # scrollback for pane %56, 80 lines
#   tide_steer 56 "continue"  # build a reviewed steer PROPOSAL (no send)
#   tide_send 56 "continue"   # GUARDED send (controller mode on the runtime side)
#
# Base URL: $TIDE_API_BASE (default http://localhost:3335 — `pnpm dev` port).
# Pretty output via `jq` when present; raw JSON otherwise.

export TIDE_API_BASE="${TIDE_API_BASE:-http://localhost:3335}"

# ── internal helpers ─────────────────────────────────────────────────────────

_tide_jq() { if command -v jq >/dev/null 2>&1; then jq .; else cat; fi; }

_tide_get() {
        # _tide_get <path-with-query>
        curl -sS "${TIDE_API_BASE}$1" | _tide_jq
}

_tide_get_params() {
        # _tide_get_params <path> [curl -G params...]
        local path="$1"; shift
        curl -sS -G "${TIDE_API_BASE}${path}" "$@" | _tide_jq
}

_tide_token() {
        # Resolve the writer token: environment first, then the repo .env, then
        # /src/_env.sh — the same order as scripts/stc-triage-key.sh, so the token
        # never has to be typed into a shell or pasted into a pane.
        # POST /api/tide/steer types keystrokes into a live pane, so it is gated in
        # production. Ref: jgwill/Miadi#559
        if [ -n "${MIADI_API_TOKEN_WRITER:-}" ]; then
                printf '%s' "$MIADI_API_TOKEN_WRITER"; return 0
        fi
        local script_dir repo_root tok=""
        script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
        repo_root="$(dirname "$script_dir")"
        if [ -f "$repo_root/.env" ]; then
                tok=$(grep -E '^MIADI_API_TOKEN_WRITER=' "$repo_root/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
        fi
        if [ -z "$tok" ] && [ -f /src/_env.sh ]; then
                # shellcheck disable=SC1091
                tok=$( . /src/_env.sh 2>/dev/null; printf '%s' "${MIADI_API_TOKEN_WRITER:-}" )
        fi
        printf '%s' "$tok"
}

_tide_post() {
        # _tide_post <path> <json-body>
        local tok; tok="$(_tide_token)"
        if [ -z "$tok" ]; then
                echo "⚠ no MIADI_API_TOKEN_WRITER available — /api/tide/steer will answer 401 in production." >&2
                echo "  export it, or add it to the repo .env. Ref: jgwill/Miadi#559" >&2
        fi
        curl -sS -X POST "${TIDE_API_BASE}$1" \
                -H "Content-Type: application/json" \
                -H "Authorization: Bearer ${tok}" \
                -d "$2" | _tide_jq
}

_tide_json_body() {
        # _tide_json_body <pane> <message> <execute:true|false> -> stdout JSON
        # jq builds it safely (escaping); printf fallback if jq is absent.
        local pane="$1" msg="$2" exec="$3"
        if command -v jq >/dev/null 2>&1; then
                jq -nc --arg pane "$pane" --arg message "$msg" --argjson execute "$exec" \
                        '{pane:$pane, message:$message, execute:$execute}'
        else
                local esc="${msg//\\/\\\\}"; esc="${esc//\"/\\\"}"
                printf '{"pane":"%s","message":"%s","execute":%s}' "$pane" "$esc" "$exec"
        fi
}

# ── tide_health → GET /api/tide/health ───────────────────────────────────────

tide_health() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ]; then
                cat <<'EOF'
tide_health — operator-cockpit transport status.
  GET /api/tide/health
  Shows which transport getContext() will serve from (selected vs EFFECTIVE:
  socket only if the daemon also answered ping), socket path/availability,
  daemon ping ok/error, and the cli fallback posture.
Usage: tide_health
EOF
                return 0
        fi
        _tide_get "/api/tide/health"
}

# ── tide_context → GET /api/tide/context ─────────────────────────────────────

tide_context() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ]; then
                cat <<'EOF'
tide_context — full live context snapshot (R2): all tmux panes grouped by domain.
  GET /api/tide/context   (daemon socket when up, CLI fallback otherwise)
Usage: tide_context
  The route takes no params (snapshot is global). Filter client-side, e.g.:
    tide_context | jq '.terminals[] | select(.domain_id=="miadi")'
    tide_context | jq '.domain_summary'
EOF
                return 0
        fi
        _tide_get "/api/tide/context"
}

# ── tide_terminals → GET /api/tide/terminals ────────────────────────────────

tide_terminals() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ]; then
                cat <<'EOF'
tide_terminals — read-only tmux terminal inventory for operator recovery.
  GET /api/tide/terminals[?domain=<id>]
Usage: tide_terminals [domain]
  [domain] optional domain id filter, e.g. tide_terminals miadi
EOF
                return 0
        fi
        local domain="${1:-}"
        if [ -n "$domain" ]; then
                _tide_get_params "/api/tide/terminals" --data-urlencode "domain=${domain}"
        else
                _tide_get "/api/tide/terminals"
        fi
}

# ── tide_detect → GET /api/tide/detect ──────────────────────────────────────

tide_detect() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ]; then
                cat <<'EOF'
tide_detect — read-only domain detection for a cwd and/or tmux pane.
  GET /api/tide/detect?cwd=<path>&pane=<n|%n>
Usage:
  tide_detect [--cwd <path>] [--pane <n|%n>]
Examples:
  tide_detect --cwd "$PWD"
  tide_detect --pane 56
  tide_detect --cwd "$PWD" --pane %56
EOF
                return 0
        fi

        local cwd="" pane=""
        while [ "$#" -gt 0 ]; do
                case "$1" in
                        --cwd) cwd="${2:-}"; shift 2 ;;
                        --pane) pane="${2:-}"; shift 2 ;;
                        *)
                                echo "tide_detect: unknown argument '$1'" >&2
                                tide_detect --help >&2
                                return 2
                                ;;
                esac
        done

        local params=()
        [ -n "$cwd" ] && params+=(--data-urlencode "cwd=${cwd}")
        [ -n "$pane" ] && params+=(--data-urlencode "pane=${pane}")
        _tide_get_params "/api/tide/detect" "${params[@]}"
}

# ── planned surfaces: help-complete stubs ───────────────────────────────────

tide_sessions() {
        cat <<'EOF'
tide_sessions — planned wrapper for /api/tide/sessions.
Status: scaffold only. This route is tracked by jgwill/Miadi#384.
EOF
}

tide_mode() {
        cat <<'EOF'
tide_mode — planned wrapper for /api/tide/mode.
Status: scaffold only. This route is tracked by jgwill/Miadi#384.
EOF
}

# ── tide_peek → GET /api/tide/peek ───────────────────────────────────────────

tide_peek() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ] || [ -z "$1" ]; then
                cat <<'EOF'
tide_peek — read a pane's scrollback WITHOUT attaching.
  GET /api/tide/peek?pane=<n>&lines=<n>
Usage: tide_peek <pane> [lines]
  <pane>  numeric tmux pane index, WITHOUT the leading % (e.g. 56)
  [lines] 1..200 (default 30)
Example: tide_peek 56 80
EOF
                return 0
        fi
        local pane="$1" lines="${2:-30}"
        if ! [[ "$pane" =~ ^[0-9]+$ ]]; then
                echo "tide_peek: pane must be a numeric index without % (got '$pane')" >&2; return 2
        fi
        _tide_get "/api/tide/peek?pane=${pane}&lines=${lines}"
}

# ── tide_steer → POST /api/tide/steer (proposal) ─────────────────────────────

tide_steer() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ] || [ -z "$1" ] || [ -z "$2" ]; then
                cat <<'EOF'
tide_steer — build a REVIEWED steer proposal for a pane. Nothing is sent.
  POST /api/tide/steer  {pane, message}
Usage: tide_steer <pane> <message>
  <pane>     numeric tmux pane index without % (e.g. 56)
  <message>  steer text (<=2000 chars). Quote it.
Example: tide_steer 56 "continue from the visible checkpoint"
Then review the proposal and, if good, run: tide_send <pane> <message>
EOF
                return 0
        fi
        local pane="$1"; shift
        local msg="$*"
        if ! [[ "$pane" =~ ^[0-9]+$ ]]; then
                echo "tide_steer: pane must be a numeric index without % (got '$pane')" >&2; return 2
        fi
        _tide_post "/api/tide/steer" "$(_tide_json_body "$pane" "$msg" false)"
}

# ── tide_send → POST /api/tide/steer (execute:true, guarded) ─────────────────

tide_send() {
        if [ "$1" == "--help" ] || [ "$1" == "-h" ] || [ -z "$1" ] || [ -z "$2" ]; then
                cat <<'EOF'
tide_send — GUARDED send: actually delivers the steer to the pane.
  POST /api/tide/steer  {pane, message, execute:true}
  Requires controller mode on the runtime side; observer mode will refuse.
Usage: tide_send <pane> <message>
Example: tide_send 56 "continue"
WARNING: this writes keystrokes into a live agent's terminal. Preview first
         with tide_steer.
EOF
                return 0
        fi
        local pane="$1"; shift
        local msg="$*"
        if ! [[ "$pane" =~ ^[0-9]+$ ]]; then
                echo "tide_send: pane must be a numeric index without % (got '$pane')" >&2; return 2
        fi
        _tide_post "/api/tide/steer" "$(_tide_json_body "$pane" "$msg" true)"
}

# ── tide_help ────────────────────────────────────────────────────────────────

tide_help() {
        cat <<EOF
fn_tide.sh — wrappers around the Miadi /api/tide/* surface
  base URL: \$TIDE_API_BASE = ${TIDE_API_BASE}

  tide_health             transport status (socket vs cli) + daemon ping
  tide_context            full live snapshot (panes by domain)
  tide_terminals [domain] read-only tmux terminal inventory
  tide_detect [opts]      read-only domain detection for cwd/pane
  tide_sessions           planned sessions wrapper stub
  tide_mode               planned mode wrapper stub
  tide_peek <pane> [n]    read pane scrollback without attaching
  tide_steer <pane> <msg> build a reviewed proposal (no send)
  tide_send  <pane> <msg> guarded send (controller mode required)

  Every function takes --help. Output is pretty-printed when jq is installed.
  Override the target host:  export TIDE_API_BASE=https://your.host
EOF
}

# If executed (not sourced), behave as a dispatcher: fn_tide.sh <fn> [args...]
if [ "${BASH_SOURCE[0]}" == "${0}" ]; then
        cmd="${1:-tide_help}"; shift 2>/dev/null
        case "$cmd" in
                health|context|terminals|detect|sessions|mode|peek|steer|send|help) "tide_$cmd" "$@" ;;
                tide_health|tide_context|tide_terminals|tide_detect|tide_sessions|tide_mode|tide_peek|tide_steer|tide_send|tide_help) "$cmd" "$@" ;;
                -h|--help|"") tide_help ;;
                *) echo "unknown command: $cmd" >&2; tide_help; exit 1 ;;
        esac
fi
