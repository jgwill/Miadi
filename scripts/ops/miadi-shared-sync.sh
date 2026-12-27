#!/bin/bash
# miadi-shared-sync.sh — keeps the shared folder the same on this host and on a second one (jgwill/Miadi#1461).
#
# A studio's folder goes both ways, and the newer file wins. The folders this host's companions write go out only.
# Nothing is deleted. A file whose name starts with a dot or ends in .part stays where it is: write a long file as
# <name>.part and give it its name when it is whole. It arrives under its name in one step.
# Give each version a name of its own: a file replaced by one with an older date is put back as it was, on both sides.
#
#   MIADI_SHARED_PEER   the shared folder of the other host, as rsync writes it: <host>:<folder>. Required: set it
#                       with `sudo miadi-config set MIADI_SHARED_PEER <host>:<folder>`
#   MIADI_SHARED_ROOT   this host's (default /srv/miadi/shared)
#   MIADI_SHARED_BOTH   the folders that go both ways, separated by spaces (default from-jerry)
#   MIADI_SHARED_OUT    the folders that go out (default "from-orpheus long-notes")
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
exec 9>"${XDG_RUNTIME_DIR:-/tmp}/miadi-shared-sync.lock"; flock -n 9 || exit 0
export RSYNC_RSH="ssh -o BatchMode=yes -o ConnectTimeout=10"
options=(-rt --update --no-perms --chmod=D2775,F664 --exclude '.*' --exclude '*.part' --timeout=60 --out-format='%o %n %l')
for folder in ${MIADI_SHARED_BOTH-from-jerry}; do
  rsync "${options[@]}" "$peer/$folder/" "$root/$folder/" || exit 1
  rsync "${options[@]}" "$root/$folder/" "$peer/$folder/" || exit 1
done
for folder in ${MIADI_SHARED_OUT-from-orpheus long-notes}; do
  rsync "${options[@]}" "$root/$folder/" "$peer/$folder/" || exit 1
done
