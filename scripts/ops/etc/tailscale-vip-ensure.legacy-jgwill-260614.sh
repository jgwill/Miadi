#!/bin/bash
# tailscale-vip-ensure.sh — self-heal Tailscale VIP serve handlers.
#
# A "000" (no HTTP response) on a service's VIP means this node still
# *advertises* the svc: (persisted pref + cert) but the `tailscale serve`
# proxy mapping was wiped — the post-reboot / mid-session split-brain that
# leaves the hostname refusing :443. Re-apply the mapping; idempotent.
#
# The `mw` service is intentionally NOT handled here — it owns an autonomous
# loop via scripts/mwsrv-manager.sh (mwsrv-tailscale-ensure.timer), keeping
# the complimentary Medicine Wheel server decoupled from the main app.
set -uo pipefail
LOG="${TS_ENSURE_LOG:-/tmp/tailscale-vip-ensure.log}"
ts() { date '+%F %T'; }

# svc-name      backend            VIP hostname
SERVICES=(
  "svc:miadi    127.0.0.1:3335    miadi.tail3b11eb.ts.net"
  "svc:trading  127.0.0.1:8888    trading.tail3b11eb.ts.net"
)

code_of() {
  # curl -w prints "000" when there is no HTTP response; `|| true` so a
  # non-zero curl exit (timeout/refused) does not abort the loop.
  local c; c="$(curl -s -o /dev/null -w '%{http_code}' --max-time 8 "$1" 2>/dev/null)" || true
  printf '%s' "${c:-000}"
}

for row in "${SERVICES[@]}"; do
  read -r svc backend host <<<"$row"
  code="$(code_of "https://$host/")"
  if [ "$code" = "000" ]; then
    echo "$(ts) [HEAL] $host silent on :443 — re-applying serve $svc -> $backend" >>"$LOG"
    tailscale serve --service="$svc" --bg --https=443 "$backend" >>"$LOG" 2>&1 || true
  else
    echo "$(ts) [OK] $host HTTP $code" >>"$LOG"
  fi
done
