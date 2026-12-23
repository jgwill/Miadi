#!/bin/bash
# Miadi HTTP health watchdog — restarts the service if the endpoint is silent
set -euo pipefail

USER_NAME="mia"
HEALTH_URL="http://localhost:3335/api/health"
XDG_RUNTIME_DIR="/run/user/$(id -u "$USER_NAME")"
LOG="/var/log/miadi-watchdog.log"
TIMEOUT=8

ts() { date '+%Y-%m-%d %H:%M:%S'; }

if curl -sf --max-time "$TIMEOUT" "$HEALTH_URL" > /dev/null 2>&1; then
    echo "$(ts) [OK] Miadi healthy" >> "$LOG"
    exit 0
fi

echo "$(ts) [FAIL] Health check failed — restarting miadi-server" >> "$LOG"
sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
    systemctl --user restart miadi-server
sleep 5

if curl -sf --max-time "$TIMEOUT" "$HEALTH_URL" > /dev/null 2>&1; then
    echo "$(ts) [RECOVERED] Miadi back online after restart" >> "$LOG"
else
    echo "$(ts) [CRITICAL] Miadi still unresponsive after restart" >> "$LOG"
fi
