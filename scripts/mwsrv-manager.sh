#!/usr/bin/env bash
#
# mwsrv-manager.sh — Medicine Wheel server lifecycle manager (Miadi)
#
# Manages the Medicine Wheel Next.js application that serves the visual layer
# over the JSONL store at  $MW_DIR/.mw/store . The same store is read by the
# Medicine Wheel MCP server (see ../etc/mcp-config-mw.json), so the web app and
# your MCP client share one source of truth.
#
# Two ways an MCP client reaches that store:
#   local  — read the JSONL files directly        → ../etc/mcp-config-mw.json
#   remote — talk to a *running* server over HTTP  → ../etc/mcp-config-mw-remote.json
#            (@medicine-wheel/mcp with MW_API_URL; works from another host too)
#
# Two run modes (override with MW_MODE or --local / --docker):
#   docker  (default, recommended) — runs the published image, self-contained
#   local                          — runs `next dev` from the source checkout
#
# Commands:
#   start [--docker|--local]   Start the service if not already running
#   stop                       Stop the service
#   restart                    Restart the service
#   upgrade [--tag TAG]        Pull the fresh image and recreate the container
#                              (drains the outdated one; store volume preserved)
#   status                     Show run state + HTTP health
#   logs                       Follow the server logs
#   validate [--backup]        Check / prepare the .mw/store data folder
#   install [--user|--system]  Install a systemd unit so it starts on boot
#   uninstall [--user|--system]Remove the systemd unit, clear the container's
#                              restart policy and stop it (store preserved).
#                              Warns if the tailscale units — which re-start the
#                              backend every 2 min — are still installed.
#   help                       Show this help
#
# Configuration (environment overrides):
#   MW_DIR        Host directory holding .mw/store   (default: /src/Miadi)
#   MW_PORT       Host port to listen on             (default: 3339)
#   MW_MODE       docker | local                     (default: docker)
#   MW_IMAGE      Docker image                        (default: jgwill/medicine-wheel:app)
#   MW_CONTAINER  Docker container name               (default: mw-miadi)
#   MW_REPO       Source checkout (local mode)        (default: /workspace/repos/jgwill/medicine-wheel)
#   MW_TS_SERVICE Tailscale VIP service name          (default: svc:mw)
#   MW_TS_HOST    Tailnet hostname for the service    (default: mw.tail3b11eb.ts.net)
#   MW_TS_CERT_DIR Where `tailscale cert` writes files (default: /etc/jgwill/mw)
#
# Tailscale commands (make the service reachable on the tailnet, reboot-durable):
#   tailscale-up               Provision cert + serve MW_TS_SERVICE → :MW_PORT
#   tailscale-down             Clear the serve config for MW_TS_SERVICE
#   tailscale-ensure           Idempotent self-heal: re-apply serve only if the
#                              VIP refuses :443 (the post-reboot split-brain)
#   install-tailscale [--user|--system]    Install boot unit + self-heal timer
#   uninstall-tailscale [--user|--system]  Remove the tailscale units
#
set -euo pipefail

# ── Configuration ─────────────────────────────────────────────────────
MW_DIR="${MW_DIR:-/src/Miadi}"
MW_PORT="${MW_PORT:-3339}"
MW_MODE="${MW_MODE:-docker}"
MW_IMAGE="${MW_IMAGE:-jgwill/medicine-wheel:app}"
MW_CONTAINER="${MW_CONTAINER:-mw-miadi}"
MW_REPO="${MW_REPO:-/workspace/repos/jgwill/medicine-wheel}"
MW_TS_SERVICE="${MW_TS_SERVICE:-svc:mw}"
MW_TS_HOST="${MW_TS_HOST:-mw.tail3b11eb.ts.net}"
MW_TS_CERT_DIR="${MW_TS_CERT_DIR:-/etc/jgwill/mw}"
TS_SERVICE_NAME="mwsrv-tailscale"

