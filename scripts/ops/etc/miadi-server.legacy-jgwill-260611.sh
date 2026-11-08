#!/bin/bash
# Miadi Next.js server launcher
# Mode controlled by /etc/jgwill/miadi/mode (dev|prod)

set -euo pipefail

PROJECT_DIR="/a/src/Miadi-18"
MODE_FILE="/etc/jgwill/miadi/mode"
PID_FILE="/tmp/miadi-server.pid"
LOG_FILE="/tmp/miadi-server.log"

get_mode() {
    [[ -f "$MODE_FILE" ]] && cat "$MODE_FILE" | tr -d '[:space:]' || echo "dev"
}

set_mode() { echo "$1" > "$MODE_FILE"; echo "Mode set to: $1"; }

get_pid() { [[ -f "$PID_FILE" ]] && cat "$PID_FILE"; }

is_running() {
    local pid=$(get_pid)
    [[ -n "$pid" ]] && kill -0 "$pid" 2>/dev/null
}

kill_port() {
    local port_pid
    port_pid=$(ss -tlnp sport = :3335 2>/dev/null | awk 'NR>1{match($0,/pid=([0-9]+)/,a); if(a[1]) print a[1]}')
    if [[ -n "$port_pid" ]]; then
        echo "Killing stale process on port 3335 (PID: $port_pid)..."
        kill "$port_pid" 2>/dev/null || true
        sleep 1
    fi
    rm -f "$PID_FILE"
}

do_start() {
    if is_running; then
        echo "Server already running (PID: $(get_pid))"
        return 1
    fi
    kill_port

    local mode=$(get_mode)
    local cmd="pnpm dev"
    [[ "$mode" == "prod" ]] && cmd="pnpm start"

    echo "Starting Miadi server in $mode mode..."
    cd "$PROJECT_DIR"

    if [[ "$mode" == "prod" ]]; then
        if [[ ! -f "$PROJECT_DIR/.next/BUILD_ID" ]]; then
            echo "✗ No build found ($PROJECT_DIR/.next/BUILD_ID missing)."
            echo "  Run miadi-prod-rebuild.sh first."
            return 1
        fi
        export NODE_ENV=production
    fi

    export HOSTNAME=127.0.0.1  # 2026-07-29 loopback-only: the bind is the boundary
    nohup $cmd >> "$LOG_FILE" 2>&1 &
    echo $! > "$PID_FILE"
    sleep 2

    if is_running; then
        echo "✓ Started (PID: $(get_pid), mode: $mode)"
    else
        echo "✗ Failed. Check $LOG_FILE"
        return 1
    fi
}

do_stop() {
    if ! is_running; then
        echo "Server not running"
        rm -f "$PID_FILE"
        return 0
    fi
    local pid=$(get_pid)
    echo "Stopping (PID: $pid)..."
    kill "$pid" 2>/dev/null; sleep 2
    kill -0 "$pid" 2>/dev/null && kill -9 "$pid" 2>/dev/null
    rm -f "$PID_FILE"
    echo "✓ Stopped"
}

case "${1:-start}" in
    start)   do_start ;;
    stop)    do_stop ;;
    restart) do_stop; sleep 1; do_start ;;
    status)  echo "Mode: $(get_mode)"; is_running && echo "Running (PID: $(get_pid))" || echo "Stopped" ;;
    mode)    echo "$(get_mode)" ;;
    dev)     set_mode "dev"; do_stop 2>/dev/null || true; do_start ;;
    prod)    set_mode "prod"; do_stop 2>/dev/null || true; do_start ;;
    *)       echo "Usage: $0 {start|stop|restart|status|mode|dev|prod}"; exit 1 ;;
esac
