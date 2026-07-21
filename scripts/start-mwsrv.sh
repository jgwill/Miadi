#!/usr/bin/env bash
# convenience wrapper → full manager
exec "$(dirname "$0")/mwsrv-manager.sh" start "$@"