CONTAINER_PORT=3940
STORE_DIR="$MW_DIR/.mw/store"
RUN_DIR="$MW_DIR/.mw/run"
PIDFILE="$RUN_DIR/mwsrv.pid"
LOGFILE="$RUN_DIR/mwsrv.log"
SERVICE_NAME="mwsrv-miadi"
SELF="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/$(basename "${BASH_SOURCE[0]}")"

# ── Output helpers ────────────────────────────────────────────────────
c_grn=$'\e[32m'; c_red=$'\e[31m'; c_ylw=$'\e[33m'; c_dim=$'\e[2m'; c_bld=$'\e[1m'; c_rst=$'\e[0m'
say()  { printf '%s\n' "$*"; }
ok()   { printf '%s✅ %s%s\n' "$c_grn" "$*" "$c_rst"; }
warn() { printf '%s⚠️  %s%s\n' "$c_ylw" "$*" "$c_rst"; }
err()  { printf '%s❌ %s%s\n' "$c_red" "$*" "$c_rst" >&2; }
die()  { err "$*"; exit 1; }

# ── Mode flags ────────────────────────────────────────────────────────
parse_mode_flag() {
  for a in "$@"; do
    case "$a" in
      --docker) MW_MODE=docker ;;
      --local)  MW_MODE=local  ;;
    esac
  done
}

# --tag VALUE / --tag=VALUE → retarget MW_IMAGE to that tag of the MW image repo
parse_tag_flag() {
  local prev=""
  for a in "$@"; do
    case "$a"    in --tag=*) MW_IMAGE="jgwill/medicine-wheel:${a#*=}" ;; esac
    case "$prev" in --tag)   MW_IMAGE="jgwill/medicine-wheel:$a"      ;; esac
    prev="$a"
  done
}

# ── Docker helpers ────────────────────────────────────────────────────
docker_running() { docker ps     --format '{{.Names}}' 2>/dev/null | grep -qx "$MW_CONTAINER"; }
docker_exists()  { docker ps -a  --format '{{.Names}}' 2>/dev/null | grep -qx "$MW_CONTAINER"; }

start_docker() {
  command -v docker >/dev/null || die "docker not found on PATH"
  docker info >/dev/null 2>&1   || die "docker daemon is not reachable"
  mkdir -p "$STORE_DIR"
  if docker_running; then ok "already running (container: $MW_CONTAINER)"; return 0; fi
  if docker_exists; then
    docker start "$MW_CONTAINER" >/dev/null
  else
    docker run -d --name "$MW_CONTAINER" --restart unless-stopped \
      -p "$MW_PORT:$CONTAINER_PORT" \
      -v "$STORE_DIR:/data/store" \
      -e MW_DATA_DIR=/data/store \
      -e MW_STORAGE_PROVIDER=jsonl \
      -e PORT="$CONTAINER_PORT" \
      "$MW_IMAGE" >/dev/null
  fi
  ok "Medicine Wheel [docker] started → http://localhost:$MW_PORT"
}

stop_docker() {
  if docker_running; then docker stop "$MW_CONTAINER" >/dev/null && ok "stopped (container kept for fast restart)";
  else warn "not running (docker)"; fi
}

image_id()           { docker image inspect -f '{{.Id}}'   "$MW_IMAGE"     2>/dev/null || true; }
container_image_id() { docker inspect       -f '{{.Image}}' "$MW_CONTAINER" 2>/dev/null || true; }

