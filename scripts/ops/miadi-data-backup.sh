#!/usr/bin/env bash
# miadi-data-backup.sh — back up the Miadi data that lives outside the repository.
#
# WHY THIS EXISTS. /srv/miadi and /srv/git hold what the platform reads at runtime
# and no clone of jgwill/Miadi can rebuild: the chronicle and studio, voice audio,
# SwarmClaw state, and the bare episode repositories. Until jgwill/Miadi#646 they
# were a single copy on one NVMe partition, with no schedule and no restore path.
#
# Two copies, two timers (units in etc/):
#   local    daily    archive into MIADI_BACKUP_DEST, verified, newest 7 kept
#   offsite  weekly   newest verified archive into Dropbox via droxul, newest 4 kept
#
# Usage: miadi-data-backup.sh <command>
#   local                        build, verify and prune the local archive
#   offsite                      re-check and upload the newest local archive
#   all                          local, then offsite
#   status [--remote]            last results and archives; exits 1 when the newest
#                                local archive is older than MIADI_BACKUP_MAX_AGE_H
#   verify <archive>             sha256, full decompression, member count
#   reseal <archive>             write the sidecars again after a reset emptied them
#   restore <archive|latest> <dir>
#                                verify and extract into <dir> (empty or absent).
#                                Fetches from Dropbox when the archive is not on /g.
#                                Never extracts into /srv/miadi or /srv/git itself.
#   restore house <dir>          the same, for the newest archive of what stays in the house
#   install                      copy the units into ~/.config/systemd/user and
#                                enable both timers
#
# SQLite. SwarmClaw keeps its databases in WAL mode while it runs, and a file copy
# of a live WAL database can be inconsistent. Every SQLite file under the sources
# is snapshotted with SQLite's online backup API. The archive holds the snapshot at
# the original path and leaves out that database's -wal/-shm/-journal. A database
# that cannot be snapshotted is archived raw and named in the run's .info.txt.
#
# Unreadable paths. A folder or a file this account cannot read is left out, and the archive
# is made (jgwill/Miadi#1412). The log, the archive's .info.txt, _backup/left-out.txt inside the
# archive and `status` name each one. More than MIADI_BACKUP_MAX_LEFT_OUT of them, or a source
# that cannot be read at all, stops the run: an archive with little in it must not push out
# a good one. No permission is changed.
#
# What stays in the house (jgwill/Miadi#1412). A person can say that some of their recordings do
# not leave. MIADI_BACKUP_HOUSE lists those folders and files, absolute, with `:` between them,
# or holds the word none. `local` leaves them out of the archive and saves them in one of
# their own, <namespace>-house.*, on the same disk, verified and kept the same way. `offsite`
# never sends that one. It refuses to send anything while the setting is absent, while a listed
# path is not where the list says (it may have moved, and would go out under its new name), and
# when the archive holds one of them, as archives made before the list do.
#
# Settings. MIADI_BACKUP_DEST (a folder on another disk) and MIADI_BACKUP_REMOTE (a Dropbox
# folder) are this host's own: sudo miadi-config set NAME VALUE. They are kept in
# /etc/miadi/miadi.env, not here: this repository is public. A value in the environment
# wins. `verify` and `restore` of an archive given by path need neither.
# MIADI_BACKUP_HOUSE is set the same way.
# Others, with defaults below: MIADI_BACKUP_SOURCES,
# MIADI_BACKUP_KEEP_LOCAL, MIADI_BACKUP_KEEP_REMOTE, MIADI_BACKUP_MAX_AGE_H,
# MIADI_BACKUP_MAX_LEFT_OUT, MIADI_BACKUP_DROXUL, MIADI_BACKUP_PYTHON.
#
# Restore procedure: DISASTER-RECOVERY.md beside this script. A copy is inside every
# archive at _backup/DISASTER-RECOVERY.md and beside the archives on /g and in Dropbox.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"

read -r -a SOURCES <<< "${MIADI_BACKUP_SOURCES:-/srv/miadi /srv/git /etc/miadi}"
if command -v miadi-config >/dev/null 2>&1; then
    : "${MIADI_BACKUP_DEST:=$(miadi-config get MIADI_BACKUP_DEST || true)}"
    : "${MIADI_BACKUP_REMOTE:=$(miadi-config get MIADI_BACKUP_REMOTE || true)}"
    : "${MIADI_BACKUP_HOUSE:=$(miadi-config get MIADI_BACKUP_HOUSE || true)}"
fi
DEST="${MIADI_BACKUP_DEST:-}"
NAMESPACE="${MIADI_BACKUP_NAMESPACE:-miadi-srv}"
HOUSE_NAMESPACE="$NAMESPACE-house"
HOUSE=()
if [[ "${MIADI_BACKUP_HOUSE:-none}" != none ]]; then
    IFS=: read -r -a HOUSE <<< "$MIADI_BACKUP_HOUSE"
    HOUSE=("${HOUSE[@]%/}")
