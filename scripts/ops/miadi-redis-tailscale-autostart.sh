#!/usr/bin/env bash
# miadi-redis-tailscale-autostart.sh
# Publish the miadi-redis REST gateway as a Tailscale named service.
#
#   https://red.tail3b11eb.ts.net -> 127.0.0.1:${MIADI_REDIS_REST_PORT:-6336}
#
# Sibling of the family in /a/src/gaia/linux_migration (frozen provenance):
#   18-miadi-autostart.sh                     (svc:miadi    -> 3335)
#   21-iaip-tailscale-autostart.sh            (svc:iaip     -> 9946)
#   22-asterion-tailscale-autostart.sh        (svc:asterion -> 3336)
#   23-kherix-tailscale-autostart.sh          (svc:kherix   -> 8643)
#
# WHY "red": short enough to autocomplete from one keystroke. Nothing else on
# this tailnet starts with "r", where "m" already forks between miadi and mw.
#
# WHAT MAKES THIS ONE DIFFERENT FROM ITS SIBLINGS
# The others publish an API. This publishes the application's entire state —
# every session, PDE record, STC mention and narrative beat — behind one bearer
# token. So it refuses to advertise until it has PROVEN the gateway rejects an
# unauthenticated read, and after publishing it re-proves that through the
# tailnet URL rather than assuming the proxy preserved it. A database that
# answers without a token must never reach the tailnet, and the way to keep
# that true is to make the installer fail closed rather than to remember it.
#
# The Tailscale API token defines svc:red and approves this tagged host. It is
# used only during installation and is never written to disk or systemd.
#
# Usage:
#   TAILSCALE_API_TOKEN=tskey-api-... ./scripts/ops/miadi-redis-tailscale-autostart.sh
#
# Control:
#   systemctl --user status miadi-redis-tailscale.service
#   systemctl --user restart miadi-redis-tailscale.service
#   systemctl --user stop miadi-redis-tailscale.service     # takes it off the tailnet
#
# Ref: jgwill/Miadi#639

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
# shellcheck source=./miadi-paths.sh
. "${REPO_ROOT}/scripts/ops/miadi-paths.sh"

readonly USER_NAME="${MIADI_REDIS_TAILSCALE_USER:-mia}"
readonly TAILNET="${MIADI_TAILNET:-tail3b11eb.ts.net}"
readonly API_TAILNET="${TAILSCALE_API_TAILNET:--}"
readonly SERVICE_SHORT="${MIADI_REDIS_SERVICE_NAME:-red}"
readonly SERVICE_NAME="svc:${SERVICE_SHORT}"
readonly DOMAIN="${SERVICE_SHORT}.${TAILNET}"
readonly NODE_TAG="tag:server"
readonly API_BASE="https://api.tailscale.com/api/v2"
readonly DOCKER_ENV="${REPO_ROOT}/docker/.env"

die() { printf 'ERROR: %s\n' "$*" >&2; exit 1; }
ok()  { printf '  ✓ %s\n' "$*"; }

