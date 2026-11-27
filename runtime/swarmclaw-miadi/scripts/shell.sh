#!/usr/bin/env bash
# A shell in swarmclaw-swarmclaw-1, as mia.
#   scripts/shell.sh            bash; it ends with the container
#   scripts/shell.sh <session>  the tmux session <session>, made if missing. It is saved every
#                               15 minutes and on stop, and comes back with its agents after a
#                               rebuild (miadi-swarm-tmux)
set -euo pipefail
if [ $# -eq 0 ]; then
  exec docker exec -it swarmclaw-swarmclaw-1 bash
fi
exec docker exec -it -e TERM="${TERM:-xterm-256color}" swarmclaw-swarmclaw-1 tmux new-session -A -s "$1" -c /home/mia
