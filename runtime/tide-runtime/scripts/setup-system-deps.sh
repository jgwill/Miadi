#!/usr/bin/env bash
# Hermes Navigator — System Dependencies Setup
# Ref: jgwill/Miadi#267

set -euo pipefail

echo "== Hermes Navigator: System Dependencies Setup =="

# Check for apt (Debian/Ubuntu/KUbuntu)
if ! command -v apt-get &> /dev/null; then
    echo "Error: apt-get not found. This script currently only supports Debian-based systems (like KUbuntu)." >&2
    exit 1
fi

DEPS=("tmux" "wmctrl" "xdotool")
MISSING=()

for dep in "${DEPS[@]}"; do
    if ! command -v "$dep" &> /dev/null; then
        MISSING+=("$dep")
    fi
done

if [ ${#MISSING[@]} -eq 0 ]; then
    echo "✓ All system dependencies are already installed: ${DEPS[*]}"
    exit 0
fi

echo "The following system dependencies are missing: ${MISSING[*]}"
echo "Installing..."

sudo apt-get update -qq
sudo apt-get install -y "${MISSING[@]}"

echo
echo "✓ System dependencies installed successfully."
