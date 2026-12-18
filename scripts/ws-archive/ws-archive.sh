#!/usr/bin/env bash
# ws-archive.sh — move idle worktrees from /a/ws to slow storage and leave a symlink.
#
#   list [DAYS]        idle worktrees (default 7 days) with no live process, one path per line
#                      (relative to $WS: <owner>/<repo>/<branch>). Read-only.
#   copy LISTFILE      one rsync -aH run into the dated batch folder (keeps hardlinks between worktrees)
#   swap LISTFILE      per worktree: re-check, verify the copy, replace the original by a symlink,
#                      delete the original. A worktree that fails a check is left where it is.
#   modules [--delete] node_modules of worktrees still under $WS that are idle longer than MODULES_DAYS
#                      (default 30) with no live process. Lists them, or deletes them with --delete.
#   batches            archive batches with the date they were made and the date they may retire.
#                      Read-only. Retiring (deleting) is a human decision, this script never does it.
#
# Layout: $WS/<owner>/<repo>/<branch>  ->  $ARCH/ws_retire-after-${RETIRE_DAYS}d__<YYMMDD>/<owner>/<repo>/<branch>
# The batch folder name carries the rule and the date. There is no other doc file in it.
#
# node_modules is never archived. It is not copied and it is deleted from $WS with the original.
# Reinstall when a worktree comes back. A worktree that stays under $WS loses its node_modules once it
# has been idle for MODULES_DAYS (run `modules --delete`).
set -euo pipefail

WS=${WS:-/a/ws}
ARCH=${ARCH:-/g/arch}
RETIRE_DAYS=${RETIRE_DAYS:-90}
MODULES_DAYS=${MODULES_DAYS:-30}
BATCH=${BATCH:-ws_retire-after-${RETIRE_DAYS}d__$(date +%y%m%d)}
DEST=$ARCH/$BATCH
SUDO=""; [ "$(id -u)" -eq 0 ] || SUDO="sudo -n"   # root is needed to see other accounts' processes and to keep owners

units() {  # git worktrees (or clones) at <owner>/<repo> or <owner>/<repo>/<branch>
  (cd "$WS" && find . -mindepth 3 -maxdepth 4 -name .git -not -path './.*' -printf '%h\n' | sed 's#^\./##' | sort)
}

newest() {  # epoch seconds of the newest file outside node_modules/.next/.git, or of the git admin dir
  local u=$1 c a gd
  c=$(find "$WS/$u" \( -name node_modules -o -name .next -o -name .git -o -name .turbo -o -name dist \) -prune -o -type f -printf '%T@\n' 2>/dev/null | awk 'BEGIN{m=0}{if($1>m)m=$1}END{printf "%d",m}')
  a=0
  if [ -f "$WS/$u/.git" ]; then
    gd=$(sed -n 's/^gitdir: //p' "$WS/$u/.git")
    if [ -n "$gd" ]; then a=$(find "$gd" -maxdepth 2 -type f -printf '%T@\n' 2>/dev/null | awk 'BEGIN{m=0}{if($1>m)m=$1}END{printf "%d",m}'); fi
  fi
  echo $(( c > a ? c : a ))
}

busy_units() {  # worktrees that a live process uses as cwd or has open files in
  $SUDO sh -c 'for d in /proc/[0-9]*; do readlink "$d/cwd" 2>/dev/null; done; lsof -w -F n 2>/dev/null | sed -n "s/^n//p"' \
    | awk -v ws="$WS/" 'index($0, ws)==1 {print substr($0, length(ws)+1)}' | sort -u \
    | while read -r p; do
        IFS=/ read -r a b c _ <<<"$p"
        echo "$a/$b"
        if [ -n "${c:-}" ]; then echo "$a/$b/$c"; fi
      done | sort -u
}

cmd_list() {
  local days=${1:-7} cutoff busy u
  cutoff=$(( $(date +%s) - days*86400 ))
  busy=$(busy_units)
  while read -r u; do
    [ -L "$WS/$u" ] && continue                       # already archived
    grep -qxF "$u" <<<"$busy" && continue             # a live process holds it
    if [ "$(newest "$u")" -le "$cutoff" ]; then echo "$u"; fi
  done < <(units)
}

cmd_copy() {
  local list=$1
  mkdir -p "$DEST"
  # one run, so hardlinks between worktrees stay hardlinks on the destination
  $SUDO rsync -a -r -H --stats --files-from="$list" --exclude=node_modules "$WS/" "$DEST/"
}

cmd_swap() {
  local list=$1 busy u diff kept=0 moved=0
  busy=$(busy_units)
  while read -r u; do
    [ -n "$u" ] || continue
    [ -L "$WS/$u" ] && continue
    if grep -qxF "$u" <<<"$busy"; then echo "KEEP (in use now): $u"; kept=$((kept+1)); continue; fi
    diff=$($SUDO rsync -a -n -i -O --delete --exclude=node_modules "$WS/$u/" "$DEST/$u/" 2>&1 | head -5 || true)
    if [ -n "$diff" ]; then echo "KEEP (copy differs): $u"; echo "$diff" | sed 's/^/    /'; kept=$((kept+1)); continue; fi
    $SUDO mv "$WS/$u" "$WS/$u.archiving"
    ln -s "$DEST/$u" "$WS/$u"
    $SUDO rm -rf "$WS/$u.archiving"
    echo "MOVED: $u"; moved=$((moved+1))
  done < "$list"
  echo "moved=$moved kept=$kept"
}

cmd_modules() {
  local mode=${1:-list} cutoff busy u d
  cutoff=$(( $(date +%s) - MODULES_DAYS*86400 ))
  busy=$(busy_units)
  while read -r u; do
    [ -L "$WS/$u" ] && continue
    grep -qxF "$u" <<<"$busy" && continue
    if [ "$(newest "$u")" -le "$cutoff" ]; then
      while read -r d; do
        [ -n "$d" ] || continue
        if [ "$mode" = --delete ]; then $SUDO rm -rf "$d"; echo "DELETED: $d"; else echo "$d"; fi
      done < <(find "$WS/$u" -type d -name node_modules -prune)
    fi
  done < <(units)
}

cmd_batches() {
  local b d y m dd n
  for b in "$ARCH"/ws_retire-after-*d__*; do
    [ -d "$b" ] || continue
    d=${b##*__}; n=${b##*/}; n=${n#ws_retire-after-}; n=${n%%d__*}
    y=20${d:0:2}; m=${d:2:2}; dd=${d:4:2}
    echo "$b  made $y-$m-$dd  may retire after $(date -d "$y-$m-$dd + $n days" +%F)"
  done
}

case "${1:-}" in
  list)    shift; cmd_list "$@" ;;
  copy)    shift; cmd_copy "${1:?listfile}" ;;
  swap)    shift; cmd_swap "${1:?listfile}" ;;
  modules) shift; cmd_modules "$@" ;;
  batches) cmd_batches ;;
  *) sed -n '2,14p' "$0"; exit 2 ;;
esac
