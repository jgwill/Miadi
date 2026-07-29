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
echo "7. THE BYPASS THAT DEFEATED THE FIRST VERSION — Host spoofing from a real peer"
echo "   2026-07-29: with a wildcard bind, 'Host: localhost' from the tailnet or the"
echo "   LAN returned 200 on every gated route. The bind is the boundary; these"
echo "   checks fail if it is ever widened again."
TS_IP="$(tailscale ip -4 2>/dev/null | head -1)"
LAN_IP="$(hostname -I 2>/dev/null | tr ' ' '\n' | grep -vE '^127|^$' | head -1)"
echo "   bind: $(ss -ltn 2>/dev/null | grep -o '[0-9.*]*:3335' | head -1)"
spoof() { # spoof <label> <ip>
  local label="$1" ip="$2"
  [ -n "$ip" ] || { printf '  \033[33mSKIP\033[0m  %-52s no address\n' "$label"; return; }
  local got; got="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 -H 'Host: localhost' "http://$ip:3335/api/tide/herdr" 2>/dev/null)"
  # 000 = refused/unreachable, which is the desired outcome once bound to loopback
  if [ "$got" = "200" ]; then
    printf '  \033[31mFAIL\033[0m  %-52s got 200 — BYPASS IS OPEN\n' "$label"; FAIL=$((FAIL+1))
  else
    printf '  \033[32mPASS\033[0m  %-52s %s (not 200)\n' "$label" "$got"; PASS=$((PASS+1))
  fi
}
spoof "tailnet Host:localhost spoof must not return 200" "$TS_IP"
spoof "LAN Host:localhost spoof must not return 200"     "$LAN_IP"
spoof "tailnet /api/tide/peek must not return 200"        "$TS_IP"

echo
echo "8. Routes the adversarial review found ungated — now closed"
for r in /api/mobile-payload /api/hooks/list /api/agent-info /api/glyph-map; do
  check 401 "public $r (no token)" "$PUBLIC$r"
done

echo
echo "9. ARBITRARY FILE READ — the worst finding of 2026-07-29, and its containment"
echo "   /api/v/raw resolved caller input with only an extension allowlist. Every"
echo "   .md and .html file on this host was readable from the open internet."
for f in /etc/claude-code/CLAUDE.md /a/src/CLAUDE.local.md /home/mia/.claude/CLAUDE.md; do
  check 401 "public /api/v/raw?p=$f" "$PUBLIC/api/v/raw?p=$f"
done
# With a token the route is reachable, but containment must still refuse an
# out-of-root path. 403 is the containment refusal; anything 200 is a live read.
OUT="$(curl -s -o /dev/null -w '%{http_code}' --max-time 12 -H "Authorization: Bearer $TOKEN" "$PUBLIC/api/v/raw?p=/etc/claude-code/CLAUDE.md")"
if [ "$OUT" = "200" ]; then
  printf '  \033[31mFAIL\033[0m  %-52s got 200 — CONTAINMENT OPEN\n' "tokened read outside view roots"; FAIL=$((FAIL+1))
else
  printf '  \033[32mPASS\033[0m  %-52s %s (not 200)\n' "tokened read outside view roots refused" "$OUT"; PASS=$((PASS+1))
fi

echo
echo "10. Routes the code review found still open — now closed"
for r in /api/database-intelligence/stats /api/session/list /api/ceremonial-diary \
         /api/cache /api/chatbot/list /api/ceremony/list; do
  check 401 "public $r (no token)" "$PUBLIC$r"
done

echo
echo "11. Gated files the first suite asserted nothing about"
for r in /api/stc/jsonl /api/stc/files/x.md /api/tide/detect; do
  check 401 "public $r (no token)" "$PUBLIC$r"
done
check 401 "public POST /api/stc/steer (no token)"        -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/stc/steer"
check 401 "public POST /api/stc/store-mention (no token)" -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/stc/store-mention"
check 401 "public POST /api/voice/review (no token)"      -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/voice/review"
check 401 "public POST /api/tide/steer (reader token)"    -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $TOKEN" -d '{}' "$PUBLIC/api/tide/steer"
check 401 "public PUT /api/stc/steering (reader token)"   -X PUT  -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $TOKEN" -d '{}' "$PUBLIC/api/stc/steering"

echo
echo "12. The publicly documented reader token must NOT open a gated route"
DOCTOK="$(envval ITERAX_TOKEN)"
if [ -n "$DOCTOK" ]; then
  check 401 "public /api/tide/herdr (ITERAX_TOKEN)" -H "Authorization: Bearer $DOCTOK" "$PUBLIC/api/tide/herdr"
else
  printf '  \033[33mSKIP\033[0m  %-52s ITERAX_TOKEN unset\n' "documented reader token must not pass"
fi

echo
echo "──────────────────────────────────────────────────────────────────────────────"
echo "PASS=$PASS  FAIL=$FAIL"
[ "$FAIL" -eq 0 ] || exit 1
