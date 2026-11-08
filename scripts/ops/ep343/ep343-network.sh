#!/usr/bin/env bash
# ep343-network.sh — bring up and work the Miadi Pi Network room for episode 343.
#
# Episode 343 is a FORWARD REFERENCE. This script does not mint a vessel, does not
# register on the chronicle medicine wheel, and does not create the episode. It
# starts the network the episode will meet on, and nothing beyond that.
#
#   goal of ep343: revising episode 044 ("Decompose and Begin Again")
#                  with multiple agents in a community ceremony
#   room on the wire: project `miadi-chronicle-343`
#
# The hub itself is a gaia host service, installed and owned there:
#   jgwill/gaia:linux_migration/25-miadi-pi-network-tailscale-autostart.sh
#   svc:pi -> https://pi.tail3b11eb.ts.net -> 127.0.0.1:8787
# This script never starts, stops or restarts that hub. The hub is a shared
# relation: other people's peers are on it.
#
# Usage:
#   ./ep343-network.sh status                    hub reachability + who is in the room
#   ./ep343-network.sh env [--write]             show (or write) the peer identity
#   ./ep343-network.sh up                        verify the hub, join the coordinator peer
#   ./ep343-network.sh roster                    the circle, and the command each seat joins with
#   ./ep343-network.sh join <seat>               join one seat from the roster
#   ./ep343-network.sh send <peer> "<prompt>"    ask another peer, wait for the reply
#   ./ep343-network.sh leave [<name>]            unregister a peer this script joined
#
# Ref: jgwill/gaia#81, jgwill/miadi-orchestration-kit#48, #49

set -euo pipefail

HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
OPS_DIR="$(cd "${HERE}/.." && pwd)"
# shellcheck source=../miadi-paths.sh
. "${OPS_DIR}/miadi-paths.sh"

readonly ENV_FILE="${EP343_ENV_FILE:-${HERE}/ep343-network.env}"
readonly ENV_EXAMPLE="${HERE}/ep343-network.env.example"
readonly KIT_ROOT="${MIADI_PI_NETWORK_KIT_ROOT:-/workspace/repos/jgwill/miadi-orchestration-kit}"
readonly MPN="${KIT_ROOT}/claude/miadi-pi-network/scripts/mpn.mjs"
readonly ROOM="miadi-chronicle-343"

die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
ok()  { printf '  ✓ %s\n' "$*"; }
note() { printf '  · %s\n' "$*"; }

# The circle. A seat is a name and the purpose another agent reads before asking
# it anything. Seats are RESERVATIONS, not registrations: this script never
# registers a peer that has no agent behind it, because a peer that is present
# and cannot answer is worse than an absent one.
roster_seats() {
  cat <<'SEATS'
east-vision	Receives episode 044 as it stands and names what this revision is for. Does not edit.
south-method	Grows what the revision needs — grounding, sources, structural tension — before anything is rewritten.
west-revision	Does the revising. Holds the tension in the doing and changes only what the circle consented to.
north-record	Returns what changed to the chronicle, so the revision is readable after the ceremony ends.
SEATS
}

# ---------------------------------------------------------------------------
# Environment
# ---------------------------------------------------------------------------
load_env() {
  # Identity: the local env file wins, then the example's defaults, then the shell.
  if [[ -f "$ENV_FILE" ]]; then
    set -a; . "$ENV_FILE"; set +a
  fi
  : "${MIADI_PI_NETWORK_URL:=https://pi.tail3b11eb.ts.net}"
  : "${MIADI_PI_NETWORK_PROJECT:=${ROOM}}"
  : "${MIADI_PI_NETWORK_NAME:=ep343-coordinator}"
  : "${MIADI_PI_NETWORK_PURPOSE:=Holds the ep343 circle: revising episode 044 with multiple agents. A human is watching this peer.}"

  # An EMPTY variable is not an unset one. mpn.mjs defaults on `undefined` only,
  # so an exported-but-empty MIADI_PI_NETWORK_URL (the state /opt/binscripts/etc/
  # bash_env_common can leave a shell in) crashes it with ERR_INVALID_URL rather
  # than falling back. Re-assert every value rather than trusting the export.
  [[ -n "${MIADI_PI_NETWORK_URL}" ]] || MIADI_PI_NETWORK_URL="https://pi.tail3b11eb.ts.net"
  [[ -n "${MIADI_PI_NETWORK_PROJECT}" ]] || MIADI_PI_NETWORK_PROJECT="$ROOM"
  [[ -n "${MIADI_PI_NETWORK_NAME}" ]] || MIADI_PI_NETWORK_NAME="ep343-coordinator"

  export MIADI_PI_NETWORK_URL MIADI_PI_NETWORK_PROJECT MIADI_PI_NETWORK_NAME MIADI_PI_NETWORK_PURPOSE
}

