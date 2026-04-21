#!/bin/bash
# Loop-3 oracle: verify MIACO_CALL_TS anchor correctly filters PDE dirs by mtime
# Scenario 1: confirms stale dir (pre-anchor) is excluded.
# Scenario 2: demonstrates residual same-second risk — any dir with mtime == anchor
#             qualifies.  Exposure surface is broader than concurrent handlers only:
#             it includes any PDE dir whose mtime lands in the same wall-clock second
#             as MIACO_CALL_TS, among them a recently-completed prior handler whose
#             directory happened to be stamped in this same second (filesystem mtime
#             granularity, clock skew, or rapid sequential events).

set -euo pipefail
PASS=0; FAIL=0; WARN=0

_PDIR=$(mktemp -d /a/src/Miadi-18/.pde-oracle-XXXXXX)
trap "rm -rf '$_PDIR'" EXIT

_mk_dir() {
  local name="$1" offset_s="$2"
  local d="$_PDIR/$name"
  mkdir -p "$d"
  touch -d "@$(( $(date +%s) + offset_s ))" "$d"
  echo "$d"
}

_scan() {
  local anchor="$1"
  local result=""
  while IFS= read -r _d; do
    _mtime=$(stat -c %Y "$_d" 2>/dev/null || stat -f %m "$_d" 2>/dev/null || echo 0)
    if [ "$_mtime" -ge "$anchor" ]; then
      _candidate_uuid=$(basename "$_d" | grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}' | head -1)
      if [ -n "$_candidate_uuid" ]; then result="$_candidate_uuid"; break; fi
    fi
  done < <(find "$_PDIR" -maxdepth 1 -mindepth 1 -type d 2>/dev/null | xargs ls -dt 2>/dev/null)
  echo "$result"
}

# ── Scenario 1: stale dir created before anchor, fresh dir created after ──────
echo "--- Scenario 1: stale-before-anchor vs fresh-after-anchor ---"
_stale=$(_mk_dir "S1-stale--aaaaaaaa-0000-0000-0000-000000000001" -2)
sleep 0.1
ANCHOR1=$(date +%s)
sleep 0.1
_fresh=$(_mk_dir "S1-fresh--bbbbbbbb-0000-0000-0000-000000000002" 0)

UUID1=$(_scan "$ANCHOR1")
if [ "$UUID1" = "bbbbbbbb-0000-0000-0000-000000000002" ]; then
  echo "✅ PASS: fresh dir selected, stale dir (aaaaaaaa) excluded. anchor=$ANCHOR1"
  (( PASS++ )) || true
else
  echo "❌ FAIL: got '$UUID1' — expected bbbbbbbb. anchor=$ANCHOR1"
  (( FAIL++ )) || true
fi

# ── Scenario 2: two dirs share identical mtime == anchor (same-second risk) ───
echo ""
echo "--- Scenario 2: same-second mtime (residual risk demonstration) ---"
ANCHOR2=$(date +%s)
# Both dirs land in the same wall-clock second as the anchor.
# This demonstrates the full exposure surface: any dir — from a concurrent handler
# OR a recently-completed prior handler — qualifies when its mtime == MIACO_CALL_TS.
_c=$(_mk_dir "S2-conc--cccccccc-0000-0000-0000-000000000003" 0)
_d=$(_mk_dir "S2-own---dddddddd-0000-0000-0000-000000000004" 0)

UUID2=$(_scan "$ANCHOR2")
if [ "$UUID2" = "cccccccc-0000-0000-0000-000000000003" ] || \
   [ "$UUID2" = "dddddddd-0000-0000-0000-000000000004" ] || \
   [ "$UUID2" = "bbbbbbbb-0000-0000-0000-000000000002" ]; then
  echo "⚠️  RESIDUAL RISK confirmed: got UUID='$UUID2' — any same-second dir qualifies."
  echo "   Exposure: concurrent handlers AND recently-completed prior handlers whose"
  echo "   mtime lands in the same wall-clock second as MIACO_CALL_TS."
  echo "   This is the documented loop-3 same-second caveat (jgwill/Miadi#245)."
  echo "   Fix requires sub-second mtime (nanosecond stat) or miaco session-tag flag."
  (( WARN++ )) || true
else
  echo "❌ FAIL: unexpected result '$UUID2'"
  (( FAIL++ )) || true
fi

echo ""
echo "Oracle result: PASS=$PASS WARN=$WARN FAIL=$FAIL"
[ "$FAIL" -eq 0 ] && exit 0 || exit 1