fi
KEEP_LOCAL="${MIADI_BACKUP_KEEP_LOCAL:-7}"
KEEP_REMOTE="${MIADI_BACKUP_KEEP_REMOTE:-4}"
REMOTE="${MIADI_BACKUP_REMOTE:-}"
MAX_AGE_H="${MIADI_BACKUP_MAX_AGE_H:-36}"
MAX_LEFT_OUT="${MIADI_BACKUP_MAX_LEFT_OUT:-20}"
PYTHON="${MIADI_BACKUP_PYTHON:-/usr/bin/python3}"
RUNBOOK="$SCRIPT_DIR/DISASTER-RECOVERY.md"
STATE="$DEST/.state"
UNITS=(miadi-data-backup.service miadi-data-backup.timer
       miadi-data-backup-offsite.service miadi-data-backup-offsite.timer)

JOB=""
STAGE=""
DROXUL=""

log() { printf '%s %s\n' "$(date '+%F %T')" "$*"; }
die() { log "ERROR: $*" >&2; exit 1; }

# need <NAME>... — stop when a setting of this host is absent.
need() {
    local name
    for name in "$@"; do
        [[ "${!name:-}" == /* ]] || die "$name is not set on this host: sudo miadi-config set $name /folder"
    done
}

# record <job> key=value... — the last result of a job, read by `status` and by
# agents. A successful result is also kept as <job>.ok, so a later failure does not
# hide when the last good run happened.
record() {
    local job=$1; shift
    mkdir -p "$STATE" 2>/dev/null || return 0
    { printf 'finished=%s\n' "$(date --iso-8601=seconds)"; printf '%s\n' "$@"; } > "$STATE/$job.last.tmp"
    mv "$STATE/$job.last.tmp" "$STATE/$job.last"
    if [[ " $* " == *" result=ok "* ]]; then cp "$STATE/$job.last" "$STATE/$job.ok"; fi
}

on_exit() {
    local rc=$?
    [[ -n "$STAGE" ]] && rm -rf -- "$STAGE"
    if [[ -n "$JOB" && $rc -ne 0 ]]; then record "$JOB" result=failed exit="$rc" || true; fi
}
trap on_exit EXIT

# One run at a time. `offsite` waits for a `local` still writing its archive.
take_lock() {
    mkdir -p "$STATE"
    exec 9>"$STATE/lock"
    flock -w 21600 9 || die "another backup run has held $STATE/lock for 6 hours"
}

# sealed <archive> — its .sha256 holds a checksum for this very file. Existence alone
# proves nothing: on 2026-12-15 gaia reset a minute after the three sidecars were
# written and left all of them empty, and that archive still counted as verified.
sealed() {
    local sum name
    [[ -f "$1" && -s "$1.sha256" ]] || return 1
    read -r sum name < "$1.sha256" || return 1
    [[ "$sum" =~ ^[0-9a-f]{64}$ && "$name" == "${1##*/}" ]]
}

# local_archives [namespace] — verified local archives, oldest first. An archive that is
# not sealed never finished verification and is not a backup.
local_archives() {
    local f s
    for f in "$DEST/${1:-$NAMESPACE}".*.tar.gz; do
        sealed "$f" || continue
        s=${f%.tar.gz}
        printf '%s\t%s\n' "${s##*.}" "$f"
    done | sort | cut -f2-
}

droxul_bin() {
    local d="${MIADI_BACKUP_DROXUL:-}"
    [[ -n "$d" ]] || d=$(command -v droxul || true)
    # systemd does not load nvm, so look where nvm installs it.
    [[ -n "$d" ]] || d=$(ls -1d "$HOME"/.nvm/versions/node/*/bin/droxul 2>/dev/null | sort -V | tail -n1 || true)
    [[ -n "$d" && -x "$d" ]] || die "droxul not found (set MIADI_BACKUP_DROXUL)"
    printf '%s\n' "$d"
}

# remote_list — "<bytes>\t<name>" for every file in $REMOTE. Empty when the folder
# does not exist yet.
remote_list() {
    { "$DROXUL" list "$REMOTE" 2>/dev/null || true; } | awk '$1 == "[F]" { print $2 "\t" $3 }'
}

# remote_archives — archive names in $REMOTE, oldest first.
remote_archives() {
    remote_list | cut -f2 \
        | { grep -E "^${NAMESPACE}\.[^.]+\.[^.]+\.[0-9]{10}\.tar\.gz$" || true; } \
        | awk -F. '{ print $(NF-2) "\t" $0 }' | sort | cut -f2-
}

# list_members <archive> — decompress the whole archive and print its tar -tv
# listing. A truncated or corrupt archive makes pigz or tar fail, and pipefail
# carries that failure out.
list_members() { pigz -dc -- "$1" | tar -tv; }

# snapshot_sqlite <snapshot-root> <exclude-list> <report> — see the header.
snapshot_sqlite() {
    "$PYTHON" - "$1" "$2" "$3" "${SOURCES[@]}" <<'PY'
import os, shutil, sqlite3, sys, tempfile, urllib.parse

root, exclude_list, report, sources = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
scratch = os.path.dirname(root)  # the stage; only its sqlite/ and _backup/ are archived
snapped, raw = [], []

for source in sources:
    for dirpath, _dirs, files in os.walk(source):  # does not follow symlinks
        for name in files:
            if not name.endswith((".db", ".sqlite", ".sqlite3")):
                continue
            src = os.path.join(dirpath, name)
            if os.path.islink(src):
                continue
            try:
                with open(src, "rb") as fh:
                    header = fh.read(100)
            except PermissionError:
                continue  # left out of the archive, and named in left-out.txt
            except OSError as e:
                raw.append((src, f"unreadable: {e}"))
                continue
            if header[:16] != b"SQLite format 3\x00":
                continue
            wal_mode = len(header) > 18 and header[18] == 2
            dst = os.path.join(root, src.lstrip("/"))
            os.makedirs(os.path.dirname(dst), exist_ok=True)
            work = None
            try:
                if wal_mode and not os.path.exists(src + "-shm"):
                    # A WAL database no connection has open (an open one always has
                    # -shm). Opening it in place, even read-only, leaves new -wal and
                    # -shm files beside it, which the first run did (jgwill/Miadi#646).
                    # Read a private copy instead.
                    work = tempfile.mkdtemp(dir=scratch)
                    for suffix in ("", "-wal"):
                        if os.path.exists(src + suffix):
                            shutil.copy2(src + suffix, os.path.join(work, "db" + suffix))
                    s = sqlite3.connect(os.path.join(work, "db"), timeout=60)
                else:
                    # Read-only: a read-write connection that closes last would
                    # checkpoint and delete the -wal of a database another process holds.
                    s = sqlite3.connect(f"file:{urllib.parse.quote(src)}?mode=ro", uri=True, timeout=60)
                d = sqlite3.connect(dst)
                s.backup(d)
                check = d.execute("pragma quick_check").fetchone()[0]
                d.close()
                s.close()
                if check != "ok":
                    raise sqlite3.DatabaseError(f"quick_check: {check}")
                st = os.stat(src)
                os.chmod(dst, st.st_mode & 0o7777)
                try:
                    os.chown(dst, st.st_uid, st.st_gid)
                except PermissionError:
                    try:
                        os.chown(dst, -1, st.st_gid)
                    except PermissionError:
                        pass
                os.utime(dst, ns=(st.st_atime_ns, st.st_mtime_ns))
                snapped.append(src)
            except Exception as e:
                raw.append((src, str(e)))
                for p in (dst, dst + "-journal", dst + "-wal", dst + "-shm"):
                    if os.path.exists(p):
                        os.remove(p)
            finally:
                if work:
                    shutil.rmtree(work, ignore_errors=True)

with open(exclude_list, "w") as fh:
    for src in snapped:
        for suffix in ("", "-wal", "-shm", "-journal"):
            fh.write(src.lstrip("/") + suffix + "\n")
with open(report, "w") as fh:
    for src in snapped:
        fh.write(f"snapshot\t{src}\n")
    for src, why in raw:
        fh.write(f"raw\t{src}\t{why}\n")
print(f"{len(snapped)} snapshotted, {len(raw)} copied raw")
PY
}

# unreadable — every folder and file under the sources that this account cannot read.
# A folder counts as one: nothing below it can be listed.
unreadable() {
    find "${SOURCES[@]}" \( -type d ! \( -readable -executable \) -prune -o -type f ! -readable \) \
        -print 2>/dev/null | sort
}

# check_house — stop on an entry of MIADI_BACKUP_HOUSE that no archive could honour: one that
# is not absolute, not inside a source, or not written plainly (`..`, `//`).
check_house() {
    local path src inside
    for path in "${HOUSE[@]}"; do
        inside=""
        for src in "${SOURCES[@]}"; do [[ "$path" != "$src/"?* ]] || inside=yes; done
        [[ -n "$inside" && "$(realpath -ms -- "$path")" == "$path" ]] \
            || die "MIADI_BACKUP_HOUSE names '$path', which is not a plain path inside ${SOURCES[*]}"
    done
}

# house_there <path> — it is at that very place, and not a link to where it went.
house_there() { [[ -e "$1" && "$(realpath -- "$1")" == "$1" ]]; }

# house_members <archive> — how many of its members are on the list of what stays in the
# house. Reads the archive itself: the manifest beside it is not covered by its checksum.
house_members() {
    pigz -dc -- "$1" | tar -t --quoting-style=literal \
        | HOUSE_LIST=$(printf '%s\n' "${HOUSE[@]#/}") awk '
            BEGIN { n = split(ENVIRON["HOUSE_LIST"], house, "\n") }
            { sub(/\/$/, ""); for (i = 1; i <= n; i++) if ($0 == house[i] || index($0, house[i] "/") == 1) { c++; break } }
            END { print c + 0 }'
}

# write_archive <archive> <folder> <exclude-list> <member>... — archive the members with the
# folder's _backup/ and sqlite/, read the result whole, then seal it with its sidecars.
# Answers in WROTE_BYTES, WROTE_MEMBERS, WROTE_SHA and WROTE_NOTE.
write_archive() {
    local archive=$1 folder=$2 exclude=$3 t0=$SECONDS rc=0 tar_note
    shift 3
    local -a snaps=()
    mapfile -t snaps < <(cd "$folder" && find sqlite -type f | sort)

    tar --create --file="$archive.partial" --use-compress-program=pigz \
        --acls --xattrs --warning=no-file-ignored \
        --verbose --index-file="$folder/created.list" \
        --transform='s,^sqlite/,,r' \
        --anchored --no-wildcards --exclude-from="$exclude" \
        -C / "$@" \
        -C "$folder" _backup "${snaps[@]}" || rc=$?
    case $rc in
        0) tar_note="clean" ;;
        1) tar_note="some files changed while being read (tar exit 1)"; log "WARNING: $tar_note" ;;
        *) rm -f -- "$archive.partial"; die "tar failed with exit $rc" ;;
    esac

    log "verifying: full decompression and member count"
    local created listed
    list_members "$archive.partial" > "$folder/manifest.txt" \
        || die "the new archive does not decompress and list cleanly"
    created=$(wc -l < "$folder/created.list")
    listed=$(wc -l < "$folder/manifest.txt")
    (( created == listed )) || die "archive lists $listed members, tar wrote $created"

    local size sha
    size=$(stat -c %s "$archive.partial")
    sha=$(sha256sum "$archive.partial" | cut -d' ' -f1)

    mv -- "$archive.partial" "$archive"
    gzip -c "$folder/manifest.txt" > "$archive.manifest.txt.gz"
    {
        echo "archive=${archive##*/}"
        echo "created=$(date --iso-8601=seconds)"
        echo "host=$(hostname -s)"
        echo "user=$(id -un)"
        echo "sources=${SOURCES[*]}"
        echo "archive_bytes=$size"
        echo "members=$listed"
        echo "sha256=$sha"
        echo "tar=$tar_note"
        grep -v '^restore=\|^created=\|^host=\|^user=\|^sources=\|^miadi_commit=' "$folder/_backup/BACKUP-INFO.txt" || true
        echo "seconds=$(( SECONDS - t0 ))"
        grep '^miadi_commit=' "$folder/_backup/BACKUP-INFO.txt"
        echo "restore=DISASTER-RECOVERY.md beside this file, and _backup/ inside the archive"
        echo "# sqlite: snapshot = consistent copy at the original path; raw = file copied as-is"
        cat "$folder/_backup/sqlite.txt"
        echo "# left_out = not in the archive: the backup's account could not read it"
        cat "$folder/_backup/left-out.txt"
        echo "# in_the_house = not in this archive: it stays in the house, in <namespace>-house.* on the same disk"
        cat "$folder/_backup/in-the-house.txt"
    } > "$archive.info.txt"
    # Written last, once everything it vouches for is on the disk: it is what marks the
    # archive as verified. Written aside and renamed, so a reset leaves it whole or absent.
    sync "$archive" "$archive.manifest.txt.gz" "$archive.info.txt"
    printf '%s  %s\n' "$sha" "${archive##*/}" > "$archive.sha256.partial"
    sync "$archive.sha256.partial"
    mv -- "$archive.sha256.partial" "$archive.sha256"
    sync "$DEST"
    WROTE_BYTES=$size WROTE_MEMBERS=$listed WROTE_SHA=$sha WROTE_NOTE=$tar_note
}

