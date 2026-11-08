#!/usr/bin/env bash
# miadi-redis-migrate.sh — copy a Redis keyspace into the local miadi-redis.
#
# Runs miadi-redis-migrate.mjs inside the miadi/redis-http image, which already
# carries node and ioredis. Nothing is added to the app's dependency tree and
# the job joins miadi-net, so it reaches the store by service name exactly the
# way the app will.
#
# Usage:
#   ./scripts/ops/miadi-redis-migrate.sh                 # copy
#   ./scripts/ops/miadi-redis-migrate.sh --dry-run       # read and report only
#   ./scripts/ops/miadi-redis-migrate.sh --flush-target  # empty target first
#
# Source defaults to UPSTASH_LEGACY_REDIS_URL, then REDIS_URL, from the repo's
# .env. Override with SRC_REDIS_URL in the environment.
#
# Ref: jgwill/Miadi#639

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
DOCKER_DIR="${REPO_ROOT}/docker"
IMAGE="miadi/redis-http:1.0.0"

DRY_RUN=0
FLUSH_TARGET=0
for arg in "$@"; do
    case "$arg" in
        --dry-run)      DRY_RUN=1 ;;
        --flush-target) FLUSH_TARGET=1 ;;
        -h|--help)      sed -n '2,20p' "${BASH_SOURCE[0]}"; exit 0 ;;
        *) echo "unknown argument: $arg" >&2; exit 1 ;;
    esac
done

read_env_value() {
    # Reads KEY=value from a dotenv file without sourcing it, so that a stray
    # command substitution in an unrelated line cannot execute.
    local file="$1" key="$2"
    [[ -f "$file" ]] || return 0
    sed -n "s/^[[:space:]]*${key}=//p" "$file" | tail -1 | sed -e 's/^"//' -e 's/"$//' -e "s/^'//" -e "s/'$//"
}

if [[ ! -f "${DOCKER_DIR}/.env" ]]; then
    echo "ERROR: ${DOCKER_DIR}/.env not found. Copy docker/.env.example and fill it in." >&2
    exit 1
fi

REDIS_PASSWORD="$(read_env_value "${DOCKER_DIR}/.env" MIADI_REDIS_PASSWORD)"
[[ -n "$REDIS_PASSWORD" ]] || { echo "ERROR: MIADI_REDIS_PASSWORD is empty in docker/.env" >&2; exit 1; }

: "${SRC_REDIS_URL:=$(read_env_value "${REPO_ROOT}/.env" UPSTASH_LEGACY_REDIS_URL)}"
if [[ -z "$SRC_REDIS_URL" ]]; then
    SRC_REDIS_URL="$(read_env_value "${REPO_ROOT}/.env" REDIS_URL)"
fi
if [[ -z "$SRC_REDIS_URL" ]]; then
    echo "ERROR: no source. Set SRC_REDIS_URL, or UPSTASH_LEGACY_REDIS_URL/REDIS_URL in .env" >&2
    exit 1
fi

if ! docker image inspect "$IMAGE" >/dev/null 2>&1; then
    echo "→ building $IMAGE"
    (cd "$DOCKER_DIR" && docker compose build miadi-redis-http)
fi

if ! docker ps --filter name=miadi-redis --filter status=running --format '{{.Names}}' | grep -qx miadi-redis; then
    echo "ERROR: miadi-redis is not running. Start it with: cd docker && docker compose up -d" >&2
    exit 1
fi

echo "→ migrating into miadi-redis (dry-run=${DRY_RUN} flush-target=${FLUSH_TARGET})"

# --user is the host's uid: the bind-mounted script inherits this repo's 0660
# umask, which the image's own `node` user cannot read.
docker run --rm \
    --user "$(id -u):$(id -g)" \
    --network miadi-net \
    -v "${REPO_ROOT}/scripts/ops/miadi-redis-migrate.mjs:/app/migrate.mjs:ro" \
    -e SRC_REDIS_URL="$SRC_REDIS_URL" \
    -e DST_REDIS_URL="redis://default:${REDIS_PASSWORD}@miadi-redis:6335" \
    -e MIGRATE_DRY_RUN="$DRY_RUN" \
    -e MIGRATE_FLUSH_TARGET="$FLUSH_TARGET" \
    -e MIGRATE_BATCH="${MIGRATE_BATCH:-250}" \
    --entrypoint node \
    "$IMAGE" /app/migrate.mjs
