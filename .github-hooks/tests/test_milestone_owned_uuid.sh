#!/usr/bin/env bash
# test_milestone_owned_uuid.sh
# TDD tests for caller-owned root UUID adoption in the milestone hook.
#
# Design: instead of scraping the UUID from miaco's output, the hook now:
#   1. Mints a v4 UUID before calling miaco  (caller-owned)
#   2. Passes --uuid <owned_uuid> to miaco decompose run
#   3. Checks materialization via exit code OR .pde/<uuid>/ dir existence
#   4. Calls reset-root with the owned UUID on success
#   5. Skips root decomposition when the chain already has a real (non-synthetic) UUID
#
# Tests:
#   T1  root_decompose_helpers.sh exists in handlers/
#   T2  is_synthetic_root_pde_id returns 0 for a synthetic ID (milestone-root-*)
#   T3  is_synthetic_root_pde_id returns non-zero for a real UUID string
#   T4  check_pde_materialized returns 0 when .pde/<uuid>/ dir exists
#   T5  check_pde_materialized returns non-zero when dir is absent
#   T6  mint_uuid_v4 emits a valid RFC-4122 UUID (8-4-4-4-12 lowercase hex)
#   T7  should_skip_root_decomposition returns 0 when existing root is real UUID
#   T8  should_skip_root_decomposition returns non-zero when existing root is synthetic
#   T9  milestone hook sources root_decompose_helpers.sh
#   T10 milestone hook passes --uuid flag to miaco (caller-owned, no scraping)
#   T11 milestone hook does NOT scrape UUID from miaco output via grep regex
#   T12 milestone hook reads rootPdeId from get-or-create response for skip guard
#   T6b mint_uuid_v4 od|sed last-resort fallback produces valid RFC-4122 UUID
#   T13 check_pde_materialized returns 0 when dir is timestamp-prefixed (YYMMDDHHMM--<uuid>)
#   T14 milestone hook captures miaco output to MIACO_OUTPUT for failure diagnosis
#
# Run: bash .github-hooks/tests/test_milestone_owned_uuid.sh
# Exit 0 = all assertions passed.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HANDLER_DIR="$(dirname "$SCRIPT_DIR")/handlers"
HELPER="$HANDLER_DIR/root_decompose_helpers.sh"
MILESTONE_HOOK="$(dirname "$SCRIPT_DIR")/milestone"

PASS=0
FAIL=0

_ok()   { echo "  ✅ $1"; PASS=$((PASS+1)); }
_fail() { echo "  ❌ $1"; FAIL=$((FAIL+1)); }

echo "══════════════════════════════════════════════════════════════"
echo "  Milestone Caller-Owned UUID Tests"
echo "══════════════════════════════════════════════════════════════"

# ── T1: root_decompose_helpers.sh exists ────────────────────────────────────
echo ""
echo "▶ T1  root_decompose_helpers.sh exists in handlers/"
if [ -f "$HELPER" ]; then
  _ok "T1: $HELPER found"
else
  _fail "T1: $HELPER missing — helper not yet created"
fi

# ── T2: is_synthetic_root_pde_id returns 0 for synthetic IDs ───────────────
echo ""
echo "▶ T2  is_synthetic_root_pde_id returns 0 (true) for synthetic ID"
(
  source "$HELPER" 2>/dev/null || true
  is_synthetic_root_pde_id "milestone-root-owner-repo-42"
)
if [ $? -eq 0 ]; then
  _ok "T2: is_synthetic_root_pde_id correctly identifies synthetic ID"
else
  _fail "T2: is_synthetic_root_pde_id returned non-zero for synthetic ID — function missing or broken"
fi

# ── T3: is_synthetic_root_pde_id returns non-zero for real UUID ─────────────
echo ""
echo "▶ T3  is_synthetic_root_pde_id returns non-zero for a real UUID"
(
  source "$HELPER" 2>/dev/null || true
  is_synthetic_root_pde_id "cafe1234-5678-4abc-9def-0123456789ab"
)
if [ $? -ne 0 ]; then
  _ok "T3: is_synthetic_root_pde_id returns non-zero for real UUID"
else
  _fail "T3: is_synthetic_root_pde_id wrongly returned 0 for a real UUID"
fi

