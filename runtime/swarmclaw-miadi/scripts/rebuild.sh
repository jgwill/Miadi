#!/usr/bin/env bash
# Rebuild jgwill/miadi-swarm and recreate swarmclaw-swarmclaw-1, so that changes to the
# Dockerfile, to docker-compose.yml (mounts) or to /srv/miadi/swarmclaw/.env.local take effect,
# and so that a newly published factory package lands. Ends with miadi-swarm-check, then pushes
# the image as <swarmclaw version>-<built yyMMddHHmm> and latest (scripts/push.sh).
#
#   scripts/rebuild.sh           check, build, recreate, verify
#   scripts/rebuild.sh --force   recreate even while agent runs are queued or running
#
# Stops at the first failed step. The full output of every step goes to
# /srv/miadi/swarmclaw/logs/rebuild-<timestamp>.log.
set -uo pipefail

ROOT=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
STATE=/srv/miadi/swarmclaw
ENV_FILE=$STATE/.env.local
CONTAINER=swarmclaw-swarmclaw-1
LOG=$STATE/logs/rebuild-$(date +%y%m%d%H%M%S).log

force=0
for arg in "$@"; do
  case $arg in
    --force) force=1 ;;
    -h|--help) sed -n '2,9p' "$0"; exit 0 ;;
    *) echo "unknown argument: $arg" >&2; exit 2 ;;
  esac
done

mkdir -p "$STATE/logs"
fail() { echo "FAIL: $1 (log: $LOG)" >&2; exit 1; }
step() { echo "== $1" | tee -a "$LOG"; }

bind_mounts() {  # prints "<source> <target>" for every bind mount in the resolved compose file
  docker compose config --format json | python3 -c '
import json, sys
for svc in json.load(sys.stdin)["services"].values():
    for v in svc.get("volumes", []):
        if v.get("type") == "bind":
            print(v["source"], v["target"])
'
}

cd "$ROOT" || fail "cd $ROOT"

step "compose file and env file"
docker compose config --quiet >>"$LOG" 2>&1 || fail "docker-compose.yml does not parse"
[ -f "$ENV_FILE" ] || fail "$ENV_FILE is missing"

step "mount sources"
# Docker creates a missing bind-mount source as an empty root-owned directory, which hides a
# mistyped path. Check every source first; sudo covers sources mia cannot traverse (/home/jgi).
missing=0
while read -r src _; do
  if [ -e "$src" ] || sudo -n test -e "$src" 2>/dev/null; then continue; fi
  echo "   missing: $src"
  missing=1
done < <(bind_mounts)
[ "$missing" = 0 ] || fail "create the missing mount sources, then run again"

step "active agent runs"
if docker ps -q --filter "name=^${CONTAINER}$" | grep -q .; then
  active=$(docker exec "$CONTAINER" sqlite3 -readonly /app/data/swarmclaw.db \
    "select count(*) from runtime_runs where json_extract(data,'\$.status') in ('queued','running')" 2>>"$LOG") \
    || fail "could not read runtime_runs"
  echo "   $active queued or running"
  if [ "$active" != 0 ] && [ "$force" = 0 ]; then
    fail "a recreate would cut those runs off; wait for them or pass --force"
  fi
fi

step "tmux seats"
# Not a stop: the old container saves its tmux sessions when it stops, and the new one restores
# them and resumes the agents that were running (miadi-swarm-tmux). An older image has neither.
if docker ps -q --filter "name=^${CONTAINER}$" | grep -q .; then
  docker exec "$CONTAINER" sh -c 'command -v miadi-swarm-tmux >/dev/null && miadi-swarm-tmux status' 2>&1 \
    | sed 's/^/   /' | tee -a "$LOG" \
    || echo "   this image has no miadi-swarm-tmux: its tmux sessions, if any, are not saved and do not come back" | tee -a "$LOG"
fi

step "build"
# The factory layer is rebuilt when apt.sanctuaireagentique.com publishes a new package: its
# Packages index hash is the layer's FACTORY_REFRESH.
refresh=$(curl -fsS -m 20 https://apt.sanctuaireagentique.com/dists/stable/main/binary-amd64/Packages | sha256sum | cut -c1-16) \
  || fail "could not read the factory's apt index"
echo "   factory index $refresh"
docker compose build --build-arg FACTORY_REFRESH="$refresh" >>"$LOG" 2>&1 || fail "image build"

step "recreate"
docker compose up -d --force-recreate >>"$LOG" 2>&1 || fail "docker compose up"

step "health"
curl -sf -m 5 --retry 40 --retry-delay 3 --retry-all-errors http://127.0.0.1:3456/api/healthz >>"$LOG" 2>&1 \
  || fail "/api/healthz did not answer within about two minutes"

step "env and mounts reached the container"
env_missing=$(comm -23 \
  <(grep -oE '^[A-Za-z_][A-Za-z0-9_]*=' "$ENV_FILE" | tr -d = | sort -u) \
  <(docker inspect "$CONTAINER" --format '{{range .Config.Env}}{{println .}}{{end}}' | grep -oE '^[A-Za-z_][A-Za-z0-9_]*' | sort -u))
mounts_missing=$(comm -23 \
  <(bind_mounts | awk '{print $2}' | sort -u) \
  <(docker inspect "$CONTAINER" --format '{{range .Mounts}}{{println .Destination}}{{end}}' | sort -u))
[ -z "$env_missing" ] || fail "env keys missing in the container: $(echo $env_missing)"
[ -z "$mounts_missing" ] || fail "mounts missing in the container: $(echo $mounts_missing)"
echo "   $(docker inspect "$CONTAINER" --format '{{len .Config.Env}} env vars, {{len .Mounts}} mounts, image {{.Config.Image}}')"

step "factory check (miadi-swarm-check)"
docker exec "$CONTAINER" miadi-swarm-check -q | tee -a "$LOG"
[ "${PIPESTATUS[0]}" = 0 ] || fail "miadi-swarm-check: run it in the container for every line"

step "push (scripts/push.sh)"
bash "$ROOT/scripts/push.sh" 2>&1 | tee -a "$LOG"
[ "${PIPESTATUS[0]}" = 0 ] || fail "docker push"

echo "done. The daemon (scheduler, Telegram bot) starts 20 to 100 seconds later, when the old container's lease lapses."
