#!/bin/bash
# miadi-fresh-restart.sh
# Aggressive clean rebuild: wipes .next + node_modules, reinstalls, restarts.
# Use when dev server crashes on compilation or after major dependency changes.
#
# Usage: ./miadi-fresh-restart.sh [--project-dir <path>] [--no-wait]

set -euo pipefail

PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
WAIT=true

while [[ $# -gt 0 ]]; do
    case $1 in
        --project-dir) PROJECT_DIR="$2"; shift 2 ;;
        --no-wait)     WAIT=false; shift ;;
        *) echo "Unknown option: $1"; exit 1 ;;
    esac
done

echo "═══════════════════════════════════════════════════════════"
echo "  Miadi fresh restart: $PROJECT_DIR"
echo "═══════════════════════════════════════════════════════════"

echo "→ Stopping services..."
systemctl --user stop miadi-server 2>/dev/null || true
pkill -9 -f "next dev|next start|pnpm.mjs dev" 2>/dev/null || true
sleep 2

echo "→ Cleaning build artifacts and modules..."
rm -rf "$PROJECT_DIR/.next" "$PROJECT_DIR/node_modules"

echo "→ Reinstalling dependencies..."
cd "$PROJECT_DIR"
pnpm install

echo "→ Starting service..."
systemctl --user start miadi-server

if [[ "$WAIT" == "true" ]]; then
    echo "→ Waiting for server to be ready (up to 60s)..."
    for i in $(seq 1 20); do
        sleep 3
        if curl -sf -m 2 http://localhost:3335/api/health &>/dev/null; then
            echo "✓ Server healthy on http://localhost:3335"
            break
        fi
        echo "  ... waiting ($((i*3))s)"
    done
fi

echo ""
echo "  Local:   http://localhost:3335"
echo "  Tailnet: https://miadi.tail3b11eb.ts.net"
echo "  ngrok:   https://heartily-optimum-bobcat.ngrok-free.app"