load_token() {
  # One home for the token: the hub's own EnvironmentFile. Everything else
  # references it. Read it without sourcing, so a stray line cannot execute.
  local candidate
  if [[ -n "${MIADI_PI_NETWORK_TOKEN:-}" ]]; then
    export MIADI_PI_NETWORK_TOKEN
    return 0
  fi
  for candidate in "${MIADI_ETC}/miadi-pi-network/hub.env" /etc/jgwill/miadi-pi-network/hub.env; do
    [[ -r "$candidate" ]] || continue
    MIADI_PI_NETWORK_TOKEN=$(sed -n 's/^MIADI_PI_NETWORK_TOKEN=//p' "$candidate" | tail -1)
    if [[ -n "$MIADI_PI_NETWORK_TOKEN" ]]; then
      export MIADI_PI_NETWORK_TOKEN
      return 0
    fi
  done
  die "no network token. Export MIADI_PI_NETWORK_TOKEN, or make ${MIADI_ETC}/miadi-pi-network/hub.env readable by $(id -un). It is never printed by this script."
}

mpn() {
  [[ -x "$MPN" || -f "$MPN" ]] || die "mpn client not found at ${MPN} (set MIADI_PI_NETWORK_KIT_ROOT)"
  node "$MPN" "$@"
}

# ---------------------------------------------------------------------------
# Commands
# ---------------------------------------------------------------------------
cmd_env() {
  load_env
  if [[ "${1:-}" == "--write" ]]; then
    [[ -f "$ENV_FILE" ]] && die "${ENV_FILE} already exists; edit it or delete it first"
    [[ -f "$ENV_EXAMPLE" ]] || die "${ENV_EXAMPLE} is missing"
    install -m 600 "$ENV_EXAMPLE" "$ENV_FILE"
    ok "wrote ${ENV_FILE} (0600) from the example — edit NAME and PURPOSE for this peer"
    return 0
  fi
  echo "# ep343 peer identity (token deliberately absent — see load_token in this script)"
  echo "export MIADI_PI_NETWORK_URL='${MIADI_PI_NETWORK_URL}'"
  echo "export MIADI_PI_NETWORK_PROJECT='${MIADI_PI_NETWORK_PROJECT}'"
  echo "export MIADI_PI_NETWORK_NAME='${MIADI_PI_NETWORK_NAME}'"
  echo "export MIADI_PI_NETWORK_PURPOSE='${MIADI_PI_NETWORK_PURPOSE}'"
  echo "export MIADI_PI_NETWORK_TOKEN   # value from ${MIADI_ETC}/miadi-pi-network/hub.env"
}

cmd_status() {
  load_env
  load_token
  echo "ep343 network"
  echo "  hub:  ${MIADI_PI_NETWORK_URL}"
  echo "  room: ${MIADI_PI_NETWORK_PROJECT}"
  echo "  peer: ${MIADI_PI_NETWORK_NAME}"
  echo
  mpn status
}

