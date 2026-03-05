#!/usr/bin/env bash
set -euo pipefail

# Ensure the project root is the current working directory before touching git data.
ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT"

git submodule sync --recursive
git submodule update --init --recursive

echo "Submodules initialized."
