#!/bin/bash
# miadi-quick-restart.sh
# Quick restart Miadi server without rebuilding
#
# This script:
#   1. Stops the server
#   2. Starts it with current mode
#   3. Waits for health check
#
# Usage: ./miadi-quick-restart.sh [--user mia] [--no-wait]

set -euo pipefail

USER_NAME="${1:-mia}"
WAIT_FOR_HEALTH=true

if [[ "$*" =~ --no-wait ]]; then
    WAIT_FOR_HEALTH=false
fi

USER_ID=$(id -u "$USER_NAME" 2>/dev/null) || { echo "ERROR: User not found: $USER_NAME"; exit 1; }
XDG_RUNTIME_DIR="/run/user/$USER_ID"

echo "→ Restarting Miadi server..."

# Stop
sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
    systemctl --user stop miadi-server 2>/dev/null || true
sleep 1

# Start
sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
    systemctl --user start miadi-server

sleep 2

# Check
if sudo -u "$USER_NAME" XDG_RUNTIME_DIR="$XDG_RUNTIME_DIR" \
    systemctl --user is-active --quiet miadi-server; then
    echo "✓ Server restarted"
else
    echo "✗ Server failed to start"
    exit 1
fi

# Health check
if [[ "$WAIT_FOR_HEALTH" == true ]]; then
    echo "→ Waiting for server to respond..."
    for i in {1..30}; do
        if curl -sf http://localhost:3335/api/health > /dev/null 2>&1; then
            echo "✓ Server healthy"
            exit 0
        fi
        sleep 1
    done
    echo "⚠ Timeout waiting for health check"
fi
