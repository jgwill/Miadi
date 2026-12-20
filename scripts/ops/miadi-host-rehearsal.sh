#!/bin/bash
# miadi-host-rehearsal.sh: start the carried factory on another computer, without letting it act.
#
# miadi-host-carry.py brings what the factory needs to a second host (jgwill/Miadi#861). This answers
# whether the factory starts from it: a bare Ubuntu container gets the accounts, packages, databases
# and files the way MOVE-THE-FACTORY.md says, then the web app is started by the carried launcher.
#
#   sudo miadi-host-rehearsal.sh run  COPY WORK   everything below in order, then check
#   sudo miadi-host-rehearsal.sh check COPY WORK  ask the running rehearsal again
#   sudo miadi-host-rehearsal.sh stop COPY WORK   remove containers, images, volume, mount and WORK
#
# COPY is the carried folder (it holds root/ and facts/). WORK is a new folder on a disk with 6 GB to
# spare. The app runs from the build that was carried with it. MIADI_REHEARSAL_BUILD=1 makes a new one
# from the carried source instead, on a computer with 20 GB of memory free: with 8 it stalled.
#
# The copy cannot be changed: it is the read-only lower layer of an overlay, and what the rehearsal
# writes goes to WORK. The factory cannot act: the network serves to download packages (and the fonts
# of a new build), and it is removed before the factory starts. Only Redis and the app are started,
# never a bot, a gateway, a tunnel or tailscale. Everything is removed after two hours, because
# miadi-host-carry.py writes nothing to a copy while a rehearsal runs from it.
set -euo pipefail

NAME=factory-rehearsal
APP=/a/src/Miadi-18
COMMAND="${1:-}"; COPY="${2:-}"; WORK="${3:-}"

say() { printf '%s %s\n' "$(date '+%T')" "$*"; }
die() { say "STOPPED: $*" >&2; exit 1; }
inside() { docker exec "$NAME" bash -c "$1"; }
as_mia() { docker exec -u mia -e HOME=/home/mia -e PATH=/usr/local/bin:/usr/bin:/bin -w "$APP" "$NAME" bash -c "$1"; }
redis() { docker exec "$1" sh -c "redis-cli -p 6335 -a \"\$MIADI_REDIS_PASSWORD\" --no-auth-warning $2"; }

