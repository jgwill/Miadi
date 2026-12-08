#!/usr/bin/env bash
# install.sh — render and install the miadi-server user unit from this repo.
#
# Renders two templates into the user's config, then enables the unit:
#   miadi-server.sh        -> $CONFIG_HOME/jgwill/miadi-server.sh   (ExecStart)
#   miadi-server.service.in-> $CONFIG_HOME/systemd/user/<name>.service
#
# The installed copies are GENERATED. Edit the templates here and re-run.
#
#   ./install.sh                       # install with built-in defaults
#   ./install.sh --profile ./prod.env  # install with a profile file
#   ./install.sh --mode dev            # install and set mode to dev
#   ./install.sh --no-start            # render + enable, do not start
#   ./install.sh --dry-run             # print what would be written, write nothing

set -euo pipefail
. "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"

DRY_RUN=0
DO_START=1
while [ $# -gt 0 ]; do
  case "$1" in
    --profile)  export MIADI_PROFILE_FILE="$2"; shift 2 ;;
    --mode)     MIADI_MODE="$2"; shift 2 ;;
    --no-start) DO_START=0; shift ;;
    --dry-run)  DRY_RUN=1; shift ;;
    -h|--help)  sed -n '2,14p' "$0"; exit 0 ;;
    *)          err "unknown argument: $1"; exit 2 ;;
  esac
done

# --profile is read by _lib.sh at source time, so re-source when it was passed.
if [ -n "${MIADI_PROFILE_FILE:-}" ]; then
  . "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)/_lib.sh"
fi

info "profile:  $MIADI_LOADED_PROFILE"
info "user:     $MIADI_USER"
info "project:  $MIADI_PROJECT_DIR"
info "port:     $MIADI_PORT"
info "unit:     $UNIT_PATH"
info "wrapper:  $WRAPPER_PATH"
info "mode:     $MIADI_MODE"

if [ ! -d "$MIADI_PROJECT_DIR" ]; then
  err "project dir does not exist: $MIADI_PROJECT_DIR"; exit 1
fi
if [ ! -x "$MIADI_NODE_BIN_DIR/node" ]; then
  err "no node at $MIADI_NODE_BIN_DIR/node — set MIADI_NODE_BIN_DIR"; exit 1
fi

if [ "$DRY_RUN" -eq 1 ]; then
  warn "dry run — nothing written"
  printf '\n--- %s ---\n' "$WRAPPER_PATH"
  sed -e "s|@MODE_FILE@|$MODE_FILE|g" -e "s|@PROJECT_DIR@|$MIADI_PROJECT_DIR|g" \
      "$DEPLOY_DIR/miadi-server.sh"
  printf '\n--- %s ---\n' "$UNIT_PATH"
  sed -e "s|@PORT@|$MIADI_PORT|g" -e "s|@WRAPPER@|$WRAPPER_PATH|g" \
      -e "s|@PROJECT_DIR@|$MIADI_PROJECT_DIR|g" -e "s|@NODE_PATH@|$MIADI_UNIT_PATH_ENV|g" \
      "$DEPLOY_DIR/miadi-server.service.in"
  exit 0
fi

mkdir -p "$JGWILL_DIR" "$(dirname "$MODE_FILE")" "$UNIT_DIR"

sed -e "s|@MODE_FILE@|$MODE_FILE|g" -e "s|@PROJECT_DIR@|$MIADI_PROJECT_DIR|g" \
    "$DEPLOY_DIR/miadi-server.sh" > "$WRAPPER_PATH"
chmod +x "$WRAPPER_PATH"
ok "wrapper written: $WRAPPER_PATH"

printf '%s\n' "$MIADI_MODE" > "$MODE_FILE"
ok "mode written: $MODE_FILE ($MIADI_MODE)"

sed -e "s|@PORT@|$MIADI_PORT|g" -e "s|@WRAPPER@|$WRAPPER_PATH|g" \
    -e "s|@PROJECT_DIR@|$MIADI_PROJECT_DIR|g" -e "s|@NODE_PATH@|$MIADI_UNIT_PATH_ENV|g" \
    "$DEPLOY_DIR/miadi-server.service.in" > "$UNIT_PATH"
ok "unit written: $UNIT_PATH"

uctl daemon-reload
uctl enable "$MIADI_SYSTEMD_SERVICE_NAME" >/dev/null 2>&1 || true
ok "unit enabled"

if [ "$DO_START" -eq 1 ]; then
  uctl restart "$MIADI_SYSTEMD_SERVICE_NAME"
  ok "unit restarted"
  wait_health 60 || { err "not healthy — journal tail:"; ujournal -n 30 --no-pager; exit 1; }
else
  warn "--no-start given; run ./restart.sh when ready"
fi
