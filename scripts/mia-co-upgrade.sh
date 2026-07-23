#!/bin/bash
set -euo pipefail

# mia-co-upgrade.sh: Bypass minimumReleaseAge gate for active mia-co development
# When developing mia-co locally and wanting to install the latest published version,
# pnpm's security gate prevents installation if the package was published too recently.
# This script temporarily disables that gate, upgrades, then restores it.

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
NPMRC="${SCRIPT_DIR}/.npmrc"
NPMRC_BACKUP="${NPMRC}.backup.$(date +%s)"

echo "🧠: Upgrading mia-co (bypassing minimumReleaseAge gate)..."

# Backup current .npmrc if it exists
if [[ -f "$NPMRC" ]]; then
  cp "$NPMRC" "$NPMRC_BACKUP"
  echo "   Backed up: $NPMRC_BACKUP"
fi

# Disable minimumReleaseAge gate
if grep -q "^minimumReleaseAge=" "$NPMRC" 2>/dev/null; then
  sed -i.bak "s/^minimumReleaseAge=.*/minimumReleaseAge=0/" "$NPMRC"
else
  echo "minimumReleaseAge=0" >> "$NPMRC"
fi

trap 'restore_npmrc' EXIT

restore_npmrc() {
  if [[ -f "$NPMRC_BACKUP" ]]; then
    mv "$NPMRC_BACKUP" "$NPMRC"
    echo "   Restored: $NPMRC"
  elif grep -q "^minimumReleaseAge=" "$NPMRC" 2>/dev/null; then
    # Remove the line we added if no backup existed
    sed -i.bak "/^minimumReleaseAge=/d" "$NPMRC"
  fi
  rm -f "$NPMRC.bak"
}

# Clear pnpm cache to force fresh resolution
echo "   Clearing pnpm cache..."
pnpm store prune > /dev/null 2>&1 || true

# Upgrade mia-co to latest
echo "   Running pnpm update mia-co@latest..."
cd "$SCRIPT_DIR"
pnpm update mia-co@latest --recursive

echo ""
echo "🌸: mia-co upgraded. Gate restored. Ready to dev."
