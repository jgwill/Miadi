#!/bin/bash
# Launch Miadi in PRODUCTION mode.
#
# Root cause this replaces (jgwill/Miadi#515): the previous launcher ran
#   npm start -- -p 6666
# Next 16 rejects 6666 as a WHATWG-reserved port ("Bad port: 6666 is reserved
# for ircu"; ports 6665-6669 = ircu), so production could never start.
#
# Port model: the public ngrok tunnel (heartily-optimum-bobcat) is pinned to
# 3335, so prod reuses 3335 by default (stop dev first — one occupant at a
# time). Override with MIADI_PROD_PORT / PORT to run prod beside dev on a
# second, non-reserved port (e.g. 3336) under its own tunnel.
set -euo pipefail

PORT="${MIADI_PROD_PORT:-${PORT:-3335}}"

npm run build

# Never serve a half-finished build: a completed `next build` writes BUILD_ID.
if [ ! -f .next/BUILD_ID ]; then
  echo "launch-prod: build incomplete — .next/BUILD_ID missing, refusing to start" >&2
  exit 1
fi

echo "launch-prod: starting Miadi (production) on port ${PORT}"
exec npx next start -H "${MIADI_BIND_HOST:-127.0.0.1}" -p "${PORT}"
