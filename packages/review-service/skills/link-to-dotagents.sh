#!/usr/bin/env bash
# Make this checkout's three review-skill folders symbolic links to the dotagents checkout.
#
# The skills live in jgwill/dotagents, under skills/ (jgwill/dotagents#43, jgwill/Miadi#1117).
# A link committed in git would hold one host's absolute path, so each checkout of
# jgwill/Miadi makes its own, on its own host. Run it once per checkout, after pulling
# jgwill/dotagents:
#
#   packages/review-service/skills/link-to-dotagents.sh
#
# MIADI_DOTAGENTS_ROOT names the dotagents checkout (default: $HOME/.agents).
# A folder left at a link's place by an older checkout is replaced only when it holds
# nothing but machine residue (__pycache__, .pytest_cache, its old .gitignore).
# Anything else is listed and the folder is left as it is.
set -euo pipefail

here="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
root="${MIADI_DOTAGENTS_ROOT:-$HOME/.agents}"
status=0

for skill in miadi-review miadi-review-academic-fields miadi-review-internal-usage; do
  target="$root/skills/$skill"
  link="$here/$skill"
  if [ ! -f "$target/SKILL.md" ]; then
    echo "missing: $target/SKILL.md (pull jgwill/dotagents into $root, or set MIADI_DOTAGENTS_ROOT)" >&2
    status=1
    continue
  fi
  if [ -L "$link" ]; then
    if [ "$(readlink "$link")" = "$target" ]; then
      echo "ok: $link -> $target"
    else
      ln -sfn "$target" "$link"
      echo "relinked: $link -> $target"
    fi
    continue
  fi
  if [ -e "$link" ]; then
    left="$(find "$link" -mindepth 1 -type f \
      -not -path '*/__pycache__/*' -not -path '*/.pytest_cache/*' -not -path "$link/.gitignore" | head -20)"
    if [ -n "$left" ]; then
      echo "kept: $link still holds files that are not machine residue. Move them into $target or remove them, then run again:" >&2
      echo "$left" >&2
      status=1
      continue
    fi
    rm -rf -- "$link"
  fi
  ln -s "$target" "$link"
  echo "linked: $link -> $target"
done

exit "$status"
