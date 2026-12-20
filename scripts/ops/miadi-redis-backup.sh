#!/usr/bin/env bash
# miadi-redis-backup.sh — a snapshot of Miadi's Redis every four hours, checked by loading it, kept where gaia's backup reads.
#
# WHY THIS EXISTS. miadi-redis (docker/compose.yml) keeps its data in the Docker volume miadi-redis-data,
# which miadi-data-backup.sh does not archive: it reads /srv/miadi, /srv/git and /etc/miadi. This takes
# a fresh RDB snapshot (BGSAVE), copies it to /srv/miadi/backups/redis/, then loads the copy in a
# throwaway container of the same image and compares its key count with the live one. At 03:34
# miadi-data-backup.timer archives /srv/miadi to /g, and the weekly offsite copy takes that off the host.
# miadi-host-carry.timer takes the newest snapshot to the external disk and the second host an hour after it.
# jgwill/Miadi#646.
#
#   scripts/ops/miadi-redis-backup.sh            snapshot, copy, check, keep the newest six and one a day for KEEP days
#   scripts/ops/miadi-redis-backup.sh install    copy the units from scripts/ops/etc/ and enable the timer
#
# The password stays inside the container: redis-cli reads it from the container's own environment.
set -euo pipefail

CONTAINER="${MIADI_REDIS_CONTAINER:-miadi-redis}"
DEST="${MIADI_REDIS_BACKUP_DIR:-/srv/miadi/backups/redis}"
KEEP="${MIADI_REDIS_BACKUP_KEEP:-14}"
HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

say() { printf '%s miadi-redis-backup: %s\n' "$(date +%T)" "$*"; }
cli() { docker exec "$CONTAINER" sh -c 'redis-cli -p 6335 -a "$MIADI_REDIS_PASSWORD" --no-auth-warning "$@"' sh "$@" | tr -d '\r'; }

if [ "${1:-}" = "install" ]; then
    cp "$HERE/etc/miadi-redis-backup.service" "$HERE/etc/miadi-redis-backup.timer" "$HOME/.config/systemd/user/"
    systemctl --user daemon-reload
    systemctl --user enable --now miadi-redis-backup.timer
    say "installed miadi-redis-backup.timer"
    exit 0
fi

docker inspect -f '{{.State.Health.Status}}' "$CONTAINER" 2>/dev/null | grep -qx healthy \
    || { say "$CONTAINER is not healthy; nothing saved"; exit 1; }
mkdir -p "$DEST" && chmod 0770 "$DEST"

before=$(cli LASTSAVE)
cli BGSAVE > /dev/null
for _ in $(seq 1 300); do [ "$(cli LASTSAVE)" != "$before" ] && break; sleep 1; done
[ "$(cli LASTSAVE)" != "$before" ] || { say "BGSAVE did not finish in 300 s"; exit 1; }
cli INFO persistence | grep -q '^rdb_last_bgsave_status:ok' || { say "BGSAVE failed"; exit 1; }
live=$(cli DBSIZE)
dbfile=$(cli CONFIG GET dbfilename | tail -1)
image=$(docker inspect -f '{{.Config.Image}}' "$CONTAINER")

stamp=$(date +%y%m%d%H%M)
out="$DEST/miadi-redis-$stamp.rdb"
docker cp "$CONTAINER:/data/$dbfile" "$out.part"
mv -f "$out.part" "$out"
(cd "$DEST" && sha256sum "$(basename "$out")" > "$(basename "$out").sha256")
say "$(du -h "$out" | cut -f1) in $out, $live keys live"

# Load the copy in a throwaway container of the same image: a snapshot is a backup once it loads.
check="$DEST/.check-$$"
name="miadi-redis-restore-check-$$"
mkdir -p "$check" && cp "$out" "$check/dump.rdb" && chmod 0755 "$check" && chmod 0644 "$check/dump.rdb"
trap 'docker rm -f "$name" > /dev/null 2>&1 || true; rm -rf "$check"' EXIT
docker run -d --rm --name "$name" --network none -v "$check:/check" --entrypoint redis-server "$image" \
    --dir /check --dbfilename dump.rdb --port 6399 --appendonly no --save "" > /dev/null
restored=""
for _ in $(seq 1 120); do
    restored=$(docker exec "$name" redis-cli -p 6399 DBSIZE 2>/dev/null | tr -d '\r') || true
    [[ "$restored" =~ ^[0-9]+$ ]] && break
    sleep 1
done
[[ "$restored" =~ ^[0-9]+$ ]] || { say "check: the snapshot did not load"; exit 2; }
# Keys that expire or arrive between DBSIZE and the load move the count a little.
gap=$(( live > restored ? live - restored : restored - live ))
if [ "$gap" -le $(( live / 50 + 50 )) ]; then
    say "check: $(basename "$out") loads $restored keys ($live live)"
else
    say "check: $(basename "$out") loads $restored keys, $live live: more than 2% apart"
    exit 2
fi

# Kept: the newest six, then the last of each day for KEEP days.
ls -1 "$DEST"/miadi-redis-*.rdb 2>/dev/null | sort -r | awk -F'miadi-redis-' -v keep="$KEEP" '
    { day = substr($NF, 1, 6); last = !(day in seen); seen[day] = 1; days += last }
    !(NR <= 6 || (last && days <= keep))' | while read -r old; do
    rm -f "$old" "$old.sha256"
done
