#!/usr/bin/env bash
# status.sh — what the miadi-server unit actually is right now.
#
# Reads only. Reports the unit state, the installed wrapper, the mode file,
# whether the rendered copies still match the templates in this repo, and
# whether the health endpoint answers.
#
#   ./status.sh                 # summary
#   ./status.sh --profile p.env # summary for another profile
#   ./status.sh --log [N]       # summary plus the last N journal lines (default 40)

set -euo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

SHOW_LOG=0
LOG_LINES=40
while [ $# -gt 0 ]; do
  case "$1" in
    --profile) export MIADI_PROFILE_FILE="$2"; shift 2
               . "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh" ;;
    --log)     SHOW_LOG=1; shift
               if [ "${1:-}" ] && [ "${1#-}" = "$1" ]; then LOG_LINES="$1"; shift; fi ;;
    -h|--help) sed -n '2,10p' "$0"; exit 0 ;;
    *)         err "unknown argument: $1"; exit 2 ;;
  esac
done

info "profile: $MIADI_LOADED_PROFILE"
info "unit:    $MIADI_SYSTEMD_SERVICE_NAME (user scope, $MIADI_USER)"

active=$(uctl is-active "$MIADI_SYSTEMD_SERVICE_NAME" 2>/dev/null || true)
enabled=$(uctl is-enabled "$MIADI_SYSTEMD_SERVICE_NAME" 2>/dev/null || true)
case "$active" in
  active) ok   "state:   active (enabled=$enabled)" ;;
  *)      warn "state:   ${active:-unknown} (enabled=${enabled:-unknown})" ;;
esac

if [ -f "$MODE_FILE" ]; then ok "mode:    $(cat "$MODE_FILE") ($MODE_FILE)"
else warn "mode:    no mode file at $MODE_FILE — wrapper defaults to prod"; fi

# Drift: are the installed copies still what this repo renders?
drift=0
if [ -f "$WRAPPER_PATH" ]; then
  if sed -e "s|@MODE_FILE@|$MODE_FILE|g" -e "s|@PROJECT_DIR@|$MIADI_PROJECT_DIR|g" \
       "$DEPLOY_DIR/miadi-server.sh" | diff -q - "$WRAPPER_PATH" >/dev/null 2>&1
  then ok "wrapper: matches template"
  else warn "wrapper: DRIFTED from template — re-run ./install.sh"; drift=1; fi
else warn "wrapper: not installed at $WRAPPER_PATH"; drift=1; fi

if [ -f "$UNIT_PATH" ]; then
  if sed -e "s|@PORT@|$MIADI_PORT|g" -e "s|@WRAPPER@|$WRAPPER_PATH|g" \
       -e "s|@PROJECT_DIR@|$MIADI_PROJECT_DIR|g" -e "s|@NODE_PATH@|$MIADI_UNIT_PATH_ENV|g" \
       "$DEPLOY_DIR/miadi-server.service.in" | diff -q - "$UNIT_PATH" >/dev/null 2>&1
  then ok "unit:    matches template"
  else warn "unit:    DRIFTED from template — re-run ./install.sh"; drift=1; fi
else warn "unit:    not installed at $UNIT_PATH"; drift=1; fi

if curl -sf -m 3 "$HEALTH_URL" >/dev/null 2>&1; then ok "health:  $HEALTH_URL answers"
else warn "health:  $HEALTH_URL does not answer"; fi

[ "$SHOW_LOG" -eq 1 ] && { printf '\n'; ujournal -n "$LOG_LINES" --no-pager; }
exit "$drift"
