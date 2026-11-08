#!/bin/bash
# 18-miadi-autostart.sh
# Setup Miadi Next.js server with ngrok tunnel and dev/prod mode switching
#
# This script sets up:
#   - Miadi server wrapper with dev/prod mode flag
#   - ngrok tunnel (heartily-optimum-bobcat)
#   - systemd user services for autostart
#
# PREREQUISITES:
#   1. Clone Miadi: git clone https://github.com/jgwill/Miadi.git /a/src/Miadi-18
#   2. Install deps: cd /a/src/Miadi-18 && pnpm install
#   3. Get ngrok token: https://dashboard.ngrok.com/get-started/your-authtoken
#
# Usage: ./18-miadi-autostart.sh [OPTIONS]
#   --user <username>       User to run services (default: mia)
#   --project-dir <path>    Miadi project directory (default: /a/src/Miadi-18)
#   --port <port>           Server port (default: 3335)
#   --tunnel <name>         ngrok tunnel name (default: heartily-optimum-bobcat)
#   --authtoken <token>     ngrok authtoken (or set NGROK_MIADI_AUTHTOKEN env)
#   --mode <dev|prod>       Initial mode (default: dev)
#   --group <group>         Permission group (default: bears)
#   --setup                 Interactive setup mode (clone repo, install deps)
#
# After install, control with:
#   systemctl --user start|stop|restart miadi-server
#   systemctl --user start|stop|restart ngrok-miadi
#   /etc/miadi/miadi-server.sh dev|prod  (switch modes)

set -euo pipefail

# ═══════════════════════════════════════════════════════════════════════════
# Defaults
# ═══════════════════════════════════════════════════════════════════════════
USER_NAME="${MIADI_USER:-mia}"
PROJECT_DIR="${MIADI_PROJECT_DIR:-/a/src/Miadi-18}"
SERVER_PORT="${MIADI_PORT:-3335}"
TUNNEL_NAME="${MIADI_TUNNEL:-heartily-optimum-bobcat}"
AUTH_TOKEN="${NGROK_MIADI_AUTHTOKEN:-}"
INIT_MODE="${MIADI_MODE:-dev}"
PERM_GROUP="${MIADI_GROUP:-bears}"
SETUP_MODE=false

# ═══════════════════════════════════════════════════════════════════════════
# Parse arguments
# ═══════════════════════════════════════════════════════════════════════════
while [[ $# -gt 0 ]]; do
    case $1 in
        --user)        USER_NAME="$2"; shift 2 ;;
        --project-dir) PROJECT_DIR="$2"; shift 2 ;;
        --port)        SERVER_PORT="$2"; shift 2 ;;
        --tunnel)      TUNNEL_NAME="$2"; shift 2 ;;
        --authtoken)   AUTH_TOKEN="$2"; shift 2 ;;
        --mode)        INIT_MODE="$2"; shift 2 ;;
        --group)       PERM_GROUP="$2"; shift 2 ;;
        --setup)       SETUP_MODE=true; shift ;;
        -h|--help)
            sed -n '2,/^$/p' "$0" | grep '^#' | cut -c3-
            exit 0
            ;;
        *) echo "Unknown option: $1"; exit 1 ;;
    esac
done

# ═══════════════════════════════════════════════════════════════════════════
# Setup mode - clone repo and install dependencies
# ═══════════════════════════════════════════════════════════════════════════
if [[ "$SETUP_MODE" == true ]]; then
    echo "═══════════════════════════════════════════════════════════════════"
    echo "  Miadi Setup Mode"
    echo "═══════════════════════════════════════════════════════════════════"

    # Check for git
    if ! command -v git &>/dev/null; then
        echo "ERROR: git not installed. Install with: sudo apt install git" >&2
        exit 1
    fi

    # Check for pnpm
    if ! command -v pnpm &>/dev/null; then
        echo "→ Installing pnpm..."
        curl -fsSL https://get.pnpm.io/install.sh | sh -
        export PNPM_HOME="$HOME/.local/share/pnpm"
        export PATH="$PNPM_HOME:$PATH"
    fi

    # Clone repo if needed
    if [[ ! -d "$PROJECT_DIR" ]]; then
        echo "→ Cloning Miadi repository..."
        PARENT_DIR=$(dirname "$PROJECT_DIR")
        sudo mkdir -p "$PARENT_DIR"
        sudo chown "$USER_NAME:$PERM_GROUP" "$PARENT_DIR"
        sudo -u "$USER_NAME" git clone https://github.com/jgwill/Miadi.git "$PROJECT_DIR"
    else
        echo "✓ Project directory exists: $PROJECT_DIR"
    fi

    # Install dependencies
    if [[ ! -d "$PROJECT_DIR/node_modules" ]]; then
        echo "→ Installing dependencies..."
        cd "$PROJECT_DIR"
        sudo -u "$USER_NAME" pnpm install
    else
        echo "✓ Dependencies already installed"
    fi

    # Get authtoken if not provided
    if [[ -z "$AUTH_TOKEN" ]]; then
        echo ""
        echo "→ ngrok authtoken required"
        echo "  Get yours at: https://dashboard.ngrok.com/get-started/your-authtoken"
        read -p "  Enter authtoken: " AUTH_TOKEN
    fi

    echo ""
    echo "✓ Setup complete. Proceeding with service installation..."
    echo ""
