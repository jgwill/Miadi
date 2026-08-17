#!/usr/bin/env bash
# restart.sh — restart the miadi-server unit and wait for health.
#
# Does NOT re-render the unit. Use ./install.sh when a template changed
# (./status.sh reports drift when the installed copies no longer match).
#
#   ./restart.sh                 # restart, wait up to 60s for health
#   ./restart.sh --mode dev      # switch mode file, then restart
#   ./restart.sh --timeout 120   # allow a longer warm-up
#   ./restart.sh --stop          # stop the unit and exit

set -euo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

TIMEOUT=60
NEW_MODE=""
ACTION=restart
while [ $# -gt 0 ]; do
  case "$1" in
    --profile) export MIADI_PROFILE_FILE="$2"; shift 2
               . "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh" ;;
    --mode)    NEW_MODE="$2"; shift 2 ;;
    --timeout) TIMEOUT="$2"; shift 2 ;;
    --stop)    ACTION=stop; shift ;;
    -h|--help) sed -n '2,11p' "$0"; exit 0 ;;
    *)         err "unknown argument: $1"; exit 2 ;;
  esac
done

if [ "$ACTION" = "stop" ]; then
  uctl stop "$MIADI_SYSTEMD_SERVICE_NAME"; ok "stopped"; exit 0
fi

if [ -n "$NEW_MODE" ]; then
  case "$NEW_MODE" in
    dev|prod) ;;
    *) err "mode must be dev or prod, got: $NEW_MODE"; exit 2 ;;
  esac
  mkdir -p "$(dirname "$MODE_FILE")"
  printf '%s\n' "$NEW_MODE" > "$MODE_FILE"
  ok "mode set: $NEW_MODE"
fi

info "mode on disk: $(cat "$MODE_FILE" 2>/dev/null || echo 'prod (no file)')"
uctl restart "$MIADI_SYSTEMD_SERVICE_NAME"
ok "restart issued"

if wait_health "$TIMEOUT"; then exit 0; fi
err "not healthy after ${TIMEOUT}s — journal tail:"
ujournal -n 40 --no-pager
exit 1
