#!/usr/bin/env bash
set -euo pipefail

# Always operate from the repository root so submodule paths resolve correctly.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

git submodule sync --recursive
git submodule update --init --recursive
git submodule update --remote --merge --recursive

echo "Submodules updated to remote references."
