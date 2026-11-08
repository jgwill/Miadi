#!/bin/sh
# miadi-redis entrypoint
#
# Renders the runtime configuration from the baked base config plus
# environment-supplied secrets and ceilings, then execs redis-server.
#
# The password is written into a 0600 file rather than passed as
# --requirepass so it never appears in the container's command line.

set -eu

BASE_CONF="/etc/miadi-redis/redis.conf"
RUNTIME_CONF="/tmp/miadi-redis.runtime.conf"

install -m 600 /dev/null "$RUNTIME_CONF"
cat "$BASE_CONF" >> "$RUNTIME_CONF"

if [ -n "${MIADI_REDIS_PASSWORD:-}" ]; then
    printf '\nrequirepass %s\n' "$MIADI_REDIS_PASSWORD" >> "$RUNTIME_CONF"
else
    echo "miadi-redis: MIADI_REDIS_PASSWORD is empty; refusing to start unauthenticated" >&2
    exit 1
fi

# Kept slightly under the container memory limit so Redis refuses writes
# before the kernel OOM-kills the process.
printf 'maxmemory %s\n' "${MIADI_REDIS_MAXMEMORY:-384mb}" >> "$RUNTIME_CONF"

exec redis-server "$RUNTIME_CONF" "$@"