fi

# ═══════════════════════════════════════════════════════════════════════════
# Validation
# ═══════════════════════════════════════════════════════════════════════════
if ! command -v ngrok &>/dev/null; then
    echo "ERROR: ngrok not installed. Install with: snap install ngrok" >&2
    exit 1
fi

if ! command -v pnpm &>/dev/null; then
    echo "ERROR: pnpm not installed. Run with --setup to install" >&2
    exit 1
fi

if ! id "$USER_NAME" &>/dev/null; then
    echo "ERROR: User '$USER_NAME' does not exist" >&2
    exit 1
fi

if [[ ! -d "$PROJECT_DIR" ]]; then
    echo "ERROR: Project directory not found: $PROJECT_DIR" >&2
    echo "  Run with --setup to clone and install Miadi" >&2
    exit 1
fi

if [[ ! -d "$PROJECT_DIR/node_modules" ]]; then
    echo "ERROR: Dependencies not installed in $PROJECT_DIR" >&2
    echo "  Run: cd $PROJECT_DIR && pnpm install" >&2
    echo "  Or run this script with --setup" >&2
    exit 1
fi

USER_HOME=$(getent passwd "$USER_NAME" | cut -d: -f6)
USER_ID=$(id -u "$USER_NAME")

# ═══════════════════════════════════════════════════════════════════════════
# Paths
# ═══════════════════════════════════════════════════════════════════════════
CONFIG_DIR="/etc/miadi"
MODE_FILE="${CONFIG_DIR}/mode"
SERVER_SCRIPT="/etc/miadi/miadi-server.sh"
NGROK_CONFIG_DIR="/etc/miadi/ngrok/${TUNNEL_NAME}"
NGROK_CONFIG="${NGROK_CONFIG_DIR}/ngrok.yml"
NGROK_SCRIPT="/etc/miadi/ngrok-${TUNNEL_NAME}.sh"
SYSTEMD_DIR="${USER_HOME}/.config/systemd/user"
NGROK_URL="${TUNNEL_NAME}.ngrok-free.app"

echo "═══════════════════════════════════════════════════════════════════"
echo "  Miadi Autostart Setup"
echo "═══════════════════════════════════════════════════════════════════"
echo "  User:     $USER_NAME"
echo "  Project:  $PROJECT_DIR"
echo "  Port:     $SERVER_PORT"
echo "  Tunnel:   $NGROK_URL"
echo "  Mode:     $INIT_MODE"
echo "═══════════════════════════════════════════════════════════════════"

# ═══════════════════════════════════════════════════════════════════════════
# Create config directories
# ═══════════════════════════════════════════════════════════════════════════
echo "→ Creating config directories..."
sudo mkdir -p "$CONFIG_DIR" "$NGROK_CONFIG_DIR" "$SYSTEMD_DIR"
sudo chown "$USER_NAME:$PERM_GROUP" "$CONFIG_DIR" "$NGROK_CONFIG_DIR"
sudo chmod 750 "$CONFIG_DIR" "$NGROK_CONFIG_DIR"

# ═══════════════════════════════════════════════════════════════════════════
# Create mode flag
# ═══════════════════════════════════════════════════════════════════════════
echo "→ Setting initial mode: $INIT_MODE"
echo "$INIT_MODE" | sudo tee "$MODE_FILE" > /dev/null
sudo chown "$USER_NAME:$PERM_GROUP" "$MODE_FILE"
sudo chmod 644 "$MODE_FILE"

# ═══════════════════════════════════════════════════════════════════════════
# Setup ngrok config
# ═══════════════════════════════════════════════════════════════════════════
if [[ -f "$NGROK_CONFIG" ]]; then
    echo "→ ngrok config exists: $NGROK_CONFIG"
    if [[ -n "$AUTH_TOKEN" ]]; then
        echo "  Updating authtoken..."
        sudo tee "$NGROK_CONFIG" > /dev/null << EOF
