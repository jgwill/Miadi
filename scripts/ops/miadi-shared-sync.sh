#!/bin/bash
# miadi-shared-sync.sh — keeps the shared folder the same on this host and on a second one (jgwill/Miadi#1461).
#
# A studio's folder goes both ways, and the newer file wins. The folders this host's companions write go out only.
# One item that cannot be copied stops nothing else: the rest goes, and the pass ends with 1 and the folder's name.
# Nothing is deleted. A file whose name starts with a dot or ends in .part stays where it is: write a long file as
# <name>.part and give it its name when it is whole. It arrives under its name in one step.
# A long file may need several passes: what came of it is kept in .partial beside its place, the next pass goes on from
# there, and the log says how far it is.
# Each pass writes the files it found the same on both sides to <shared folder>/.looked/<folder>, under the time it
# began, in milliseconds. A file that arrived before that time has been looked at twice: miadi-shared-files.mjs tells it.
# Give each version a name of its own: a file replaced by one with an older date is put back as it was, on both sides.
#
#   MIADI_SHARED_PEER   the shared folder of the other host, as rsync writes it: <host>:<folder>. Required: set it
#                       with `sudo miadi-config set MIADI_SHARED_PEER <host>:<folder>`
#   MIADI_SHARED_ROOT   this host's (default /srv/miadi/shared)
#   MIADI_SHARED_BOTH   the folders that go both ways, separated by spaces (default from-jerry)
#   MIADI_SHARED_OUT    the folders that go out (default "from-orpheus long-notes")
#   MIADI_SHARED_AT_MOST_S   seconds that one copy may take in one pass (default 600). A whole pass ends within 19
#                       minutes, before its service is stopped at 20
#
# Run every two minutes by scripts/ops/etc/miadi-shared-sync.user.timer. What arrives is told to the companions by
# miadi-shared-files.mjs, which is another service.
set -u
peer="${MIADI_SHARED_PEER:-$(miadi-config get MIADI_SHARED_PEER 2>/dev/null)}"
root="${MIADI_SHARED_ROOT:-/srv/miadi/shared}"
if [ -z "$peer" ]; then
  echo "miadi-shared-sync: MIADI_SHARED_PEER is not set on this host. sudo miadi-config set MIADI_SHARED_PEER <host>:<folder>" >&2
  exit 2
fi
lock="${XDG_RUNTIME_DIR:-/tmp}/miadi-shared-sync.lock"
if ! { exec 9>"$lock"; } 2>/dev/null; then echo "miadi-shared-sync: nothing was copied, $lock cannot be written" >&2; exit 1; fi
flock -n 9 || exit 0
export RSYNC_RSH="ssh -o BatchMode=yes -o ConnectTimeout=10"
# The date of a folder is left alone: only the account that made a folder may set it, and no file depends on it.
options=(-rt --omit-dir-times --update --no-perms --chmod=D2775,F664 --partial-dir=.partial --no-whole-file --exclude '.*' --exclude '*.part'
  --timeout=60 --outbuf=L -8 -ii --out-format='%i %o %n %l')
said="${lock%.lock}.said" # what rsync says of each file: the lock keeps it to one pass
failed=()
SECONDS=0
copy() {
  local from=$1 to=$2 folder=$3 way=$4 began left rc item name bytes came
  began=$(date +%s%3N)
  left=$(( 1140 - SECONDS )); (( left > ${MIADI_SHARED_AT_MOST_S:-600} )) && left=${MIADI_SHARED_AT_MOST_S:-600}; (( left < 1 )) && left=1
  timeout "$left" rsync "${options[@]}" "$from/$folder/" "$to/$folder/" > "$said"; rc=$?
  LC_ALL=C sed -E '/^\.[a-zA-Z] {9} /d; s/^[<>ch.*][a-zA-Z][^ ]{9} (send|recv) /\1 /' "$said"
  if [ "$way" = in ]; then
    # In one step, so that the watcher never reads half a list.
    mkdir -p "$root/.looked" && { echo "$began"; LC_ALL=C sed -nE 's/^\.f {9} (send|recv) (.*) [0-9]+$/\2/p' "$said"; } > "$root/.looked/.$folder.new" && mv "$root/.looked/.$folder.new" "$root/.looked/$folder" \
      || failed+=("$folder (what was looked at could not be written)")
    [ $rc = 0 ] || while read -r item _ name; do
      bytes=${name##* }; name=${name% *}
      came=$(stat -c %s "$to/$folder/$(dirname "$name")/.partial/$(basename "$name")" 2>/dev/null) && [[ $item = '>f'* ]] \
        && echo "miadi-shared-sync: $folder/$name: $(( came / 1000000 )) of $(( bytes / 1000000 )) MB are here, the next pass goes on from there"
    done < "$said"
  fi
  [ $rc = 0 ] && return
  [ $rc = 124 ] && failed+=("$folder ($way, stopped after $left s)") || failed+=("$folder ($way, rsync $rc)")
  return 1
}
for folder in ${MIADI_SHARED_BOTH-from-jerry}; do
  # Back only after it came whole: a folder that is missing there is not made again from here.
  copy "$peer" "$root" "$folder" in && copy "$root" "$peer" "$folder" out
done
for folder in ${MIADI_SHARED_OUT-from-orpheus long-notes}; do copy "$root" "$peer" "$folder" out; done
[ ${#failed[@]} = 0 ] && exit 0
echo "miadi-shared-sync: not copied whole, tried again at the next pass: $(IFS=,; echo "${failed[*]}")" >&2
exit 1