# Pull the fresh image and recreate the container from it, draining the
# outdated one. The store lives in a host volume, so data is preserved.
upgrade_docker() {
  command -v docker >/dev/null || die "docker not found on PATH"
  docker info >/dev/null 2>&1   || die "docker daemon is not reachable"
  say "Pulling fresh image: ${c_bld}$MW_IMAGE${c_rst}"
  docker pull "$MW_IMAGE"
  local fresh_id cur_id; fresh_id="$(image_id)"; cur_id="$(container_image_id)"
  if docker_running && [ -n "$fresh_id" ] && [ "$cur_id" = "$fresh_id" ]; then
    ok "already running the fresh image ($MW_IMAGE) — nothing to drain"; http_health; return 0
  fi
  if docker_exists; then
    warn "draining outdated container '$MW_CONTAINER' (was image ${cur_id:7:12})"
    docker rm -f "$MW_CONTAINER" >/dev/null && ok "outdated container removed (store volume preserved)"
  fi
  start_docker
  ok "upgraded → ${c_bld}$MW_IMAGE${c_rst} (image ${fresh_id:7:12})"
  http_health
}

# ── Local helpers ─────────────────────────────────────────────────────
local_running() { [ -f "$PIDFILE" ] && kill -0 "$(cat "$PIDFILE" 2>/dev/null)" 2>/dev/null; }

start_local() {
  command -v node >/dev/null || die "node not found on PATH"
  mkdir -p "$STORE_DIR" "$RUN_DIR"
  if local_running; then ok "already running (pid $(cat "$PIDFILE"))"; return 0; fi
  local launcher
  if [ -f "$MW_REPO/dist/cli/mwsrv.js" ]; then launcher="node $MW_REPO/dist/cli/mwsrv.js"
  elif command -v mwsrv >/dev/null;        then launcher="mwsrv"
  else die "no mwsrv launcher: build $MW_REPO or install @medicine-wheel/app"; fi
  MW_STORAGE_PROVIDER=jsonl setsid bash -c \
    "exec $launcher -D '$MW_DIR' --port '$MW_PORT' --no-open" >"$LOGFILE" 2>&1 &
  echo $! > "$PIDFILE"
  sleep 1
  local_running && ok "Medicine Wheel [local] starting (pid $(cat "$PIDFILE")) → http://localhost:$MW_PORT (next dev, allow ~10s)" \
                || { err "failed to start; see $LOGFILE"; tail -n 20 "$LOGFILE" 2>/dev/null; return 1; }
}

stop_local() {
  if local_running; then
    local pid; pid="$(cat "$PIDFILE")"
    kill -TERM "-$pid" 2>/dev/null || kill -TERM "$pid" 2>/dev/null || true
    ok "stopped (pid $pid)"
  else warn "not running (local)"; fi
  rm -f "$PIDFILE"
}

# ── Lifecycle dispatch ────────────────────────────────────────────────
do_start()   { case "$MW_MODE" in docker) start_docker ;; local) start_local ;; *) die "unknown MW_MODE=$MW_MODE" ;; esac; }
do_stop()    { case "$MW_MODE" in docker) stop_docker  ;; local) stop_local  ;; *) die "unknown MW_MODE=$MW_MODE" ;; esac; }
do_restart() { do_stop || true; sleep 1; do_start; }
do_upgrade() { [ "$MW_MODE" = docker ] || die "upgrade is a docker-mode operation (MW_MODE=$MW_MODE)"; upgrade_docker; }

http_health() {
  if command -v curl >/dev/null; then
    # http_code_of already normalises a no-response curl to exactly "000";
    # appending our own `|| echo 000` here produced "000000", which compared
    # unequal to "000" and reported a dead port as healthy.
    local code; code="$(http_code_of "http://localhost:$MW_PORT" 3)"
    [ "$code" != "000" ] && ok "HTTP $code on :$MW_PORT" || warn "no HTTP response on :$MW_PORT"
  fi
}

do_status() {
  say "${c_bld}Medicine Wheel — Miadi${c_rst}  ${c_dim}(mode: $MW_MODE, port: $MW_PORT, store: $STORE_DIR)${c_rst}"
  case "$MW_MODE" in
    docker)
      if docker_running; then ok "container '$MW_CONTAINER' running"; docker ps --filter "name=^${MW_CONTAINER}$" --format '   {{.Status}}  {{.Ports}}'
      elif docker_exists; then warn "container '$MW_CONTAINER' exists but stopped"
      else warn "container '$MW_CONTAINER' not created"; fi ;;
    local)
      local_running && ok "local process running (pid $(cat "$PIDFILE"))" || warn "local process not running" ;;
  esac
  http_health
  systemd_status_hint
}