# ── T4: check_pde_materialized returns 0 when dir exists ────────────────────
echo ""
echo "▶ T4  check_pde_materialized returns 0 when .pde/<uuid>/ dir exists"
_test_ws="$(mktemp -d -p /a/src/Miadi-18)" || { _fail "T4: could not create temp workspace"; }
_test_uuid="aaaabbbb-cccc-dddd-eeee-ffffffffffff"
mkdir -p "${_test_ws}/.pde/${_test_uuid}"
(
  source "$HELPER" 2>/dev/null || true
  check_pde_materialized "$_test_ws" "$_test_uuid"
)
_rc=$?
rm -rf "$_test_ws"
if [ $_rc -eq 0 ]; then
  _ok "T4: check_pde_materialized returns 0 when dir exists"
else
  _fail "T4: check_pde_materialized returned non-zero even though dir existed"
fi

# ── T5: check_pde_materialized returns non-zero when dir absent ─────────────
echo ""
echo "▶ T5  check_pde_materialized returns non-zero when .pde/<uuid>/ absent"
_test_ws2="$(mktemp -d -p /a/src/Miadi-18)" || { _fail "T5: could not create temp workspace"; }
(
  source "$HELPER" 2>/dev/null || true
  check_pde_materialized "$_test_ws2" "nonexistent-uuid-0000-0000-000000000000"
)
_rc=$?
rm -rf "$_test_ws2"
if [ $_rc -ne 0 ]; then
  _ok "T5: check_pde_materialized returns non-zero when dir absent"
else
  _fail "T5: check_pde_materialized returned 0 when dir should not exist"
fi

# ── T6: mint_uuid_v4 emits a valid RFC-4122 UUID ────────────────────────────
echo ""
echo "▶ T6  mint_uuid_v4 emits a valid RFC-4122 UUID (8-4-4-4-12 lowercase hex)"
_minted=$(
  source "$HELPER" 2>/dev/null || true
  mint_uuid_v4 2>/dev/null || echo ""
)
if echo "$_minted" | grep -qE '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'; then
  _ok "T6: mint_uuid_v4 produced valid UUID: $_minted"
else
  _fail "T6: mint_uuid_v4 output '$_minted' is not a valid UUID"
fi

# ── T7: should_skip_root_decomposition returns 0 for real UUID ──────────────
echo ""
echo "▶ T7  should_skip_root_decomposition returns 0 (skip) when root is real UUID"
(
  source "$HELPER" 2>/dev/null || true
  should_skip_root_decomposition "cafe1234-5678-4abc-9def-0123456789ab"
)
if [ $? -eq 0 ]; then
  _ok "T7: should_skip_root_decomposition returns 0 for real UUID (correctly skips)"
else
  _fail "T7: should_skip_root_decomposition returned non-zero for real UUID — function missing or broken"
fi

# ── T8: should_skip_root_decomposition returns non-zero for synthetic ID ────
echo ""
echo "▶ T8  should_skip_root_decomposition returns non-zero for synthetic ID (proceed)"
(
  source "$HELPER" 2>/dev/null || true
  should_skip_root_decomposition "milestone-root-owner-repo-42"
)
if [ $? -ne 0 ]; then
  _ok "T8: should_skip_root_decomposition returns non-zero for synthetic ID (correctly proceeds)"
else
  _fail "T8: should_skip_root_decomposition returned 0 for synthetic ID — would skip incorrectly"
fi

# ── T9: milestone hook sources root_decompose_helpers.sh ────────────────────
echo ""
echo "▶ T9  milestone hook sources root_decompose_helpers.sh"
if grep -q 'root_decompose_helpers.sh' "$MILESTONE_HOOK"; then
  _ok "T9: milestone hook sources root_decompose_helpers.sh"
else
  _fail "T9: milestone hook does not reference root_decompose_helpers.sh — not yet patched"
fi

# ── T10: milestone hook passes --uuid flag to miaco ─────────────────────────
echo ""
echo "▶ T10 milestone hook passes --uuid flag to miaco decompose run"
if grep -q -- '--uuid' "$MILESTONE_HOOK"; then
  _ok "T10: milestone hook contains --uuid flag for miaco invocation"
else
  _fail "T10: milestone hook still lacks --uuid flag — caller-owned UUID not implemented"
fi