version: "3"
agent:
    authtoken: ${AUTH_TOKEN}
EOF
    fi
else
    if [[ -z "$AUTH_TOKEN" ]]; then
        echo "ERROR: No authtoken and no existing config" >&2
        echo "  Provide via --authtoken or NGROK_MIADI_AUTHTOKEN" >&2
        exit 1
    fi
    echo "→ Creating ngrok config..."
    sudo tee "$NGROK_CONFIG" > /dev/null << EOF
version: "3"
agent:
    authtoken: ${AUTH_TOKEN}
EOF
fi
sudo chown "$USER_NAME:$PERM_GROUP" "$NGROK_CONFIG"
sudo chmod 600 "$NGROK_CONFIG"

# ═══════════════════════════════════════════════════════════════════════════
# Create server wrapper script
# ═══════════════════════════════════════════════════════════════════════════
echo "→ Creating server wrapper: $SERVER_SCRIPT"
sudo tee "$SERVER_SCRIPT" > /dev/null << 'EOFSCRIPT'
#!/bin/bash
# Miadi Next.js server launcher
# Mode controlled by /etc/miadi/mode (dev|prod)

set -euo pipefail

PROJECT_DIR="__PROJECT_DIR__"
MODE_FILE="/etc/miadi/mode"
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

    # Bind loopback only. 2026-07-29: with a wildcard bind, any tailnet or LAN peer
    # could defeat lib/api-gate.ts by sending `Host: localhost`. ngrok and
    # `tailscale serve` both run on this host and reach the app over loopback,
    # so the published surfaces are unaffected. The bind IS the boundary.
    export HOSTNAME=127.0.0.1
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
EOFSCRIPT

sudo sed -i "s|__PROJECT_DIR__|${PROJECT_DIR}|g" "$SERVER_SCRIPT"
sudo chown "$USER_NAME:$PERM_GROUP" "$SERVER_SCRIPT"
sudo chmod 750 "$SERVER_SCRIPT"

# ═══════════════════════════════════════════════════════════════════════════
# Create ngrok wrapper script
# ═══════════════════════════════════════════════════════════════════════════
echo "→ Creating ngrok wrapper: $NGROK_SCRIPT"
sudo tee "$NGROK_SCRIPT" > /dev/null << EOF
#!/bin/bash
# ngrok tunnel for ${TUNNEL_NAME} (Miadi)

CONFIG_FILE="${NGROK_CONFIG}"
NGROK_URL="${NGROK_URL}"
LOCAL_PORT=${SERVER_PORT}

[[ ! -r "\$CONFIG_FILE" ]] && { echo "ERROR: Cannot read \$CONFIG_FILE" >&2; exit 1; }
exec ngrok http --config "\$CONFIG_FILE" --url "\$NGROK_URL" "\$LOCAL_PORT"
EOF

sudo chown "$USER_NAME:$PERM_GROUP" "$NGROK_SCRIPT"
sudo chmod 750 "$NGROK_SCRIPT"

# ═══════════════════════════════════════════════════════════════════════════
# Create systemd user services
# ═══════════════════════════════════════════════════════════════════════════
echo "→ Creating systemd user services..."

sudo tee "${SYSTEMD_DIR}/miadi-server.service" > /dev/null << EOF
[Unit]
Description=Miadi Next.js Server
After=network.target

[Service]
Type=forking
WorkingDirectory=${PROJECT_DIR}
ExecStart=${SERVER_SCRIPT} start
ExecStop=${SERVER_SCRIPT} stop
PIDFile=/tmp/miadi-server.pid
Restart=on-failure
RestartSec=5
Environment=NODE_ENV=development
Environment=HOSTNAME=127.0.0.1
# The steer gate's third clause is stdin.isatty() OR this flag. A server has
# no TTY, so without it `mode: controller` changes nothing and a send still
# refuses. Granted 2026-07-29 at William's explicit word; the posture itself
# still lives in ~/.miadi/navigator/config.yml and still expires.
Environment=TIDE_ALLOW_NON_INTERACTIVE_RUN=1
Environment=PATH=/home/${USER_NAME}/.local/share/pnpm:/usr/local/bin:/usr/bin:/bin

[Install]
WantedBy=default.target
EOF

sudo tee "${SYSTEMD_DIR}/ngrok-miadi.service" > /dev/null << EOF
[Unit]
Description=ngrok Tunnel for Miadi (${TUNNEL_NAME})
After=network-online.target miadi-server.service
Wants=network-online.target

