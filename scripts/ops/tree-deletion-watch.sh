#!/usr/bin/env bash
# tree-deletion-watch.sh — hourly cron; timestamps unstaged deletions of tracked files.
# Twice in four days (by 2026-08-02) a filesystem rm removed tracked files from
# /a/src/Miadi with no commit, no reflog entry, and no session hook log. This narrows
# the next occurrence to an hour and records the first sighting.
set -u

LOG=/home/mia/workspace/.mino/deletion-watch.log
STATE=/home/mia/workspace/.mino/deletion-watch.state
REPOS="/a/src/Miadi /home/mia/workspace"

now=$(date -Is)
cur=$(for r in $REPOS; do git -C "$r" ls-files --deleted 2>/dev/null | sed "s|^|$r/|"; done)
prev=$(cat "$STATE" 2>/dev/null || true)

new=$(comm -13 <(printf '%s\n' "$prev" | sort) <(printf '%s\n' "$cur" | sort) | grep -v '^$' || true)
if [ -n "$new" ]; then
  { printf '%s NEW-DELETIONS:\n' "$now"; printf '%s\n' "$new" | sed 's/^/  /'; } >> "$LOG"
fi

printf '%s\n' "$cur" > "$STATE"
