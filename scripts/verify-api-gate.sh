#!/usr/bin/env bash
# Verify the MIADI API gate: loopback admitted, public refused, token accepted.
#
# Written 2026-07-29 alongside lib/api-gate.ts. The gate exists because
# /api/tide/herdr, /api/tide/context and /api/stc/mentions were verified
# answering 200 from the open internet, unauthenticated, through the ngrok
# tunnel. This script is what proves the gate closed that and broke nothing.
#
# Usage:  scripts/verify-api-gate.sh [public-base-url]
# Reads MIADI_API_TOKEN_READER / MIADI_API_TOKEN_WRITER from .env when not exported.
#
# 2026-08-03: the portal's eight token names collapsed to two (lib/api-tokens.ts).
# 2026-10-01: the browser mirror NEXT_PUBLIC_MIADI_API_TOKEN_READER is gone
# (jgwill/Miadi#712). It was served to every visitor and opened the reader
# tier. Section 12 proves it stays unset.

set -uo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
LOCAL="${MIADI_GATE_LOCAL:-http://localhost:3335}"
PUBLIC="${1:-https://heartily-optimum-bobcat.ngrok-free.app}"

envval() { grep -E "^$1=" "$REPO_ROOT/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"'\r'; }
TOKEN="${MIADI_API_TOKEN_READER:-$(envval MIADI_API_TOKEN_READER)}"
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
[ -n "$TOKEN" ] && echo "MIADI_API_TOKEN_READER: present (${#TOKEN} chars)" || echo "MIADI_API_TOKEN_READER: MISSING"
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
echo "5. The voice ledger is closed to strangers; one episode's projection stays as public as its room (#712)"
check 401 "public /api/voice/messages (ledger, no token)" "$PUBLIC/api/voice/messages"
check 200 "public /api/voice/messages (reader token)" -H "Authorization: Bearer $TOKEN" "$PUBLIC/api/voice/messages"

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
for f in /etc/claude-code/CLAUDE.md /a/src/AGENTS.md /home/mia/.claude/CLAUDE.md; do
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
         /api/cache /api/chatbot/list /api/ceremony/list \
         /api/ceremony/00000000-0000-4000-8000-000000000000/glance; do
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
check 401 "public POST /api/tide/companion (no token)"    -X POST -H 'Content-Type: application/json' -d '{}' "$PUBLIC/api/tide/companion"
check 401 "public POST /api/tide/companion (reader token)" -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $TOKEN" -d '{}' "$PUBLIC/api/tide/companion"
check 401 "public GET /api/tide/companion/running (no token)" "$PUBLIC/api/tide/companion/running?episode=1"
check 403 "public GET /api/tide/companion/running (reader token)" -H "Authorization: Bearer $TOKEN" "$PUBLIC/api/tide/companion/running?episode=1"
check 401 "public PUT /api/stc/steering (reader token)"   -X PUT  -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $TOKEN" -d '{}' "$PUBLIC/api/stc/steering"

echo
echo "12. No reader token is shipped to browsers (jgwill/Miadi#712)"
if [ -n "$(envval NEXT_PUBLIC_MIADI_API_TOKEN_READER)" ]; then
  printf '  \033[31mFAIL\033[0m  %-52s set in .env\n' "NEXT_PUBLIC_MIADI_API_TOKEN_READER must be unset"; FAIL=$((FAIL+1))
else
  printf '  \033[32mPASS\033[0m  %-52s unset\n' "no browser-shipped reader token"; PASS=$((PASS+1))
fi
echo
echo "13. SYMLINK ESCAPE — an allowlist compared against an unresolved path is decoration"
echo "   Proven 2026-07-29 against the first containment: a link inside a permitted"
echo "   root, pointed outside it, returned 200. Roots and targets now both realpath."
LINK="$REPO_ROOT/tmp/verify-escape-probe.md"
mkdir -p "$REPO_ROOT/tmp" && ln -sfn /etc/claude-code/CLAUDE.md "$LINK" 2>/dev/null
ESC="$(curl -s -o /dev/null -w '%{http_code}' --max-time 12 "$LOCAL/api/v/raw?p=$LINK")"
if [ "$ESC" = "200" ]; then
  printf '  \033[31mFAIL\033[0m  %-52s got 200 — SYMLINK ESCAPE OPEN\n' "symlink out of root must be refused"; FAIL=$((FAIL+1))
else
  printf '  \033[32mPASS\033[0m  %-52s %s (not 200)\n' "symlink out of root refused" "$ESC"; PASS=$((PASS+1))