[Service]
Type=simple
ExecStart=${NGROK_SCRIPT}
Restart=always
RestartSec=10

[Install]
WantedBy=default.target
EOF

sudo chown "$USER_NAME:$USER_NAME" "${SYSTEMD_DIR}/miadi-server.service" "${SYSTEMD_DIR}/ngrok-miadi.service"

# ═══════════════════════════════════════════════════════════════════════════
# Enable services
# ═══════════════════════════════════════════════════════════════════════════
echo "→ Enabling services..."
sudo loginctl enable-linger "$USER_NAME"
sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/${USER_ID} systemctl --user daemon-reload
sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/${USER_ID} systemctl --user enable miadi-server.service ngrok-miadi.service

# ═══════════════════════════════════════════════════════════════════════════
# Tailscale Services (tailnet-only HTTPS via named service)
# svc:miadi → miadi.<tailnet>.ts.net:443, independent of machine hostname
# Requires Tailscale v1.52+ with Services beta
# A systemd oneshot unit re-registers on every boot (survives daemon restarts)
# ═══════════════════════════════════════════════════════════════════════════
TAILSCALE_SERVICE="${TAILSCALE_SERVICE:-svc:miadi}"
TAILSCALE_UNIT="${SYSTEMD_DIR}/tailscale-svc-miadi.service"

sudo tee "${TAILSCALE_UNIT}" > /dev/null << EOF
[Unit]
Description=Tailscale Service registration for ${TAILSCALE_SERVICE}
After=network-online.target tailscaled.service miadi-server.service
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=/usr/bin/tailscale serve --service=${TAILSCALE_SERVICE} --https=443 127.0.0.1:${SERVER_PORT}
ExecStop=/usr/bin/tailscale serve clear ${TAILSCALE_SERVICE}

[Install]
WantedBy=default.target
EOF

sudo chown "$USER_NAME:$USER_NAME" "${TAILSCALE_UNIT}"
sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/${USER_ID} systemctl --user daemon-reload
sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/${USER_ID} systemctl --user enable tailscale-svc-miadi.service

if command -v tailscale &>/dev/null && tailscale status &>/dev/null 2>&1; then
    echo "→ Registering tailscale service ${TAILSCALE_SERVICE} → port ${SERVER_PORT}..."
    sudo -u "$USER_NAME" XDG_RUNTIME_DIR=/run/user/${USER_ID} systemctl --user start tailscale-svc-miadi.service || \
        echo "  ⚠ tailscale serve start failed — will retry on next boot (tailscale may not be logged in yet)"
else
    echo "  ℹ tailscale not available — service unit installed; will activate on next boot after tailscale login"
    echo "    Manual: tailscale serve --service=${TAILSCALE_SERVICE} --https=443 127.0.0.1:${SERVER_PORT}"
fi

# ═══════════════════════════════════════════════════════════════════════════
# Summary
# ═══════════════════════════════════════════════════════════════════════════
echo ""
echo "═══════════════════════════════════════════════════════════════════"
echo "  ✓ Setup complete!"
echo "═══════════════════════════════════════════════════════════════════"
echo ""
echo "  Files created:"
echo "    • ${MODE_FILE} (mode flag: $INIT_MODE)"
echo "    • ${SERVER_SCRIPT} (server launcher)"
echo "    • ${NGROK_CONFIG} (authtoken)"
echo "    • ${NGROK_SCRIPT} (ngrok launcher)"
echo "    • ${SYSTEMD_DIR}/miadi-server.service"
echo "    • ${SYSTEMD_DIR}/ngrok-miadi.service"
echo "    • ${SYSTEMD_DIR}/tailscale-svc-miadi.service"
echo ""
echo "  Control commands (as $USER_NAME):"
echo "    systemctl --user start miadi-server ngrok-miadi tailscale-svc-miadi"
echo "    systemctl --user stop miadi-server ngrok-miadi tailscale-svc-miadi"
echo "    systemctl --user status miadi-server ngrok-miadi tailscale-svc-miadi"
echo ""
echo "  Switch modes:"
echo "    ${SERVER_SCRIPT} dev   # Switch to dev mode"
echo "    ${SERVER_SCRIPT} prod  # Switch to prod mode"
echo ""
echo "  URLs:"
echo "    Local:    http://localhost:${SERVER_PORT}"
echo "    Public:   https://${NGROK_URL}"
echo "    Tailnet:  https://miadi.<tailnet>.ts.net  (tailscale service ${TAILSCALE_SERVICE})"
echo ""