# prune <namespace> — keep the newest KEEP_LOCAL verified archives of it.
prune() {
    local -a all
    mapfile -t all < <(local_archives "$1")
    local i
    for (( i = 0; i < ${#all[@]} - KEEP_LOCAL; i++ )); do
        log "pruning ${all[i]##*/}"
        rm -f -- "${all[i]}" "${all[i]}.sha256" "${all[i]}.manifest.txt.gz" "${all[i]}.info.txt"
    done
}

cmd_local() {
    JOB=local
    local t0=$SECONDS src path
    take_lock

    for src in "${SOURCES[@]}"; do
        [[ "$src" == /* && -d "$src" ]] || die "source $src is missing or not absolute"
        [[ -r "$src" && -x "$src" ]] || die "source $src cannot be read by $(id -un)"
        [[ "$DEST/" != "$src/"* ]] || die "$DEST is inside source $src"
    done
    local -a house=()
    check_house
    for path in "${HOUSE[@]}"; do
        if house_there "$path"; then house+=("$path"); else log "WARNING: $path stays in the house and is not there. offsite refuses until MIADI_BACKUP_HOUSE says where it is"; fi
    done
    command -v pigz >/dev/null || die "pigz is not installed"
    [[ -x "$PYTHON" ]] || die "python3 not found at $PYTHON"
    [[ -f "$RUNBOOK" ]] || die "runbook missing: $RUNBOOK"

    # A run that died leaves these; the lock proves nobody is still writing them.
    find "$DEST" -maxdepth 1 \( -name "$NAMESPACE.*.tar.gz.partial" -o -name "$HOUSE_NAMESPACE.*.tar.gz.partial" -o -name '.stage.*' \) \
        -mmin +60 -exec rm -rf -- {} +

    # Room for the whole source size plus 10 %: most of it is media and does not shrink.
    local src_bytes avail
    # du answers with an error for a folder it may not read, and for a file that goes away
    # while it counts. Its total stands without them.
    src_bytes=$({ du -sb "${SOURCES[@]}" 2>/dev/null || true; } | awk '{ s += $1 } END { printf "%.0f", s }')
    (( src_bytes > 0 )) || die "the size of ${SOURCES[*]} could not be read"
    avail=$(df -B1 --output=avail "$DEST" | tail -n1 | tr -d ' ')
    (( avail > src_bytes * 11 / 10 )) \
        || die "$DEST has $(numfmt --to=iec "$avail") free, needs $(numfmt --to=iec $(( src_bytes * 11 / 10 )))"

    local stamp archive commit house_archive=""
    stamp=$(date +%y%m%d%H%M)
    archive="$DEST/$NAMESPACE.$(id -un).$(hostname -s).$stamp.tar.gz"
    [[ ! -e "$archive" ]] || die "$archive already exists"
    commit=$(git -C "$SCRIPT_DIR" rev-parse --short HEAD 2>/dev/null || echo unknown)

    STAGE=$(mktemp -d "$DEST/.stage.$stamp.XXXX")
    mkdir -p "$STAGE/sqlite" "$STAGE/_backup"
    cp "$RUNBOOK" "$STAGE/_backup/DISASTER-RECOVERY.md"
    {
        echo "created=$(date --iso-8601=seconds)"
        echo "host=$(hostname -s)"
        echo "user=$(id -un)"
        echo "sources=${SOURCES[*]}"
        echo "miadi_commit=$commit"
        echo "restore=see DISASTER-RECOVERY.md in this folder"
    } > "$STAGE/_backup/BACKUP-INFO.txt"

    log "snapshotting SQLite databases"
    local sqlite_summary
    sqlite_summary=$(snapshot_sqlite "$STAGE/sqlite" "$STAGE/exclude.list" "$STAGE/_backup/sqlite.txt")
    log "sqlite: $sqlite_summary"

    local -a members=()
    for src in "${SOURCES[@]}"; do members+=("${src#/}"); done

    # Read just before tar, so that both see the same folders.
    local -a left_out=()
    mapfile -t left_out < <(unreadable)
    (( ${#left_out[@]} <= MAX_LEFT_OUT )) \
        || die "$(id -un) cannot read ${#left_out[@]} paths (limit $MAX_LEFT_OUT), such as ${left_out[0]}"
    : > "$STAGE/_backup/left-out.txt"
    for src in ${left_out[@]+"${left_out[@]}"}; do
        log "WARNING: left out, $(id -un) cannot read it: $src"
        printf '%s\n' "${src#/}" >> "$STAGE/exclude.list"
        printf 'left_out\t%s\n' "$src" >> "$STAGE/_backup/left-out.txt"
    done
    echo "left_out=${#left_out[@]}" >> "$STAGE/_backup/BACKUP-INFO.txt"

    # What stays in the house: out of the archive, with its SQLite snapshots, and into its own.
    mkdir -p "$STAGE/house/sqlite"
    cp -r "$STAGE/_backup" "$STAGE/house/_backup"
    : > "$STAGE/house/_backup/in-the-house.txt"
    : > "$STAGE/house/_backup/sqlite.txt"
    echo "holds=what stays in the house. Never sent offsite" >> "$STAGE/house/_backup/BACKUP-INFO.txt"
    cp "$STAGE/exclude.list" "$STAGE/exclude.main"
    : > "$STAGE/_backup/in-the-house.txt"
    for path in "${HOUSE[@]}"; do
        printf '%s\n' "${path#/}" >> "$STAGE/exclude.main"
        printf 'in_the_house\t%s\n' "$path" >> "$STAGE/_backup/in-the-house.txt"
        if [[ -e "$STAGE/sqlite$path" ]]; then
            mkdir -p "$STAGE/house/sqlite$(dirname "$path")"
            mv -- "$STAGE/sqlite$path" "$STAGE/house/sqlite$path"
        fi
        HOUSE_PATH=$path awk -F'\t' -v main="$STAGE/sqlite.main" -v house="$STAGE/house/_backup/sqlite.txt" \
            '{ if (index($2 "/", ENVIRON["HOUSE_PATH"] "/") == 1) print >> house; else print > main }' "$STAGE/_backup/sqlite.txt"
        if [[ -f "$STAGE/sqlite.main" ]]; then mv -- "$STAGE/sqlite.main" "$STAGE/_backup/sqlite.txt"; else : > "$STAGE/_backup/sqlite.txt"; fi
    done
    printf '%s\n' "in_the_house=${#HOUSE[@]}" "source_bytes=$src_bytes" >> "$STAGE/_backup/BACKUP-INFO.txt"

    log "archiving ${SOURCES[*]} ($(numfmt --to=iec "$src_bytes")) into ${archive##*/}"
    write_archive "$archive" "$STAGE" "$STAGE/exclude.main" "${members[@]}"
    local size=$WROTE_BYTES listed=$WROTE_MEMBERS sha=$WROTE_SHA tar_note=$WROTE_NOTE

    if (( ${#house[@]} )); then
        house_archive="$DEST/$HOUSE_NAMESPACE.$(id -un).$(hostname -s).$stamp.tar.gz"
        log "archiving what stays in the house (${#house[@]} path(s)) into ${house_archive##*/}"
        write_archive "$house_archive" "$STAGE/house" "$STAGE/exclude.list" "${house[@]#/}"
    fi
    cp "$RUNBOOK" "$DEST/DISASTER-RECOVERY.md"
    rm -rf -- "$STAGE"; STAGE=""

    prune "$NAMESPACE"
    prune "$HOUSE_NAMESPACE"

    record local result=ok archive="$archive" bytes="$size" members="$listed" \
        sha256="$sha" tar="$tar_note" sqlite="$sqlite_summary" seconds=$(( SECONDS - t0 )) \
        house_archive="${house_archive:-none}" left_out="${#left_out[@]}" ${left_out[@]+"${left_out[@]/#/left_out_path=}"}
    log "local done: ${archive##*/}, $(numfmt --to=iec "$size"), $listed members, $(( SECONDS - t0 ))s"
    JOB=""
}

cmd_offsite() {
    JOB=offsite
    local t0=$SECONDS
    take_lock
    DROXUL=$(droxul_bin)

    local archive base size path
    [[ -n "${MIADI_BACKUP_HOUSE:-}" ]] || die "MIADI_BACKUP_HOUSE is not set on this host, so nothing is sent: sudo miadi-config set MIADI_BACKUP_HOUSE /folder:/folder with what stays in the house, or none"
    check_house
    for path in "${HOUSE[@]}"; do
        house_there "$path" || die "$path stays in the house and is not there, so nothing is sent. It may have moved: set MIADI_BACKUP_HOUSE to where it is now, or take it out of the list"
    done
    archive=$(local_archives | tail -n1)
    [[ -n "$archive" ]] || die "no verified archive in $DEST; run 'local' first"
    base=${archive##*/}
    size=$(stat -c %s "$archive")

    log "re-checking sha256 of $base"
    (cd "$DEST" && sha256sum --quiet -c "$base.sha256") || die "$base no longer matches its sha256"

    if (( ${#HOUSE[@]} )); then
        log "reading $base for what stays in the house"
        local held
        held=$(house_members "$archive") || die "$base could not be read whole, so nothing is sent"
        (( held == 0 )) || die "$base holds $held members that stay in the house, so nothing is sent. Run 'local' for an archive without them"
    fi

    local free_mb
    free_mb=$("$DROXUL" space 2>/dev/null | awk '/^Free:/ { print $2 }' || true)
    if [[ "$free_mb" =~ ^[0-9]+$ ]] && (( free_mb * 1048576 < size * 2 )); then
        die "Dropbox has ${free_mb} MB free, the archive is $(numfmt --to=iec "$size")"
    fi

    local remote_size
    remote_size=$(remote_list | awk -F'\t' -v n="$base" '$2 == n { print $1 }')
    if [[ "$remote_size" == "$size" ]]; then
        log "$base is already in Dropbox with the same size"
    else
        log "uploading $base ($(numfmt --to=iec "$size")) into $REMOTE/"
        "$DROXUL" upload "$archive" "$REMOTE/$base" || die "droxul upload of $base failed"
        remote_size=$(remote_list | awk -F'\t' -v n="$base" '$2 == n { print $1 }')
        [[ "$remote_size" == "$size" ]] \
            || die "Dropbox reports ${remote_size:-no file} for $base, local is $size bytes"
    fi

    # Sidecars after the archive, so a .sha256 in Dropbox means the archive arrived whole.
    local side
    for side in manifest.txt.gz info.txt sha256; do
        "$DROXUL" -q upload "$archive.$side" "$REMOTE/$base.$side" || die "droxul upload of $base.$side failed"
    done
    "$DROXUL" -q upload "$RUNBOOK" "$REMOTE/DISASTER-RECOVERY.md" || die "droxul upload of the runbook failed"

    local -a names
    mapfile -t names < <(remote_archives)
    local i
    for (( i = 0; i < ${#names[@]} - KEEP_REMOTE; i++ )); do
        log "pruning Dropbox $REMOTE/${names[i]}"
        "$DROXUL" -q delete "$REMOTE/${names[i]}" || log "WARNING: could not delete ${names[i]}"
        for side in sha256 manifest.txt.gz info.txt; do
            "$DROXUL" -q delete "$REMOTE/${names[i]}.$side" >/dev/null 2>&1 || true
        done
    done

    record offsite result=ok archive="$base" remote="$REMOTE/$base" bytes="$size" seconds=$(( SECONDS - t0 ))
    log "offsite done: $REMOTE/$base, $(( SECONDS - t0 ))s"
    JOB=""
}

cmd_status() {
    local job
    for job in local offsite; do
        printf '== %s: last run\n' "$job"
        if [[ -f "$STATE/$job.last" ]]; then sed 's/^/   /' "$STATE/$job.last"; else echo "   never ran"; fi
        if [[ -f "$STATE/$job.ok" ]] && ! cmp -s "$STATE/$job.last" "$STATE/$job.ok"; then
            printf '== %s: last success\n' "$job"
            sed 's/^/   /' "$STATE/$job.ok"
        fi
    done

    printf '== archives in %s\n' "$DEST"
    local f s n
    while IFS= read -r f; do
        printf '   %8s  %s\n' "$(numfmt --to=iec "$(stat -c %s "$f")")" "${f##*/}"
    done < <(local_archives)
    printf '== what stays in the house: %s\n' "${MIADI_BACKUP_HOUSE:-MIADI_BACKUP_HOUSE is not set, and offsite refuses until it is}"
    while IFS= read -r f; do
        printf '   %8s  %s\n' "$(numfmt --to=iec "$(stat -c %s "$f")")" "${f##*/}"
    done < <(local_archives "$HOUSE_NAMESPACE")
    for f in "$DEST/$NAMESPACE".*.tar.gz "$DEST/$HOUSE_NAMESPACE".*.tar.gz; do
        if [[ -f "$f" ]] && ! sealed "$f"; then
            printf '   UNVERIFIED %s (no usable .sha256: run reseal on it)\n' "${f##*/}"
        fi
    done

    if [[ "${1:-}" == --remote ]]; then
        DROXUL=$(droxul_bin)
        printf '== Dropbox %s\n' "$REMOTE"
        while IFS=$'\t' read -r s n; do
            printf '   %8s  %s\n' "$(numfmt --to=iec "$s")" "$n"
        done < <(remote_list)
    fi

    local newest age_h newest_house house_age_h
    newest=$(local_archives | tail -n1)
    [[ -n "$newest" ]] || { echo "STALE: no verified local archive in $DEST"; return 1; }
    age_h=$(( ($(date +%s) - $(stat -c %Y "$newest")) / 3600 ))
    if (( age_h > MAX_AGE_H )); then
        echo "STALE: newest local archive is ${age_h} h old (limit ${MAX_AGE_H} h)"
        return 1
    fi
    if (( ${#HOUSE[@]} )); then
        newest_house=$(local_archives "$HOUSE_NAMESPACE" | tail -n1)
        [[ -n "$newest_house" ]] || { echo "STALE: no verified archive of what stays in the house"; return 1; }
        house_age_h=$(( ($(date +%s) - $(stat -c %Y "$newest_house")) / 3600 ))
        if (( house_age_h > MAX_AGE_H )); then
            echo "STALE: newest archive of what stays in the house is ${house_age_h} h old (limit ${MAX_AGE_H} h)"
            return 1
        fi
    fi
    local without
    without=$(awk -F= '$1 == "left_out" { print $2 }' "$newest.info.txt" 2>/dev/null || true)
    if [[ "${without:-0}" == 0 ]]; then
        echo "OK: newest local archive is ${age_h} h old"
    else
        echo "OK: newest local archive is ${age_h} h old, without $without path(s) this account cannot read:"
        awk -F'\t' '$1 == "left_out" { print "   " $2 }' "$newest.info.txt"
    fi
}

cmd_verify() {
    local archive=${1:?usage: verify <archive>}
    [[ -f "$archive" ]] || die "no such file: $archive"
    local dir base n want
    dir=$(dirname "$archive"); base=$(basename "$archive")
    if sealed "$archive"; then
        (cd "$dir" && sha256sum --quiet -c "$base.sha256") || die "$base does not match its sha256"
        log "sha256 ok"
    else
        log "WARNING: no usable $base.sha256 beside the archive, checksum not checked"
    fi
    n=$(list_members "$archive" | wc -l) || die "$base does not decompress and list cleanly"
    if [[ -s "$archive.info.txt" ]]; then
        want=$(awk -F= '$1 == "members" { print $2 }' "$archive.info.txt")
        [[ -z "$want" || "$want" == "$n" ]] || die "$base lists $n members, its info.txt says $want"
    fi
    log "verified: $base, $n members"
}

# reseal <archive> — an archive whose sidecars a reset emptied: read it whole, prove the
# runbook it carries is there (it is the last thing but the snapshots tar writes), and
# write the sidecars again from what was read.
cmd_reseal() {
    local archive=${1:?usage: reseal <archive>} n sha
    [[ -f "$archive" ]] || archive="$DEST/$archive"
    [[ -f "$archive" ]] || die "no such file: $archive"
    if sealed "$archive"; then die "${archive##*/} already has a usable .sha256; use verify"; fi
    take_lock
    STAGE=$(mktemp -d "$DEST/.stage.reseal.XXXX")
    list_members "$archive" > "$STAGE/manifest.txt" \
        || die "${archive##*/} does not decompress and list cleanly; do not restore from it"
    grep -q '_backup/BACKUP-INFO.txt$' "$STAGE/manifest.txt" || die "${archive##*/} has no _backup/ folder; it is cut short"
    n=$(wc -l < "$STAGE/manifest.txt")
    sha=$(sha256sum "$archive" | cut -d' ' -f1)
    gzip -c "$STAGE/manifest.txt" > "$archive.manifest.txt.gz"
    {
        echo "archive=${archive##*/}"
        echo "archive_bytes=$(stat -c %s "$archive")"
        echo "members=$n"
        echo "sha256=$sha"
        echo "resealed=$(date --iso-8601=seconds): sidecars written from a full reading of the archive, after the originals were lost"
    } > "$archive.info.txt"
    sync "$archive" "$archive.manifest.txt.gz" "$archive.info.txt"
    printf '%s  %s\n' "$sha" "${archive##*/}" > "$archive.sha256.partial"
    sync "$archive.sha256.partial"
    mv -- "$archive.sha256.partial" "$archive.sha256"
    sync "$DEST"
    rm -rf -- "$STAGE"; STAGE=""
    log "resealed: ${archive##*/}, $n members"
}

cmd_restore() {
    local want=${1:?usage: restore <archive|latest> <dir>} target=${2:?usage: restore <archive|latest> <dir>}
    target=$(realpath -m -- "$target")

    local src
    for src in "${SOURCES[@]}" /; do
        [[ "$target" != "$src" ]] || die "refusing to extract into $target itself; extract beside it (DISASTER-RECOVERY.md)"
    done
    for src in "${SOURCES[@]}" ${DEST:+"$DEST"}; do
        [[ "$target/" != "$src/"* ]] || die "refusing to extract inside $src (it would be backed up or pruned)"
    done
    if [[ -e "$target" && -n "$(ls -A -- "$target")" ]]; then die "$target is not empty"; fi

    local archive=""
    if [[ "$want" == latest ]]; then
        need MIADI_BACKUP_DEST
        archive=$(local_archives | tail -n1)
    elif [[ "$want" == house ]]; then
        need MIADI_BACKUP_DEST
        archive=$(local_archives "$HOUSE_NAMESPACE" | tail -n1)
        [[ -n "$archive" ]] || die "no verified archive of what stays in the house in $DEST. It is never in Dropbox"
    elif [[ -f "$want" ]]; then
        archive=$(realpath -- "$want")
    elif [[ -f "$DEST/$want" ]]; then
        archive="$DEST/$want"
    fi

    if [[ -z "$archive" ]]; then
        # Not on the local disk, or that disk is gone: fetch from Dropbox beside the target.
        need MIADI_BACKUP_REMOTE
        DROXUL=$(droxul_bin)
        local name=${want##*/}
        [[ "$want" != latest ]] || name=$(remote_archives | tail -n1)
        [[ -n "$name" ]] || die "no archive found in $DEST or in Dropbox $REMOTE"
        local fetch="$target.download"
        mkdir -p -- "$fetch"
        log "downloading $REMOTE/$name into $fetch/"
        "$DROXUL" download "$REMOTE/$name" "$fetch/$name" || die "download of $name failed"
        "$DROXUL" -q download "$REMOTE/$name.sha256" "$fetch/$name.sha256" \
            || log "WARNING: no $name.sha256 in Dropbox"
        "$DROXUL" -q download "$REMOTE/$name.info.txt" "$fetch/$name.info.txt" || true
        archive="$fetch/$name"
    fi

    cmd_verify "$archive"

    # As root: keep owners, ACLs and xattrs. As anyone else, leave ACLs and xattrs out.
    # With them, a non-root tar creates each read-only file with its final mode before
    # writing it and then cannot open it: the first drill left 1,530 git objects empty
    # (jgwill/Miadi#646).
    local -a keep=()
    if (( EUID == 0 )); then
        keep=(--same-owner --acls --xattrs)
    else
        log "not root: files will belong to $(id -un), without ACLs. Run as root to keep both."
    fi
    mkdir -p -- "$target"
    log "extracting ${archive##*/} into $target"
    tar --extract --file="$archive" --use-compress-program=pigz \
        --preserve-permissions "${keep[@]}" -C "$target"
    if [[ -s "$target/_backup/in-the-house.txt" ]]; then
        log "NOT in this archive, because it stays in the house. Restore it with 'restore house <dir>':"
        cut -f2 "$target/_backup/in-the-house.txt" | sed 's/^/   /'
    fi
    log "restored into $target. Compare, stop the writers, then move into place: DISASTER-RECOVERY.md"
}

cmd_install() {
    local unit_dir="$HOME/.config/systemd/user" u
    mkdir -p "$unit_dir"
    for u in "${UNITS[@]}"; do install -m 0644 "$SCRIPT_DIR/etc/$u" "$unit_dir/$u"; done
    systemctl --user daemon-reload
    systemctl --user enable --now miadi-data-backup.timer miadi-data-backup-offsite.timer
    systemctl --user list-timers 'miadi-data-backup*' --no-pager
}

(( KEEP_LOCAL >= 1 && KEEP_REMOTE >= 1 )) || die "KEEP_LOCAL and KEEP_REMOTE must be at least 1"

case "${1:-}" in
    local)   need MIADI_BACKUP_DEST; cmd_local ;;
    offsite) need MIADI_BACKUP_DEST MIADI_BACKUP_REMOTE; cmd_offsite ;;
    all)     need MIADI_BACKUP_DEST MIADI_BACKUP_REMOTE; cmd_local; cmd_offsite ;;
    status)  need MIADI_BACKUP_DEST; shift; cmd_status "$@" ;;
    verify)  shift; cmd_verify "$@" ;;
    reseal)  need MIADI_BACKUP_DEST; shift; cmd_reseal "$@" ;;
    restore) shift; cmd_restore "$@" ;;
    install) cmd_install ;;
    -h|--help) sed -n '2,/^$/{s/^# \{0,1\}//;p}' "$0" ;;
    *) sed -n '2,/^$/{s/^# \{0,1\}//;p}' "$0" >&2; exit 2 ;;
esac
