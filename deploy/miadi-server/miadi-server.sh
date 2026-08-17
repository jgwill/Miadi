#!/bin/bash
# miadi-server.sh — canonical Miadi launch wrapper (ExecStart target).
#
# SOURCE OF TRUTH: deploy/miadi-server/miadi-server.sh in the miadi-project repo.
# install.sh renders this (substituting @MODE_FILE@ / @PROJECT_DIR@) to
#   ~/.config/jgwill/miadi-server.sh
# Do not hand-edit the installed copy — edit this template and re-run install.sh.
#
# Mode file holds dev|prod. dev → `pnpm dev`, anything else → `pnpm start`.

MODE_FILE="@MODE_FILE@"
MODE=$(cat "$MODE_FILE" 2>/dev/null || echo prod)

cd "@PROJECT_DIR@" || exit 1

if [ "$MODE" = "dev" ]; then
  exec pnpm dev
else
  exec pnpm start
fi
