#!/usr/bin/env bash
set -euo pipefail

cd "$(git -C "$(dirname "$0")/.." rev-parse --show-toplevel)"

# Do not merge over tracked work in progress.
git diff --quiet
git diff --cached --quiet

git switch main
git fetch upstream main
git merge --no-edit upstream/main
git push origin main
