#!/usr/bin/env bash
# Simple wrapper forwarding commands to the unified Node CLI
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
node "$SCRIPT_DIR/miadi-cli.js" "$@"
