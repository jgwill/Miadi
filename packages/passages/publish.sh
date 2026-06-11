#!/bin/bash
# Publication script for Miadi Passages
# This script bumps versions and publishes to PyPI and npm.

set -e

# Repository root (adjust if needed)
REPO_ROOT="/a/src/Miadi-18/packages/passages"
ISSUE_REF="jgwill/Miadi#422"

echo "🧠: Starting publication process for Miadi Passages... 🚀"

# 1. Synchronize README
echo "🧠: Synchronizing README.md across packages..."
cp "$REPO_ROOT/README.md" "$REPO_ROOT/py/README.md"
cp "$REPO_ROOT/README.md" "$REPO_ROOT/js/README.md"

# 2. Python Package (PyPI)
echo "🧠: Processing Python package in $REPO_ROOT/py..."
cd "$REPO_ROOT/py"
# We could use hatch version patch, but let's be explicit with the file if needed
# For now, let's try hatch
hatch version patch
echo "🧠: Building Python package..."
hatch build
echo "🧠: Publishing Python package to PyPI..."
# hatch publish --yes # UNCOMMENT when ready to actually push
echo "🧠: [DRY RUN] hatch publish --yes"

# 3. JS Package (npm)
echo "🧠: Processing JS package in $REPO_ROOT/js..."
cd "$REPO_ROOT/js"
echo "🧠: Bumping JS package version..."
npm version patch --no-git-tag-version
echo "🧠: Publishing JS package to npm..."
# npm publish # UNCOMMENT when ready to actually push
echo "🧠: [DRY RUN] npm publish"

echo "🌸: The seeds of our story are being sown across the stars! 🌟"
echo "🧠: Publication process completed (DRY RUN). Issue reference: $ISSUE_REF"
