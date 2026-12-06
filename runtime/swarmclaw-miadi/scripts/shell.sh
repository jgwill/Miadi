#!/usr/bin/env bash
# A shell in swarmclaw-swarmclaw-1, as mia, in a tmux seat: saved every 15 minutes and on stop, and
# back with its agent after a rebuild (miadi-swarm-tmux).
#   scripts/shell.sh            the seat "swarm", made if missing
#   scripts/shell.sh <session>  the seat <session>
#   scripts/shell.sh --bash     a bare bash, which ends with the container
set -euo pipefail
if [ "${1:-}" = --bash ]; then
  exec docker exec -it swarmclaw-swarmclaw-1 bash
fi
exec docker exec -it -e TERM="${TERM:-xterm-256color}" swarmclaw-swarmclaw-1 \
  tmux new-session -A -s "${1:-swarm}" -c /a/src/Miadi