fi
rm -f "$LINK"
# A configured root must genuinely be readable, or the allowlist is theatre.
CHRON="$(ls /srv/miadi/episodes/miadi-chronicle/*/episode.yaml 2>/dev/null | head -1)"
CHRON_MD="$(ls /srv/miadi/episodes/miadi-chronicle/*/*.md 2>/dev/null | head -1)"
if [ -n "$CHRON_MD" ]; then
  check 200 "local read inside configured chronicle root" "$LOCAL/api/v/raw?p=$CHRON_MD"
else
  printf '  \033[33mSKIP\033[0m  %-52s no .md found under the chronicle root\n' "configured root readable"
fi

echo
echo "14. THE DOOR ONTO THE ALLOWLIST — most privileged surface added today"
check 401 "public GET /api/view-roots (no token)"  "$PUBLIC/api/view-roots"
check 200 "local GET /api/view-roots"              "$LOCAL/api/view-roots"
# A reader token must not be able to widen what the viewer may read.
check 401 "local POST /api/view-roots (reader token)" -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $TOKEN" -d '{"path":"/srv/miadi/episodes","why":"reader must be refused"}' \
      "$LOCAL/api/view-roots"
# Even the writer token must be refused a root that is too broad.
check 422 "writer token refused /etc"              -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $WRITER" -d '{"path":"/etc","why":"must be refused as too broad"}' \
      "$LOCAL/api/view-roots"
check 422 "writer token refused a shallow path"    -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $WRITER" -d '{"path":"/a/src","why":"must be refused as too shallow"}' \
      "$LOCAL/api/view-roots"
check 422 "writer token refused a dir holding .env" -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $WRITER" -d '{"path":"'"$REPO_ROOT"'","why":"holds .env and CLAUDE.local.md"}' \
      "$LOCAL/api/view-roots"
check 422 "a root with no stated reason is refused" -X POST -H 'Content-Type: application/json' \
      -H "Authorization: Bearer $WRITER" -d '{"path":"/srv/miadi/episodes/miadi-chronicle","why":"x"}' \
      "$LOCAL/api/view-roots"