[[ $EUID -eq 0 ]] || die "run with sudo"
[[ "$COPY" == /* && "$WORK" == /*/* && "$WORK/" != "$COPY"/* ]] || die "usage: $0 run|check|stop COPY WORK"

remove() {
    [[ -f "$WORK/.$NAME" ]] || die "$WORK was not made by a rehearsal: nothing removed"
    docker rm -f "$NAME-http" "$NAME-redis" "$NAME" >/dev/null 2>&1 || true
    docker volume rm "$NAME-redis" >/dev/null 2>&1 || true
    if mountpoint -q "$WORK/root"; then umount "$WORK/root"; fi
    if mountpoint -q "$WORK/root"; then die "$WORK/root is still mounted"; fi
    xargs -r docker rmi "$NAME-http" "$NAME-redis" < "$WORK/.$NAME" >/dev/null 2>&1 || true
    rm -rf --one-file-system "${WORK:?}"
    say "removed; the copy in $COPY is as it was"
}

prepare() {
    [[ -f "$COPY/facts/host.json" && -d "$COPY/root$APP" ]] || die "$COPY does not hold root$APP and facts/"
    [[ -n "${MIADI_REHEARSAL_BUILD:-}" || -f "$COPY/root$APP/.next/BUILD_ID" ]] || die "no build was carried: set MIADI_REHEARSAL_BUILD=1"
    [[ ! -e "$WORK" ]] || die "$WORK exists: stop that rehearsal, or name a new folder"
    mkdir -p -m 0700 "$WORK"
    (( $(df -BG --output=avail "$WORK" | tail -1 | tr -dc 0-9) >= 6 )) || { rmdir "$WORK"; die "$(dirname "$WORK") has less than 6 GB free"; }
    local image mounts=() path memory=2200m with_swap=5g
    [[ -z "${MIADI_REHEARSAL_BUILD:-}" ]] || { memory=20g; with_swap=20g; }
    # The marker names the base images this computer did not have, for `stop` to take away again.
    for image in ubuntu:22.04 redis:8-alpine node:22-alpine; do
        docker image inspect "$image" >/dev/null 2>&1 || echo "$image"
    done > "$WORK/.$NAME"
    systemctl stop "$NAME-end.timer" 2>/dev/null || true
    systemd-run --quiet --unit="$NAME-end" --on-active=2h \
        "$(realpath "$0")" stop "$COPY" "$WORK"
    mkdir -p "$WORK"/{upper,scratch,root}
    # redirect_dir lets a build rename a folder of the copy, as it does on a plain disk.
    mountpoint -q "$WORK/root" || mount -t overlay overlay \
        -o "redirect_dir=on,lowerdir=$COPY/root,upperdir=$WORK/upper,workdir=$WORK/scratch" "$WORK/root"
    for path in a srv home workspace b opt usr/local etc/miadi etc/jgwill; do
        [[ -d "$WORK/root/$path" ]] && mounts+=(-v "$WORK/root/$path:/$path")
    done
    docker run -d --name "$NAME" --hostname "$NAME" --init --memory "$memory" --memory-swap "$with_swap" --cpus 3 \
        "${mounts[@]}" -v "$COPY:/copy:ro" ubuntu:22.04 sleep infinity >/dev/null
    say "1. a bare $(inside '. /etc/os-release; echo $PRETTY_NAME') with the carried folders in place"
}

accounts() {
    inside 'export DEBIAN_FRONTEND=noninteractive; apt-get -qq update && apt-get -qq install -y \
        ca-certificates curl gnupg jq gawk iproute2 git python3 procps >/dev/null 2>&1; command -v jq >/dev/null'
    # The commands of MOVE-THE-FACTORY.md, step 2, read from the guide itself.
    grep -E '^ +jq -r .*facts/host\.json \| bash$' "$COPY/MOVE-THE-FACTORY.md" | sed 's/^ *//' > "$WORK/accounts.sh"
    [[ $(wc -l < "$WORK/accounts.sh") -eq 3 ]] || die "the guide's three account commands were not found"
    docker exec -i -e C=/copy "$NAME" bash -s < "$WORK/accounts.sh"
    inside 'bad=0; while IFS=$'"'\t'"' read -r name uid; do [ "$(id -u "$name" 2>/dev/null)" = "$uid" ] || { echo "wrong: $name"; bad=1; }
        done < <(jq -r ".people[]|[.name,.uid]|@tsv" /copy/facts/host.json); exit $bad'
    say "2. $(inside 'jq ".people|length" /copy/facts/host.json') accounts with gaia's ids"
}

packages() {
    local node pnpm
    node=$(jq -r .tools.node "$COPY/facts/host.json")
    pnpm=$(sed -nE 's/.*"packageManager": *"pnpm@([0-9.]+).*/\1/p' "$COPY/root$APP/package.json")
    inside "set -e; cd /tmp; f=node-$node-linux-x64; curl -fsSLO https://nodejs.org/dist/$node/\$f.tar.xz
        curl -fsSL https://nodejs.org/dist/$node/SHASUMS256.txt | grep \" \$f.tar.xz\$\" | sha256sum -c --quiet -
        apt-get -qq install -y xz-utils build-essential >/dev/null 2>&1; tar -xJf \$f.tar.xz -C /usr --strip-components=1 \
            --exclude='*/CHANGELOG.md' --exclude='*/LICENSE' --exclude='*/README.md'
        npm install -g --silent pnpm@${pnpm:-12} >/dev/null"
    say "3. Node $(inside '/usr/bin/node --version'), pnpm $(inside '/usr/bin/pnpm --version')"
    inside "install -d -o mia -g mia /a/.pnpm-store"
    if ! as_mia "pnpm install --frozen-lockfile --store-dir /a/.pnpm-store --network-concurrency 8 --child-concurrency 1 --reporter append-only" \
        > "$WORK/install.log" 2>&1; then tail -n 15 "$WORK/install.log"; die "pnpm install failed"; fi
    say "4. the app's dependencies, installed from the carried lockfile: $(du -sh "$WORK/root$APP/node_modules" | cut -f1)"
    if [[ -n "${MIADI_REHEARSAL_BUILD:-}" ]]; then
        rm -rf "${WORK:?}/root$APP/.next"
        if ! as_mia "pnpm build" > "$WORK/build.log" 2>&1; then tail -n 25 "$WORK/build.log"; die "the build failed"; fi
        say "   and built from the carried source: $(inside "cat $APP/.next/BUILD_ID")"
    fi
}

databases() {
    local source="$WORK/root$APP/docker" snapshot
    snapshot=$(ls -t "$COPY"/root/srv/miadi/backups/redis/*.rdb | head -1)
    docker build -q -t "$NAME-redis" "$source/redis" >/dev/null
    docker build -q -t "$NAME-http" "$source/redis-http" >/dev/null
    docker volume create "$NAME-redis" >/dev/null
    docker run --rm --user root -v "$NAME-redis:/data" -v "$(dirname "$snapshot"):/b:ro" --entrypoint sh "$NAME-redis" \
        -c "cp '/b/$(basename "$snapshot")' /data/miadi.rdb && chown redis:redis /data/miadi.rdb"
    # A snapshot is ignored under the normal configuration, so it is loaded first, then made durable.
    docker run -d --name "$NAME-redis" --network none --env-file "$source/.env" -v "$NAME-redis:/data" "$NAME-redis" --appendonly no >/dev/null
    until [[ "$(redis "$NAME-redis" PING 2>/dev/null)" == PONG ]]; do sleep 1; done
    redis "$NAME-redis" "CONFIG SET appendonly yes" >/dev/null
    until redis "$NAME-redis" "INFO persistence" | tr -d '\r' | grep -q '^aof_rewrite_in_progress:0$' &&
          redis "$NAME-redis" "INFO persistence" | tr -d '\r' | grep -q '^aof_base_size:[1-9]'; do sleep 1; done
    docker stop "$NAME-redis" >/dev/null; docker rm "$NAME-redis" >/dev/null
    say "5. Redis loaded from $(basename "$snapshot")"
}

start() {
    local source="$WORK/root$APP/docker" network
    for network in $(docker inspect "$NAME" --format '{{range $k, $v := .NetworkSettings.Networks}}{{$k}} {{end}}'); do
        docker network disconnect "$network" "$NAME"
    done
    if inside 'curl -s -m 5 -o /dev/null https://registry.npmjs.org || curl -s -m 5 -o /dev/null http://1.1.1.1'; then
        die "the container still reaches the network"
    fi
    say "6. network removed: nothing outside can be reached from here on"
    docker run -d --name "$NAME-redis" --network "container:$NAME" --env-file "$source/.env" --memory 512m -v "$NAME-redis:/data" "$NAME-redis" >/dev/null
    until [[ "$(redis "$NAME-redis" PING 2>/dev/null)" == PONG ]]; do sleep 1; done
    # shellcheck disable=SC1091
    ( set -a; . "$source/.env"; SRH_TOKEN=$MIADI_REDIS_REST_TOKEN
      SRH_CONNECTION_STRING="redis://default:$MIADI_REDIS_PASSWORD@127.0.0.1:6335"; PORT=6336
      docker run -d --name "$NAME-http" --network "container:$NAME" --memory 256m -e SRH_TOKEN -e SRH_CONNECTION_STRING -e PORT --no-healthcheck "$NAME-http" >/dev/null )
    # With the settings its unit gives it, and no others: the app shows other things with other settings.
    as_mia 'unit=/home/mia/.config/systemd/user/miadi-server.service
        while read -r setting; do export "$setting"; done < <(cat $unit $unit.d/*.conf | sed -nE "s/^Environment=\"?([^\"]*)\"?$/\1/p")
        while read -r file; do set -a; . "$file"; set +a; done < <(cat $unit $unit.d/*.conf | sed -nE "s/%h/\/home\/mia/; s/^EnvironmentFile=-?//p")
        /etc/jgwill/miadi-server.sh start'
    for _ in $(seq 90); do
        inside 'curl -s -m 5 -o /dev/null http://127.0.0.1:3335/api/health' && { say "7. the carried launcher started the app"; return; }
        sleep 2
    done
    inside 'tail -n 30 /tmp/miadi-server.log'; die "the app did not answer within 3 minutes"
}

check() {
    say "Redis keys: $(redis "$NAME-redis" DBSIZE)"
    say "health: $(inside 'curl -s -m 20 http://127.0.0.1:3335/api/health | jq -c "{status,mode,version}"')"
    say "memory: $(docker stats --no-stream --format '{{.Name}} {{.MemUsage}}' "$NAME" "$NAME-redis" "$NAME-http" | paste -sd'|')"
    local path
    for path in / /chronicle /chronicle/594 /me /api/chronicle/episodes /v; do
        say "GET $path: $(inside "curl -s -m 60 -o /tmp/page -w '%{http_code} %{size_download} bytes %{time_total}s' http://127.0.0.1:3335$path")"
    done
}

case "$COMMAND" in
    run)   prepare; accounts; packages; databases; start; check ;;
    check) check ;;
    stop)  systemctl stop "$NAME-end.timer" 2>/dev/null || true; remove ;;
    *)     die "usage: $0 run|check|stop COPY WORK" ;;
esac