cmd_up() {
  load_env
  load_token

  local health
  health=$(curl --silent --max-time 10 --write-out '\n%{http_code}' "${MIADI_PI_NETWORK_URL}/health" || true)
  local code="${health##*$'\n'}"
  [[ "$code" == 200 ]] || die "hub at ${MIADI_PI_NETWORK_URL} answered ${code:-nothing} on /health — it is not up, or this host is off the tailnet. This script does not start it: run the gaia installer."
  ok "hub is up: ${MIADI_PI_NETWORK_URL}/health -> 200"
  note "$(printf '%s' "$health" | head -1)"

  local unauth
  unauth=$(curl --silent --output /dev/null --max-time 10 --write-out '%{http_code}' \
    "${MIADI_PI_NETWORK_URL}/v1/agents" || true)
  [[ "$unauth" == 401 ]] || die "hub answered ${unauth} to an unauthenticated read — stop and report this before joining anything"
  ok "unauthenticated reads are rejected (401)"

  mpn join --name "$MIADI_PI_NETWORK_NAME" --purpose "$MIADI_PI_NETWORK_PURPOSE"
  ok "joined ${MIADI_PI_NETWORK_NAME} in room ${MIADI_PI_NETWORK_PROJECT}"
  echo
  mpn peers --name "$MIADI_PI_NETWORK_NAME" || true
  echo
  echo "The room exists. Seats are open — ./ep343-network.sh roster"
}

cmd_roster() {
  load_env
  echo "ep343 circle — room ${MIADI_PI_NETWORK_PROJECT}"
  echo "Revising episode 044 with multiple agents. Episode 343 is not minted."
  echo
  local seat purpose
  while IFS=$'\t' read -r seat purpose; do
    [[ -n "$seat" ]] || continue
    printf '  %-14s %s\n' "$seat" "$purpose"
  done < <(roster_seats)
  echo
  echo "An agent takes a seat with:"
  echo "  ${HERE}/ep343-network.sh join <seat>"
  echo
  echo "Or directly, from any host that can reach the hub:"
  echo "  export MIADI_PI_NETWORK_URL='${MIADI_PI_NETWORK_URL}'"
  echo "  export MIADI_PI_NETWORK_PROJECT='${MIADI_PI_NETWORK_PROJECT}'"
  echo "  export MIADI_PI_NETWORK_TOKEN=...   # out of band"
  echo "  node ${MPN} join --name <seat> --purpose '<the seat's purpose, plus whether a human is watching>'"
}

cmd_join() {
  local seat="${1:-}"
  [[ -n "$seat" ]] || die "usage: ep343-network.sh join <seat>   (see: ep343-network.sh roster)"
  load_env
  load_token

  local purpose
  purpose=$(roster_seats | awk -F'\t' -v s="$seat" '$1 == s { print $2 }')
  [[ -n "$purpose" ]] || die "'${seat}' is not a seat in the circle. Run: ep343-network.sh roster"

  # A seat joined from a shell has no agent behind it until one takes the turn.
  # Say so in the purpose rather than letting another peer discover it by asking.
  mpn join --name "$seat" --purpose "${purpose} (seat opened from ${HOSTNAME:-$(hostname)}; confirm a human or an agent is behind it before relying on a reply)"
  ok "joined ${seat}"
  mpn peers --name "$seat" || true
}

cmd_send() {
  local peer="${1:-}" prompt="${2:-}"
  [[ -n "$peer" && -n "$prompt" ]] || die 'usage: ep343-network.sh send <peer> "<prompt>"'
  load_env
  load_token
  mpn send "$peer" "$prompt" --name "$MIADI_PI_NETWORK_NAME" --await "${EP343_AWAIT:-180}"
}

cmd_leave() {
  load_env
  load_token
  local name="${1:-$MIADI_PI_NETWORK_NAME}"
  mpn leave --name "$name"
  ok "left as ${name} — the hub and every other peer are untouched"
}

case "${1:-status}" in
  status)  shift || true; cmd_status "$@" ;;
  env)     shift || true; cmd_env "$@" ;;
  up)      shift || true; cmd_up "$@" ;;
  roster)  shift || true; cmd_roster "$@" ;;
  join)    shift || true; cmd_join "$@" ;;
  send)    shift || true; cmd_send "$@" ;;
  leave)   shift || true; cmd_leave "$@" ;;
  -h|--help|help) sed -n '2,30p' "${BASH_SOURCE[0]}" | sed 's/^# \{0,1\}//' ;;
  *) die "unknown command '$1' — try: status env up roster join send leave" ;;
esac
