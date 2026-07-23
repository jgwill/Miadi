#!/bin/bash
# miadi-paths.sh — resolve Miadi ops paths across the /etc/jgwill → /etc/miadi move.
#
# Source this, don't execute it. It sets:
#   MIADI_ETC            install prefix
#   MIADI_MODE_FILE      dev|prod flag
#   MIADI_SERVER_SCRIPT  launcher systemd calls
#
# New installs target /etc/miadi — a product-scoped prefix, decoupled from the
# personal /etc/jgwill drawer (which also holds unrelated personal secrets).
# A host still on the legacy layout keeps working until miadi-autostart.sh is
# re-run, so the cutover never has to be atomic.

MIADI_ETC="${MIADI_ETC:-/etc/miadi}"
MIADI_MODE_FILE="${MIADI_MODE_FILE:-${MIADI_ETC}/mode}"
MIADI_SERVER_SCRIPT="${MIADI_SERVER_SCRIPT:-${MIADI_ETC}/miadi-server.sh}"

# Legacy fallback: only when the new prefix has not been installed yet.
if [[ ! -f "$MIADI_MODE_FILE" && -f /etc/jgwill/miadi/mode ]]; then
    MIADI_ETC="/etc/jgwill"
    MIADI_MODE_FILE="/etc/jgwill/miadi/mode"
    MIADI_SERVER_SCRIPT="/etc/jgwill/miadi-server.sh"
fi

export MIADI_ETC MIADI_MODE_FILE MIADI_SERVER_SCRIPT
