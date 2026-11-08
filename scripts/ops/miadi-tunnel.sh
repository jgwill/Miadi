#!/usr/bin/env bash
# miadi-tunnel.sh
# Hold the Miadi services another host keeps on its loopback on THIS host's
# loopback, one ssh connection per host, for a machine that runs none of them
# (hu). Each port lands on the same port here, so a .env written for gaia
# works unchanged:
#
#   host  local           far end                 service
#   gaia  127.0.0.1:6335  gaia 127.0.0.1:6335     miadi-redis       REDIS_URL, KV_URL
#   gaia  127.0.0.1:6336  gaia 127.0.0.1:6336     miadi-redis-http  MIADI_REDIS_REST_PORT (Upstash dialect)
#   ilex  127.0.0.1:8040  ilex 127.0.0.1:8040     chronicle wheel   MIADI_CHRONICLE_MW_URL
#
# The wheel lives on ilex. Gaia reaches it through its own `ssh -L 8040 ilex`,
# so this host goes to ilex directly and does not chain through gaia.
# Nothing is installed on this host for these services: no redis, no wheel.
# Native redis is raw TCP, which svc:red (tailscale serve, HTTP only) cannot carry.
#
# Usage:
#   scripts/ops/miadi-tunnel.sh run HOST          hold HOST's tunnel in the foreground (what the unit runs)
#   scripts/ops/miadi-tunnel.sh check [HOST...]   prove the far end answers on each forwarded port
#   scripts/ops/miadi-tunnel.sh install [HOST...] write the user unit, enable and start miadi-tunnel@HOST
#   scripts/ops/miadi-tunnel.sh uninstall [HOST...]
#   HOST defaults to: gaia ilex
#
# Overrides per host, in ~/.config/miadi/tunnel-HOST.env (read by the unit) or the environment:
#   MIADI_TUNNEL_PORTS         "PORT" or "LOCAL:REMOTE" entries
#   MIADI_TUNNEL_SSH_HOSTNAME  address for the ssh alias HOST ("" keeps ~/.ssh/config's)
#
# Prerequisite: key auth with no prompt and no agent, since systemd has neither:
#   SSH_AUTH_SOCK= ssh -o BatchMode=yes gaia true
# Start at boot without a login needs lingering: loginctl enable-linger "$USER"
#
# Control after install:
#   systemctl --user status 'miadi-tunnel@*'
#   journalctl --user -u miadi-tunnel@gaia -f
#
# Ref: jgwill/Miadi#640

set -euo pipefail

readonly DEFAULT_HOSTS="gaia ilex"
readonly UNIT_DIR="${XDG_CONFIG_HOME:-$HOME/.config}/systemd/user"
readonly UNIT_PATH="${UNIT_DIR}/miadi-tunnel@.service"
readonly SELF="$(readlink -f "${BASH_SOURCE[0]}")"

die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }

# Sets PORTS and SSH_HOSTNAME for host $1. The environment wins over the table.
host_settings() {
    local ports hostname
    case "$1" in
        gaia) ports="6335 6336"; hostname="" ;;
        # ~/.ssh/config on hu sends `ilex` to ilex.jgwill.com:8022, which has
        # no route from hu. The tailnet address reaches the same sshd.
        ilex) ports="8040"; hostname="ilex.tail3b11eb.ts.net" ;;
        *)    ports=""; hostname="" ;;
    esac
    PORTS="${MIADI_TUNNEL_PORTS-$ports}"
    SSH_HOSTNAME="${MIADI_TUNNEL_SSH_HOSTNAME-$hostname}"
    [[ -n "$PORTS" ]] || die "no ports for host '$1'; set MIADI_TUNNEL_PORTS"
}

# Prints "LOCAL REMOTE" per entry of PORTS.
port_pairs() {
    local entry local_port remote_port
    for entry in $PORTS; do
        local_port="${entry%%:*}"
        remote_port="${entry##*:}"
        [[ "$local_port" =~ ^[0-9]+$ && "$remote_port" =~ ^[0-9]+$ ]] \
            || die "bad port entry '${entry}'"
        printf '%s %s\n' "$local_port" "$remote_port"
    done
}

ssh_target_args() {
    SSH_ARGS=(-o BatchMode=yes -o ConnectTimeout=10)
    [[ -z "$SSH_HOSTNAME" ]] || SSH_ARGS+=(-o "HostName=${SSH_HOSTNAME}")
}