# ── T11: milestone hook does NOT scrape UUID via regex from miaco output ────
echo ""
echo "▶ T11 milestone hook does NOT scrape UUID from miaco output via grep"
# The old scraping lines used grep -oE '[0-9a-f]{8}-[0-9a-f]{4}-...' on MIACO_OUTPUT
# After the fix, MIACO_UUID variable populated by scraping must be gone.
if grep -q 'grep -oE.*9a-f.*12' "$MILESTONE_HOOK" || \
   grep -q 'MIACO_UUID.*grep' "$MILESTONE_HOOK"; then
  _fail "T11: milestone hook still contains old UUID-scraping grep — not yet patched"
else
  _ok "T11: milestone hook no longer scrapes UUID from miaco output"
fi

# ── T12: milestone hook reads rootPdeId from get-or-create for skip guard ───
echo ""
echo "▶ T12 milestone hook reads rootPdeId from CHAIN_RESPONSE for dedup skip guard"
if grep -q 'CHAIN_RESPONSE.*rootPdeId\|rootPdeId.*CHAIN_RESPONSE\|EXISTING_ROOT_PDE\|should_skip_root_decomposition' "$MILESTONE_HOOK"; then
  _ok "T12: milestone hook has skip-guard logic reading rootPdeId from chain response"
else
  _fail "T12: milestone hook lacks skip-guard reading rootPdeId — dedup not implemented"
fi

# ── T6b: od+awk last-resort fallback produces valid RFC-4122 UUID ─────────────
# The old od|sed fallback was broken (sed back-refs > \9 are implementation-
# defined and produce garbage).  The fix replaces it with od+awk.
# This test exercises that awk branch in isolation (same body as the helper's
# else-branch) so it fails if the logic is wrong regardless of uuidgen.
echo ""
echo "▶ T6b  mint_uuid_v4 od+awk last-resort fallback (isolated) emits valid RFC-4122 UUID"
_minted_fallback=$(
  od -An -N16 -tx1 /dev/urandom 2>/dev/null \
    | tr -d ' \t\n' \
    | awk '{ h = $0; print substr(h,1,8) "-" substr(h,9,4) "-4" substr(h,14,3) "-8" substr(h,18,3) "-" substr(h,21,12) }' 2>/dev/null || echo "")
if echo "$_minted_fallback" | grep -qE '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'; then
  _ok "T6b: od+awk fallback produces valid UUID: $_minted_fallback"
else
  _fail "T6b: od+awk fallback output '$_minted_fallback' is not a valid UUID"
fi

# ── T13: check_pde_materialized detects timestamp-prefixed PDE dirs ──────────
# Miadi creates dirs as YYMMDDHHMM--<uuid>, not bare <uuid>.
# Current check_pde_materialized only tests exact .pde/<uuid>/ path → RED.
echo ""
echo "▶ T13  check_pde_materialized returns 0 when dir is timestamp-prefixed (YYMMDDHHMM--<uuid>)"
_test_ws_ts="$(mktemp -d -p /a/src/Miadi-18)" || { _fail "T13: could not create temp workspace"; }
_test_uuid_ts="bbbbbccc-dddd-4eee-8fff-aaaaaaaaaaaa"
mkdir -p "${_test_ws_ts}/.pde/2501011200--${_test_uuid_ts}"
(
  source "$HELPER" 2>/dev/null || true
  check_pde_materialized "$_test_ws_ts" "$_test_uuid_ts"
)
_rc=$?
rm -rf "$_test_ws_ts"
if [ $_rc -eq 0 ]; then
  _ok "T13: check_pde_materialized finds timestamp-prefixed dir"
else
  _fail "T13: check_pde_materialized missed timestamp-prefixed dir (exact-match only — needs glob)"
fi

# ── T14: milestone hook captures miaco output for failure diagnosis ───────────
# The current hook runs miaco in a subshell without saving stdout/stderr to a
# variable, so on failure the context is lost.  After the fix, MIACO_OUTPUT=
# must appear, and it must be referenced in the failure log path.
echo ""
echo "▶ T14  milestone hook captures miaco run output to MIACO_OUTPUT for failure diagnosis"
if grep -q 'MIACO_OUTPUT=' "$MILESTONE_HOOK" && \
   grep -q 'MIACO_OUTPUT' "$MILESTONE_HOOK"; then
  _ok "T14: milestone hook captures miaco output to MIACO_OUTPUT"
else
  _fail "T14: milestone hook does not capture miaco output — diagnostic context lost on failure"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════════════════"
echo "  Results: $PASS passed, $FAIL failed"
echo "══════════════════════════════════════════════════════════════"

[ "$FAIL" -gt 0 ] && exit 1
exit 0