read_env_value() {
    # Reads KEY=value from a dotenv file without sourcing it, so a stray command
    # substitution in an unrelated line cannot execute.
    local file="$1" key="$2"
    [[ -f "$file" ]] || return 0
    sed -n "s/^[[:space:]]*${key}=//p" "$file" | tail -1 | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

[[ -n "${TAILSCALE_API_TOKEN:-}" ]] || die "TAILSCALE_API_TOKEN is required"
[[ -f "$DOCKER_ENV" ]] || die "$DOCKER_ENV not found; the stack has not been configured"

LOCAL_PORT="$(read_env_value "$DOCKER_ENV" MIADI_REDIS_REST_PORT)"
LOCAL_PORT="${LOCAL_PORT:-6336}"
REST_TOKEN="$(read_env_value "$DOCKER_ENV" MIADI_REDIS_REST_TOKEN)"

[[ "$LOCAL_PORT" =~ ^[0-9]+$ ]] && (( LOCAL_PORT >= 1 && LOCAL_PORT <= 65535 )) \
    || die "MIADI_REDIS_REST_PORT must be a port from 1 to 65535"
[[ -n "$REST_TOKEN" ]] || die "MIADI_REDIS_REST_TOKEN is empty in ${DOCKER_ENV}"

for command_name in curl getent loginctl python3 sudo systemctl tailscale; do
    command -v "$command_name" >/dev/null || die "$command_name is required"
done
id "$USER_NAME" >/dev/null 2>&1 || die "user '$USER_NAME' does not exist"
tailscale status >/dev/null 2>&1 || die "Tailscale is not connected"

USER_HOME=$(getent passwd "$USER_NAME" | cut -d: -f6)
USER_ID=$(id -u "$USER_NAME")
SYSTEMD_DIR="${USER_HOME}/.config/systemd/user"
WRAPPER="${MIADI_ETC}/miadi-redis-tailscale.sh"

read -r DEVICE_ID CURRENT_DNS NODE_TAGS < <(
    tailscale status --json | python3 -c '
import json, sys
self = json.load(sys.stdin)["Self"]
print(self.get("ID", ""), self.get("DNSName", ""), ",".join(self.get("Tags") or []))
'
)
[[ -n "$DEVICE_ID" ]] || die "could not determine this Tailscale device ID"
[[ "$CURRENT_DNS" == *."${TAILNET}". ]] \
    || die "this host is on '${CURRENT_DNS:-an unknown tailnet}', not ${TAILNET}"
[[ ",${NODE_TAGS}," == *",${NODE_TAG},"* ]] \
    || die "this host must carry ${NODE_TAG}; current tags: ${NODE_TAGS:-none}"

echo "Miadi Redis Tailscale service"
echo "  ${SERVICE_NAME} -> https://${DOMAIN} -> 127.0.0.1:${LOCAL_PORT}"
echo "  user: ${USER_NAME}; host tag: ${NODE_TAG}; prefix: ${MIADI_ETC}"

# ── The gate. Nothing below runs until the gateway proves it is locked. ──────
probe() { # probe URL [auth-token]
    local url="$1" token="${2:-}"
    if [[ -n "$token" ]]; then
        curl --silent --output /dev/null --max-time 8 --write-out '%{http_code}' \
            --header "Authorization: Bearer ${token}" \
            --request POST --data '["DBSIZE"]' "$url" || true
    else
        curl --silent --output /dev/null --max-time 8 --write-out '%{http_code}' \
            --request POST --data '["DBSIZE"]' "$url" || true
    fi
}

HEALTH_CODE=$(curl --silent --output /dev/null --max-time 8 --write-out '%{http_code}' \
    "http://127.0.0.1:${LOCAL_PORT}/health" || true)
[[ "$HEALTH_CODE" == 200 ]] \
    || die "the gateway is not healthy on 127.0.0.1:${LOCAL_PORT} (/health -> ${HEALTH_CODE}); start it with: cd docker && docker compose up -d"
ok "gateway healthy on 127.0.0.1:${LOCAL_PORT}"

ANON_CODE=$(probe "http://127.0.0.1:${LOCAL_PORT}/")
[[ "$ANON_CODE" == 401 ]] \
    || die "REFUSING TO PUBLISH: an unauthenticated DBSIZE returned ${ANON_CODE}, expected 401. Publishing now would put the whole store on the tailnet unlocked."
ok "unauthenticated reads are rejected (401)"

AUTH_CODE=$(probe "http://127.0.0.1:${LOCAL_PORT}/" "$REST_TOKEN")
[[ "$AUTH_CODE" == 200 ]] \
    || die "the token in ${DOCKER_ENV} is not accepted by the gateway (DBSIZE -> ${AUTH_CODE})"
ok "the configured token is accepted (200)"

# ── Define the Service through the API. ─────────────────────────────────────
API_BODY=$(mktemp)
WRAPPER_TMP=$(mktemp)
UNIT_TMP=$(mktemp)
trap 'rm -f "$API_BODY" "$WRAPPER_TMP" "$UNIT_TMP"' EXIT

api() { # api METHOD PATH [JSON]
    local method="$1" path="$2" data="${3:-}"
    local args=(--silent --show-error --output "$API_BODY" --write-out '%{http_code}' --request "$method")
    if [[ -n "$data" ]]; then
        args+=(--header 'Content-Type: application/json' --data "$data")
    fi
    # The token goes through curl's stdin config so it never appears in argv/ps.
    printf 'header = "Authorization: Bearer %s"\n' "$TAILSCALE_API_TOKEN" \
        | curl --config - "${args[@]}" "${API_BASE}${path}"
}

api_error() {
    printf 'ERROR: Tailscale API returned HTTP %s: ' "$1" >&2
    head -c 400 "$API_BODY" >&2 || true
    printf '\n' >&2
    exit 1
}

readonly COMMENT="Miadi Redis REST gateway (jgwill/Miadi#639)"

CODE=$(api GET "/tailnet/${API_TAILNET}/services/${SERVICE_NAME}" || true)
if [[ "$CODE" == 200 ]]; then
    SERVICE_JSON=$(python3 -c '
import json, sys
current = json.load(open(sys.argv[1]))
print(json.dumps({
    "name": sys.argv[2],
    "addrs": current["addrs"],
    "ports": ["tcp:443"],
    "tags": [sys.argv[3]],
    "comment": sys.argv[4],
}))
' "$API_BODY" "$SERVICE_NAME" "$NODE_TAG" "$COMMENT")
elif [[ "$CODE" == 404 ]]; then
    SERVICE_JSON=$(python3 -c '
import json, sys
print(json.dumps({
    "name": sys.argv[1],
    "ports": ["tcp:443"],
    "tags": [sys.argv[2]],
    "comment": sys.argv[3],
}))
' "$SERVICE_NAME" "$NODE_TAG" "$COMMENT")
else
    api_error "$CODE"
fi

CODE=$(api PUT "/tailnet/${API_TAILNET}/services/${SERVICE_NAME}" "$SERVICE_JSON" || true)
[[ "$CODE" == 200 || "$CODE" == 201 ]] || api_error "$CODE"
ok "defined ${SERVICE_NAME} through the Tailscale API"

# ── Install the wrapper and unit. ───────────────────────────────────────────
sudo install -d -m 755 "$MIADI_ETC"
sudo install -d -m 755 -o "$USER_NAME" -g "$USER_NAME" "$SYSTEMD_DIR"

cat > "$WRAPPER_TMP" <<EOF
#!/usr/bin/env bash
set -euo pipefail
/usr/bin/tailscale serve --service=${SERVICE_NAME} --https=443 127.0.0.1:${LOCAL_PORT}
/usr/bin/tailscale serve advertise ${SERVICE_NAME}
EOF
sudo install -m 755 -o root -g root "$WRAPPER_TMP" "$WRAPPER"

cat > "$UNIT_TMP" <<EOF
[Unit]
Description=Miadi Redis gateway Tailscale service (${SERVICE_NAME} -> ${LOCAL_PORT})
After=network-online.target docker.service
Wants=network-online.target

[Service]
Type=oneshot
RemainAfterExit=yes
ExecStart=${WRAPPER}
ExecStop=/usr/bin/tailscale serve clear ${SERVICE_NAME}

[Install]
WantedBy=default.target
EOF
sudo install -m 644 -o "$USER_NAME" -g "$USER_NAME" \
    "$UNIT_TMP" "${SYSTEMD_DIR}/miadi-redis-tailscale.service"

sudo loginctl enable-linger "$USER_NAME"
run_user() {
    sudo -u "$USER_NAME" XDG_RUNTIME_DIR="/run/user/${USER_ID}" systemctl --user "$@"
}
run_user daemon-reload
run_user enable miadi-redis-tailscale.service >/dev/null

# Re-enroll only after the Service exists; a stale pre-definition advertisement
# does not become an approvable host (jgwill/gaia#64).
tailscale serve clear "$SERVICE_NAME" >/dev/null 2>&1 || true
run_user restart miadi-redis-tailscale.service
ok "started miadi-redis-tailscale.service as ${USER_NAME}"

# ── Approve this host once the advertisement reaches the control plane. ─────
HOST_VISIBLE=0
for _ in $(seq 1 15); do
    CODE=$(api GET "/tailnet/${API_TAILNET}/services/${SERVICE_NAME}/devices" || true)
    if [[ "$CODE" == 200 ]] && python3 -c '
import json, sys
hosts = json.load(open(sys.argv[1])).get("hosts", [])
raise SystemExit(not any(
    (host.get("nodeId") or host.get("stableNodeID")) == sys.argv[2]
    for host in hosts
))
' "$API_BODY" "$DEVICE_ID"; then
        HOST_VISIBLE=1
        break
    fi
    sleep 1
done
[[ "$HOST_VISIBLE" == 1 ]] || die "${SERVICE_NAME} advertisement did not appear in the Tailscale API"

CODE=$(api POST "/tailnet/${API_TAILNET}/services/${SERVICE_NAME}/device/${DEVICE_ID}/approved" \
    '{"approved":true}' || true)
[[ "$CODE" == 200 ]] || api_error "$CODE"
ok "approved $(hostname) as a host for ${SERVICE_NAME}"

# ── Prove it through the tailnet, locked. ───────────────────────────────────
UNIT_STATE=$(run_user is-active miadi-redis-tailscale.service || true)

TAILNET_ANON=000
for _ in $(seq 1 20); do
    TAILNET_ANON=$(probe "https://${DOMAIN}/")
    [[ "$TAILNET_ANON" != 000 ]] && break
    sleep 1
done
TAILNET_AUTH=$(probe "https://${DOMAIN}/" "$REST_TOKEN")

echo
echo "  user service:        ${UNIT_STATE}"
echo "  local  /health:      http://127.0.0.1:${LOCAL_PORT}/health -> ${HEALTH_CODE}"
echo "  tailnet, no token:   https://${DOMAIN}/ -> ${TAILNET_ANON}  (must be 401)"
echo "  tailnet, with token: https://${DOMAIN}/ -> ${TAILNET_AUTH}  (must be 200)"

[[ "$UNIT_STATE" == active ]] || die "miadi-redis-tailscale.service is not active"
[[ "$TAILNET_ANON" != 000 ]] || die "${DOMAIN} is not reachable yet"
if [[ "$TAILNET_ANON" != 401 ]]; then
    run_user stop miadi-redis-tailscale.service || true
    die "PULLED IT BACK OFF THE TAILNET: unauthenticated request returned ${TAILNET_ANON}, expected 401"
fi
[[ "$TAILNET_AUTH" == 200 ]] || die "${DOMAIN} rejected the configured token (${TAILNET_AUTH})"

ok "the Miadi Redis gateway is live and locked at https://${DOMAIN}"
echo
echo "  Point another tailnet host at it with:"
echo "    KV_REST_API_URL=\"https://${DOMAIN}\""
echo "    KV_REST_API_TOKEN=\"<MIADI_REDIS_REST_TOKEN from docker/.env>\""