echo
echo "15. NO SECRET IN THE CLIENT BUNDLE — the leak that made sections 1-14 decorative"
echo "   2026-07-29: the writer token was byte-identical to the NEXT_PUBLIC token,"
echo "   so Next inlined the WRITER token into 5 public chunks. Anyone could fetch it"
echo "   and POST /api/tide/steer returned 200 with it. The gate was never the problem."
# MIADI_API_TOKEN_READER is server-side only and must not appear either.
for VAR in MIADI_API_TOKEN_WRITER MIADI_API_TOKEN_READER GITHUB_WEBHOOK_SECRET; do
  VAL="$(envval "$VAR")"
  if [ -z "$VAL" ] || [ ${#VAL} -lt 12 ]; then
    printf '  \033[33mSKIP\033[0m  %-52s unset or too short\n' "$VAR not in bundle"
    continue
  fi
  HITS="$(grep -rl "$VAL" "$REPO_ROOT/.next/static" 2>/dev/null | wc -l)"
  if [ "$HITS" != "0" ]; then
    printf '  \033[31mFAIL\033[0m  %-52s in %s chunk(s)\n' "$VAR must not be in .next/static" "$HITS"; FAIL=$((FAIL+1))
  else
    printf '  \033[32mPASS\033[0m  %-52s 0 chunks\n' "$VAR absent from client bundle"; PASS=$((PASS+1))
  fi
done
if [ "$(envval MIADI_API_TOKEN_WRITER)" = "$(envval MIADI_API_TOKEN_READER)" ]; then
  printf '  \033[31mFAIL\033[0m  %-52s identical\n' "writer must differ from the reader"; FAIL=$((FAIL+1))
else
  printf '  \033[32mPASS\033[0m  %-52s distinct\n' "writer differs from the reader"; PASS=$((PASS+1))
fi

echo
echo "16. THE ASSET DOOR — /v/asset serves a page's stylesheet, modules and media"
echo "   It widens a root from .md/.html to every listed asset type, so its three"
echo "   limits are asserted here: containment, the extension allowlist, dotfiles."
ASSET="$LOCAL/v/asset"
# Containment: the same file section 9 proved readable in 2026-07-29 must refuse.
check 403 "asset read outside every view root"      "$ASSET/etc/claude-code/CLAUDE.md"
# A dot segment is refused before the filesystem is touched, so .env, .git and
# .ssh stay unreadable even inside a permitted root.
check 403 "asset dot segment refused"               "$ASSET$REPO_ROOT/.env"
# An extension absent from app/v/asset-types.ts is refused, never guessed at.
# The file must EXIST for this to prove anything: containment runs first, and a
# path that is not there answers 403 whatever it is named.
check 415 "asset type not on the allowlist refused" "$ASSET$REPO_ROOT/pnpm-lock.yaml"
# A symlink out of a root is refused, the same escape section 13 proves for /v.
LINK="$REPO_ROOT/tmp/verify-asset-escape.css"
mkdir -p "$REPO_ROOT/tmp" && ln -sfn /etc/claude-code/CLAUDE.md "$LINK" 2>/dev/null
check 403 "asset symlink out of root refused"       "$ASSET$LINK"
rm -f "$LINK"
# And it must genuinely serve: a page's own stylesheet, from a configured root.
ASSET_CSS="$(ls /home/mia/Documents/Twine/Mietta-miaco/*/style.css 2>/dev/null | head -1)"
if [ -n "$ASSET_CSS" ]; then
  check 200 "asset served from inside a view root"  "$ASSET$ASSET_CSS"
else
  printf '  \033[33mSKIP\033[0m  %-52s no page asset found under the Twine root\n' "asset served from inside a view root"
fi

echo
echo "17. THE SHELF'S DOORS — a report and whom it is shared with answer only a signed-in person (jgwill/Miadi#1005)"
echo "   The route itself refuses: loopback passes the gate, so the local checks prove"
echo "   the route's own 401. The folder does not exist, so nothing is shared even if one opened."
SHELF_PROBE="verify-api-gate-probe"
for side in local public; do
  [ "$side" = local ] && B="$LOCAL" || B="$PUBLIC"
  check 401 "$side GET /api/research (anonymous)"                    "$B/api/research"
  check 401 "$side GET /api/research/reports/<folder> (anonymous)"   "$B/api/research/reports/$SHELF_PROBE"
  check 401 "$side GET  …/<folder>/shares (anonymous)"               "$B/api/research/reports/$SHELF_PROBE/shares"
  check 401 "$side POST …/<folder>/shares (anonymous)"   -X POST -H 'Content-Type: application/json' \
        -d '{"person_id":"verify-api-gate-probe"}' "$B/api/research/reports/$SHELF_PROBE/shares"
  check 401 "$side DELETE …/<folder>/shares (anonymous)" -X DELETE \
        "$B/api/research/reports/$SHELF_PROBE/shares?person_id=verify-api-gate-probe"
done

echo
echo "18. THE REVIEW PAGES — a signed-in person with the read tier (jgwill/Miadi#961)"
echo "   A visitor gets 401 and a person below the tier 403, on loopback too: the route"
echo "   refuses by itself. A shared token is no person. Asking changes nothing when refused."
REVIEW_PROBE="e98004f1-1172-463b-be44-702538bf9aaa"
for side in local public; do
  [ "$side" = local ] && B="$LOCAL" || B="$PUBLIC"
  check 401 "$side GET /api/reviews (anonymous)"                 "$B/api/reviews"
  check 401 "$side GET /api/reviews/<id> (anonymous)"            "$B/api/reviews/$REVIEW_PROBE"
  check 401 "$side POST /api/reviews/<id>/requests (anonymous)"  -X POST -H 'Content-Type: application/json' \
        -d '{"action":"new_version"}' "$B/api/reviews/$REVIEW_PROBE/requests"
done
check 401 "public GET /api/reviews (shared reader token)"  -H "Authorization: Bearer $TOKEN"  "$PUBLIC/api/reviews"
check 401 "public GET /api/reviews (shared writer token)"  -H "Authorization: Bearer $WRITER" "$PUBLIC/api/reviews"
# A person whose role carries no API tier (a participant). The suite creates nobody: pass their token.
BELOW="${MIADI_BELOW_TIER_PERSON_TOKEN:-}"
if [ -n "$BELOW" ]; then
  check 403 "GET /api/reviews (person below the read tier)"        -H "Authorization: Bearer $BELOW" "$PUBLIC/api/reviews"
  check 403 "GET /api/reviews/<id> (person below the read tier)"   -H "Authorization: Bearer $BELOW" "$PUBLIC/api/reviews/$REVIEW_PROBE"
  check 403 "POST …/<id>/requests (person below the read tier)"    -X POST -H 'Content-Type: application/json' \
        -H "Authorization: Bearer $BELOW" -d '{"action":"new_version"}' "$PUBLIC/api/reviews/$REVIEW_PROBE/requests"
else
  printf '  \033[33mSKIP\033[0m  %-52s set MIADI_BELOW_TIER_PERSON_TOKEN\n' "403 below the read tier"
fi

echo
echo "──────────────────────────────────────────────────────────────────────────────"
echo "PASS=$PASS  FAIL=$FAIL"
[ "$FAIL" -eq 0 ] || exit 1