cmd_run() {
    local host="${1:-}"
    [[ -n "$host" ]] || die "run needs a HOST"
    [[ "$(hostname -s)" != "$host" ]] || die "this is ${host}; its services are already on this loopback"
    host_settings "$host"
    ssh_target_args
    SSH_ARGS+=(
        -N -T
        -o ExitOnForwardFailure=yes
        -o ServerAliveInterval=30
        -o ServerAliveCountMax=3
        -o ControlMaster=no
        -o ControlPath=none
    )
    local local_port remote_port
    while read -r local_port remote_port; do
        SSH_ARGS+=(-L "127.0.0.1:${local_port}:127.0.0.1:${remote_port}")
        printf 'forward 127.0.0.1:%s -> %s 127.0.0.1:%s\n' "$local_port" "$host" "$remote_port"
    done < <(port_pairs)
    # exec, so systemd supervises ssh itself and restarts it when the host drops.
    exec ssh "${SSH_ARGS[@]}" "$host"
}

# A local ssh listener accepts a connection even when the far end refuses it,
# so an open port proves nothing. Each probe waits for an answer from the far end.
redis_reply() {
    local line=""
    exec 3<>"/dev/tcp/127.0.0.1/$1" || return 1
    printf 'PING\r\n' >&3
    IFS= read -r -t 5 line <&3 || true
    exec 3>&- 3<&-
    printf '%s' "${line%$'\r'}"
}

cmd_check() {
    local host local_port remote_port verdict reply code failed=0
    for host in ${*:-$DEFAULT_HOSTS}; do
        host_settings "$host"
        while read -r local_port remote_port; do
            if [[ "$remote_port" == 6335 ]]; then
                reply="$(redis_reply "$local_port" 2>/dev/null || true)"
                # -NOAUTH proves redis answered; the password stays in .env.
                if [[ "$reply" == "+PONG" || "$reply" == -NOAUTH* ]]; then
                    verdict="ok    redis answered: ${reply}"
                else
                    verdict="FAIL  no redis reply"; failed=1
                fi
            else
                code="$(curl --silent --output /dev/null --max-time 5 --write-out '%{http_code}' \
                    "http://127.0.0.1:${local_port}/health" || true)"
                if [[ -n "$code" && "$code" != 000 ]]; then
                    verdict="ok    http answered: /health -> ${code}"
                else
                    verdict="FAIL  no http answer"; failed=1
                fi
            fi
            printf '%-5s 127.0.0.1:%-5s %s\n' "$host" "$local_port" "$verdict"
        done < <(port_pairs)
    done
    return "$failed"
}

cmd_install() {
    command -v systemctl >/dev/null || die "systemctl is required"
    local host
    for host in ${*:-$DEFAULT_HOSTS}; do
        host_settings "$host"
        ssh_target_args
        SSH_AUTH_SOCK= ssh "${SSH_ARGS[@]}" "$host" true \
            || die "ssh to ${host} needs a prompt or an agent; systemd has neither"
    done
    mkdir -p "$UNIT_DIR"
    cat > "$UNIT_PATH" <<EOF
# Written by ${SELF} install (jgwill/Miadi#640). Re-run install to change it.
[Unit]
Description=Miadi services from %i on this host's loopback (ssh tunnel)
After=network-online.target
StartLimitIntervalSec=0

[Service]
Type=simple
EnvironmentFile=-%h/.config/miadi/tunnel-%i.env
ExecStart=${SELF} run %i
Restart=always
RestartSec=15

[Install]
WantedBy=default.target
EOF
    systemctl --user daemon-reload
    for host in ${*:-$DEFAULT_HOSTS}; do
        systemctl --user enable --now "miadi-tunnel@${host}.service"
        printf 'enabled miadi-tunnel@%s\n' "$host"
    done
    if [[ "$(loginctl show-user "$USER" -p Linger --value 2>/dev/null || true)" != yes ]]; then
        printf 'note: %s does not linger, so the tunnels start at login, not at boot (loginctl enable-linger %s)\n' "$USER" "$USER"
    fi
}

cmd_uninstall() {
    local host
    for host in ${*:-$DEFAULT_HOSTS}; do
        systemctl --user disable --now "miadi-tunnel@${host}.service" 2>/dev/null || true
        printf 'disabled miadi-tunnel@%s\n' "$host"
    done
    if ! systemctl --user list-units --all --plain --no-legend 'miadi-tunnel@*' 2>/dev/null | grep -q .; then
        rm -f "$UNIT_PATH"
        printf 'removed %s\n' "$UNIT_PATH"
    fi
    systemctl --user daemon-reload
}

command_name="${1:-}"
[[ $# -gt 0 ]] && shift
case "$command_name" in
    run)       cmd_run "$@" ;;
    check)     cmd_check "$@" ;;
    install)   cmd_install "$@" ;;
    uninstall) cmd_uninstall "$@" ;;
    ""|-h|--help) sed -n '2,/^$/p' "$0" | sed -n 's/^# \{0,1\}//p' ;;
    *)         die "unknown command '${command_name}' (run, check, install, uninstall)" ;;
esac