do_logs() {
  case "$MW_MODE" in
    docker) docker_exists && exec docker logs -f --tail 100 "$MW_CONTAINER" || die "no container '$MW_CONTAINER'" ;;
    local)  [ -f "$LOGFILE" ] && exec tail -n 100 -f "$LOGFILE" || die "no log at $LOGFILE" ;;
  esac
}

# ── Validate / prepare the store ──────────────────────────────────────
do_validate() {
  local backup=0; for a in "$@"; do [ "$a" = "--backup" ] && backup=1; done
  say "${c_bld}Validating store:${c_rst} $STORE_DIR"
  mkdir -p "$STORE_DIR"
  if [ "$backup" -eq 1 ] && ls "$STORE_DIR"/*.jsonl >/dev/null 2>&1; then
    local b="$MW_DIR/.mw/backup-$(date +%Y%m%d-%H%M%S)"; mkdir -p "$b"
    cp "$STORE_DIR"/*.jsonl "$b"/ && ok "backed up to $b"
  fi
  local total=0 bad=0
  shopt -s nullglob
  for f in "$STORE_DIR"/*.jsonl; do
    local n; n="$(node -e '
      const fs=require("fs");let ok=0,bad=0,ln=0;
      for(const l of fs.readFileSync(process.argv[1],"utf8").split("\n")){ln++;const t=l.trim();if(!t)continue;try{JSON.parse(t);ok++}catch(e){bad++;console.error("  bad line "+ln+" in "+process.argv[1])}}
      console.log(ok+" "+bad);' "$f")"
    local good="${n% *}" badn="${n#* }"
    total=$((total+good)); bad=$((bad+badn))
    printf '   %-18s %s record(s)%s\n' "$(basename "$f")" "$good" "$([ "$badn" -gt 0 ] && echo " — $badn malformed")"
  done
  shopt -u nullglob
  [ "$total" -eq 0 ] && warn "store is empty (a fresh start is fine)" || ok "$total record(s) total"
  if [ "$bad" -eq 0 ]; then ok "store is JSON-clean and ready"; else err "$bad malformed line(s) — fix before starting"; return 1; fi
}

# ── systemd integration ───────────────────────────────────────────────
# Internal: foreground runner used by the systemd unit (systemd owns lifecycle).
do_foreground() {
  mkdir -p "$STORE_DIR"
  case "$MW_MODE" in
    docker)
      command -v docker >/dev/null || die "docker not found"
      docker rm -f "$MW_CONTAINER" >/dev/null 2>&1 || true
      exec docker run --rm --name "$MW_CONTAINER" \
        -p "$MW_PORT:$CONTAINER_PORT" \
        -v "$STORE_DIR:/data/store" \
        -e MW_DATA_DIR=/data/store -e MW_STORAGE_PROVIDER=jsonl -e PORT="$CONTAINER_PORT" \
        "$MW_IMAGE" ;;
    local)
      local launcher="mwsrv"; [ -f "$MW_REPO/dist/cli/mwsrv.js" ] && launcher="node $MW_REPO/dist/cli/mwsrv.js"
      export MW_STORAGE_PROVIDER=jsonl
      exec $launcher -D "$MW_DIR" --port "$MW_PORT" --no-open ;;
  esac
}

systemd_scope() {  # echoes "user" or "system" from flags (default user)
  for a in "$@"; do case "$a" in --system) echo system; return;; --user) echo user; return;; esac; done
  echo user
}

unit_path() { [ "$1" = system ] && echo "/etc/systemd/system/${SERVICE_NAME}.service" || echo "$HOME/.config/systemd/user/${SERVICE_NAME}.service"; }
sysctl()    { if [ "$1" = system ]; then shift; sudo systemctl "$@"; else shift; systemctl --user "$@"; fi; }

systemd_status_hint() {
  systemctl --user is-active "$SERVICE_NAME" >/dev/null 2>&1 && say "   ${c_dim}systemd(user): active${c_rst}" || true
  systemctl is-active "$SERVICE_NAME" >/dev/null 2>&1 && say "   ${c_dim}systemd(system): active${c_rst}" || true
}

do_install() {
  local scope; scope="$(systemd_scope "$@")"
  local unit; unit="$(unit_path "$scope")"
  mkdir -p "$(dirname "$unit")"
  local wanted_by after
  if [ "$scope" = system ]; then wanted_by="multi-user.target"; after="docker.service network-online.target"; else wanted_by="default.target"; after="network-online.target"; fi
  cat > "/tmp/${SERVICE_NAME}.service" <<UNIT
[Unit]
Description=Medicine Wheel Server (Miadi) — port ${MW_PORT}
After=${after}
Wants=network-online.target

[Service]
Type=simple
Environment=MW_DIR=${MW_DIR} MW_PORT=${MW_PORT} MW_MODE=${MW_MODE} MW_IMAGE=${MW_IMAGE} MW_CONTAINER=${MW_CONTAINER} MW_REPO=${MW_REPO}
ExecStart=${SELF} _foreground
ExecStop=/usr/local/bin/docker stop ${MW_CONTAINER}
Restart=always
RestartSec=5
KillMode=mixed

[Install]
WantedBy=${wanted_by}
UNIT
  # local mode has no container to stop — drop the docker ExecStop
  [ "$MW_MODE" = local ] && sed -i '/^ExecStop=/d' "/tmp/${SERVICE_NAME}.service"

  if [ "$scope" = system ]; then sudo cp "/tmp/${SERVICE_NAME}.service" "$unit"; else cp "/tmp/${SERVICE_NAME}.service" "$unit"; fi
  rm -f "/tmp/${SERVICE_NAME}.service"
  sysctl "$scope" daemon-reload
  sysctl "$scope" enable --now "$SERVICE_NAME"
  ok "installed systemd unit ($scope): $unit"
  if [ "$scope" = user ]; then
    warn "for start-at-boot without login, run:  loginctl enable-linger $USER"
  fi
  say "manage with:  systemctl ${scope:+--$scope} status $SERVICE_NAME   (use --user for user scope)"
}

# Uninstall means the service stops and stays stopped. Removing the unit alone
# is not enough: the container carries `--restart unless-stopped` and the
# tailscale self-heal timer calls `do_start` whenever :MW_PORT goes silent.
# Leaving either behind resurrects the service within two minutes.
do_uninstall() {
  local scope; scope="$(systemd_scope "$@")"
  local unit; unit="$(unit_path "$scope")"
  sysctl "$scope" disable --now "$SERVICE_NAME" 2>/dev/null || true
  if [ "$scope" = system ]; then sudo rm -f "$unit"; else rm -f "$unit"; fi
  sysctl "$scope" daemon-reload 2>/dev/null || true
  ok "removed systemd unit ($scope)"

  # The tailscale self-heal timer restarts the backend on its own schedule.
  if systemctl --user list-unit-files 2>/dev/null | grep -q "^${TS_SERVICE_NAME}" \
  || systemctl        list-unit-files 2>/dev/null | grep -q "^${TS_SERVICE_NAME}"; then
    warn "tailscale units still installed — they re-start this service every 2 min"
    say  "   run:  $SELF uninstall-tailscale [--user|--system]"
  fi

  # Clear the restart policy before stopping, or docker revives it on daemon start.
  if [ "$MW_MODE" = docker ] && docker_exists; then
    docker update --restart=no "$MW_CONTAINER" >/dev/null 2>&1 || true
    docker_running && docker stop "$MW_CONTAINER" >/dev/null 2>&1 || true
    ok "container '$MW_CONTAINER' stopped, restart policy cleared (store preserved)"
  fi
}

# ── Tailscale VIP service integration ─────────────────────────────────
# Expose the running MW server on the tailnet as a Tailscale VIP Service
# (MW_TS_SERVICE → MW_TS_HOST), decoupled from any other service's lifecycle.
ts_bin() { command -v tailscale >/dev/null || die "tailscale not found on PATH"; }

# Provision the TLS cert (best-effort) and apply the serve proxy mapping.
ts_up() {
  ts_bin
  mkdir -p "$MW_TS_CERT_DIR" 2>/dev/null || true
  tailscale cert \
    --cert-file "$MW_TS_CERT_DIR/$MW_TS_HOST.crt" \
    --key-file  "$MW_TS_CERT_DIR/$MW_TS_HOST.key" \
    "$MW_TS_HOST" >/dev/null 2>&1 || true
  tailscale serve --service="$MW_TS_SERVICE" --bg --https=443 "127.0.0.1:$MW_PORT"
  ok "tailscale serve: $MW_TS_HOST → 127.0.0.1:$MW_PORT ($MW_TS_SERVICE)"
}

ts_down() { ts_bin; tailscale serve clear "$MW_TS_SERVICE" 2>/dev/null && ok "cleared $MW_TS_SERVICE" || warn "nothing to clear"; }

# Idempotent self-heal. The VIP refusing :443 (curl code 000) means the serve
# handler was wiped while the node still advertises the service — re-apply.
# Any HTTP code (incl. 502) means the handler is present; leave it alone.
# http_code for a URL, "000" when there is no response. `|| true` keeps a
# non-zero curl exit (timeout=28, refused=7) from tripping `set -e`.
http_code_of() { local c; c="$(curl -s -o /dev/null -w '%{http_code}' --max-time "${2:-8}" "$1" 2>/dev/null)" || true; printf '%s' "${c:-000}"; }

ts_ensure() {
  ts_bin
  command -v curl >/dev/null || die "curl required for tailscale-ensure"
  # 1) Backend: own container, own lifecycle (decoupled from miadi/others).
  if [ "$(http_code_of "http://127.0.0.1:$MW_PORT/" 6)" = "000" ]; then
    warn "backend :$MW_PORT down — starting MW server"
    do_start || true
    sleep 3
  fi
  # 2) Serve handler: "000" on the VIP means the node still advertises the
  #    service but the proxy mapping was wiped (post-reboot split-brain).
  local code; code="$(http_code_of "https://$MW_TS_HOST/" 8)"
  if [ "$code" = "000" ]; then
    warn "$MW_TS_HOST refused :443 — serve handler missing, re-applying"
    ts_up
  else
    ok "$MW_TS_HOST reachable (HTTP $code) — serve handler present"
  fi
}

do_install_tailscale() {
  local scope; scope="$(systemd_scope "$@")"
  [ "$scope" = system ] && local SUDO=sudo || local SUDO=""
  local dir; [ "$scope" = system ] && dir=/etc/systemd/system || dir="$HOME/.config/systemd/user"
  mkdir -p "$dir"
  local after; [ "$scope" = system ] && after="network-online.target tailscaled.service docker.service" || after="network-online.target"
  local wanted; [ "$scope" = system ] && wanted="multi-user.target" || wanted="default.target"

  # Boot unit: ensure container is up, then apply the serve mapping.
  $SUDO tee "$dir/${TS_SERVICE_NAME}.service" >/dev/null <<UNIT
[Unit]
Description=Medicine Wheel Tailscale Service ($MW_TS_HOST → :$MW_PORT)
After=$after
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
Environment=MW_DIR=$MW_DIR MW_PORT=$MW_PORT MW_TS_SERVICE=$MW_TS_SERVICE MW_TS_HOST=$MW_TS_HOST MW_TS_CERT_DIR=$MW_TS_CERT_DIR
ExecStartPre=$SELF start
ExecStart=$SELF tailscale-up
ExecStop=$SELF tailscale-down

[Install]
WantedBy=$wanted
UNIT

  # Self-heal watchdog: re-apply the serve mapping if the VIP goes silent.
  $SUDO tee "$dir/${TS_SERVICE_NAME}-ensure.service" >/dev/null <<UNIT
[Unit]
Description=Medicine Wheel Tailscale self-heal (re-apply serve if VIP silent)
After=$after

[Service]
Type=oneshot
Environment=MW_DIR=$MW_DIR MW_PORT=$MW_PORT MW_TS_SERVICE=$MW_TS_SERVICE MW_TS_HOST=$MW_TS_HOST MW_TS_CERT_DIR=$MW_TS_CERT_DIR
ExecStart=$SELF tailscale-ensure
UNIT

  $SUDO tee "$dir/${TS_SERVICE_NAME}-ensure.timer" >/dev/null <<UNIT
[Unit]
Description=Re-check Medicine Wheel tailnet reachability every 2 minutes

[Timer]
OnBootSec=90
OnUnitActiveSec=120
Persistent=true

[Install]
WantedBy=timers.target
UNIT

  sysctl "$scope" daemon-reload
  sysctl "$scope" enable --now "${TS_SERVICE_NAME}.service"
  sysctl "$scope" enable --now "${TS_SERVICE_NAME}-ensure.timer"
  ok "installed tailscale units ($scope): ${TS_SERVICE_NAME}.service + ${TS_SERVICE_NAME}-ensure.timer"
  [ "$scope" = user ] && warn "for start-at-boot without login:  loginctl enable-linger $USER"
}

do_uninstall_tailscale() {
  local scope; scope="$(systemd_scope "$@")"
  local dir; [ "$scope" = system ] && dir=/etc/systemd/system || dir="$HOME/.config/systemd/user"
  [ "$scope" = system ] && local SUDO=sudo || local SUDO=""
  sysctl "$scope" disable --now "${TS_SERVICE_NAME}-ensure.timer" 2>/dev/null || true
  sysctl "$scope" disable --now "${TS_SERVICE_NAME}.service" 2>/dev/null || true
  $SUDO rm -f "$dir/${TS_SERVICE_NAME}.service" "$dir/${TS_SERVICE_NAME}-ensure.service" "$dir/${TS_SERVICE_NAME}-ensure.timer"
  sysctl "$scope" daemon-reload 2>/dev/null || true
  ok "removed tailscale units ($scope)"
}

# ── Help ──────────────────────────────────────────────────────────────
# Print the contiguous comment header (lines after the shebang, up to the
# first non-comment line) so help stays in sync with the docs above.
do_help() { awk 'NR>1 && /^[^#]/{exit} NR>1{sub(/^# ?/,"");print}' "$SELF"; }

# ── Main ──────────────────────────────────────────────────────────────
cmd="${1:-help}"; shift || true
parse_mode_flag "$@"
parse_tag_flag "$@"
case "$cmd" in
  start)        do_start ;;
  stop)         do_stop ;;
  restart)      do_restart ;;
  upgrade|refresh) do_upgrade ;;
  status|st)    do_status ;;
  logs|log)     do_logs ;;
  validate|val) do_validate "$@" ;;
  install)      do_install "$@" ;;
  uninstall)    do_uninstall "$@" ;;
  tailscale-up|ts-up)          ts_up ;;
  tailscale-down|ts-down)      ts_down ;;
  tailscale-ensure|ts-ensure)  ts_ensure ;;
  install-tailscale)           do_install_tailscale "$@" ;;
  uninstall-tailscale)         do_uninstall_tailscale "$@" ;;
  _foreground)  do_foreground ;;
  help|-h|--help) do_help ;;
  *) err "unknown command: $cmd"; do_help; exit 1 ;;
esac
