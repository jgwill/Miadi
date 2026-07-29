#!/usr/bin/env bash
# Verify the MIADI API gate: loopback admitted, public refused, token accepted.
#
# Written 2026-07-29 alongside lib/api-gate.ts. The gate exists because
# /api/tide/herdr, /api/tide/context and /api/stc/mentions were verified
# answering 200 from the open internet, unauthenticated, through the ngrok
# tunnel. This script is what proves the gate closed that and broke nothing.
#
# Usage:  scripts/verify-api-gate.sh [public-base-url]
# Reads MIADI_API_TOKEN / MIADI_API_TOKEN_WRITER from .env when not exported.

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL="http://localhost:3335"
PUBLIC="${1:-https://heartily-optimum-bobcat.ngrok-free.app}"

envval() { grep -E "^$1=" "$REPO_ROOT/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"'\r'; }
TOKEN="${MIADI_API_TOKEN:-$(envval MIADI_API_TOKEN)}"
WRITER="${MIADI_API_TOKEN_WRITER:-$(envval MIADI_API_TOKEN_WRITER)}"

PASS=0; FAIL=0
code() { curl -s -o /dev/null -w '%{http_code}' --max-time 20 "$@"; }

check() { # check <expected> <label> <curl args...>
  local want="$1" label="$2"; shift 2
  local got; got="$(code "$@")"
  if [ "$got" = "$want" ]; then
    printf '  \033[32mPASS\033[0m  %-52s %s\n' "$label" "$got"; PASS=$((PASS+1))
  else
    printf '  \033[31mFAIL\033[0m  %-52s got %s, want %s\n' "$label" "$got" "$want"; FAIL=$((FAIL+1))
  fi
}

echo "── gate verification $(date -u +%Y-%m-%dT%H:%M:%SZ) ───────────────────────────"
[ -n "$TOKEN" ] && echo "MIADI_API_TOKEN: present (${#TOKEN} chars)" || echo "MIADI_API_TOKEN: MISSING"
[ -n "$WRITER" ] && echo "MIADI_API_TOKEN_WRITER: present (${#WRITER} chars)" || echo "MIADI_API_TOKEN_WRITER: MISSING"

echo
echo "1. LOOPBACK must still be admitted — the Cockpit page and the hooks depend on it"
for r in /api/tide/herdr /api/tide/context /api/tide/health /api/tide/terminals \
         /api/stc/mentions /api/stc/stats /api/stc/triage /api/stc/steering /api/stc/workspaces; do
  check 200 "local $r" "$LOCAL$r"
done

echo
echo "2. PUBLIC without a token must be refused — this is the exposure that was open"
for r in /api/tide/herdr /api/tide/context /api/tide/health /api/tide/terminals /api/tide/peek \
         /api/stc/mentions /api/stc/stats /api/stc/triage /api/stc/steering /api/stc/workspaces /api/stc/charts; do
  check 401 "public $r (no token)" "$PUBLIC$r"
done

echo
echo "3. PUBLIC with a valid token must be admitted, by all three carriers"
check 200 "public /api/tide/herdr (Bearer)"      -H "Authorization: Bearer $TOKEN" "$PUBLIC/api/tide/herdr"
check 200 "public /api/tide/herdr (x-miadi-token)" -H "x-miadi-token: $TOKEN"     "$PUBLIC/api/tide/herdr"
check 200 "public /api/stc/mentions (?token=)"   "$PUBLIC/api/stc/mentions?token=$TOKEN"

echo
echo "4. A wrong token must be refused, and a reader token must not pass a writer gate"
check 401 "public /api/tide/herdr (wrong token)" -H "Authorization: Bearer not-the-token" "$PUBLIC/api/tide/herdr"
check 401 "public POST /api/voice/publish (reader token)" -X POST \
      -H "Content-Type: application/json" -H "Authorization: Bearer $TOKEN" \
      -d '{"text":"gate probe — must not publish"}' "$PUBLIC/api/voice/publish"

echo
echo "5. Surfaces that must stay OPEN — voice reads for the walk, webhooks for GitHub"
check 200 "public /api/voice/messages (read stays open)" "$PUBLIC/api/voice/messages"

echo
echo "6. The agent execute gate that predates this work must still hold"
check 401 "local POST /api/agent/execute" -X POST -H 'Content-Type: application/json' -d '{}' "$LOCAL/api/agent/execute"

echo
echo "──────────────────────────────────────────────────────────────────────────────"
echo "PASS=$PASS  FAIL=$FAIL"
[ "$FAIL" -eq 0 ] || exit 1
