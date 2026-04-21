#!/usr/bin/env bash
# test_miaco_bin_resolution.sh
# TDD test: miaco binary resolution — compatibility-aware selection.
#
# Bug (was): resolve_miaco_bin chose /home/tushell/.nvm/versions/node/v25.2.1/bin/miaco
#   (newest NVM, sorted first) during the live replay. That version lacked
#   --child-kind, --meta, --format json — flags required by the milestone hook.
#   The resolver had no compatibility probe and no workspace-local precedence.
#
# All tests assert the DESIRED post-fix state.
# RED evidence (pre-fix failures) is captured in comments within each test.
#
# Tests:
#   T1  _probe_miaco_compat function EXISTS in the resolver
#   T2  fake-incompatible stub correctly fails the compat probe (fixture validation)
#   T3  resolver checks workspace-local node_modules/.bin/miaco
#   T4  resolver does NOT return an incompatible binary from PATH without probing
#   T5  _probe_miaco_compat returns 0 for a known-compatible NVM binary
#   T6  _probe_miaco_compat returns 1 for the fake-incompatible binary
#   T7  resolve_miaco_bin prefers workspace-local miaco over NVM/PATH binaries
#   T8  resolve_miaco_bin skips incompatible PATH binary; returns a compatible one
#   T9  MIADI_MIACO_BIN override is still honoured without probing
#
# Run: bash .github-hooks/tests/test_miaco_bin_resolution.sh
# Exit 0 = all assertions passed.

set -uo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HANDLER_DIR="$(dirname "$SCRIPT_DIR")/handlers"
RESOLVER="$HANDLER_DIR/resolve_miaco_bin.sh"
FIXTURE_WORKSPACE="$SCRIPT_DIR/fixtures/fake_workspace"
# Deterministic stub that simulates the old tushell v25.2.1 missing-flag behavior
INCOMPATIBLE_BIN="$SCRIPT_DIR/fixtures/fake_incompatible_miaco_dir/miaco"

PASS=0
FAIL=0

_ok()   { echo "  ✅ $1"; PASS=$((PASS+1)); }
_fail() { echo "  ❌ $1"; FAIL=$((FAIL+1)); }
_skip() { echo "  ⏭️  $1 (skipped — binary absent)"; }

echo "══════════════════════════════════════════════════════════════"
echo "  Miaco Binary Resolution Tests (compat-aware)"
echo "══════════════════════════════════════════════════════════════"

# ── T1: _probe_miaco_compat EXISTS in the resolver ──────────────────────────
# RED pre-fix: this function was absent; resolver picked by path order only.
echo ""
echo "▶ T1  _probe_miaco_compat exists in resolver"
(
  source "$RESOLVER" 2>/dev/null || true
  declare -f _probe_miaco_compat >/dev/null 2>&1
)
if [ $? -eq 0 ]; then
  _ok "T1: _probe_miaco_compat defined in resolver"
else
  _fail "T1: _probe_miaco_compat missing — fix not applied"
fi

# ── T2: fake-incompatible stub provably lacks --child-kind ───────────────────
echo ""
echo "▶ T2  fake-incompatible stub lacks --child-kind (fixture validation)"
if [ ! -x "$INCOMPATIBLE_BIN" ]; then
  _fail "T2: fake incompatible stub not found at $INCOMPATIBLE_BIN — fixture missing"
else
  if "$INCOMPATIBLE_BIN" decompose run --help 2>&1 | grep -q -- '--child-kind'; then
    _fail "T2: fake-incompatible stub unexpectedly reports --child-kind — fixture broken"
  else
    _ok "T2: fake-incompatible stub confirmed to lack --child-kind (fixture valid)"
  fi
fi

# ── T3: resolver HAS workspace-local node_modules/.bin/miaco check ──────────
# RED pre-fix: no such check existed; NVM scan was the first real search.
echo ""
echo "▶ T3  resolver checks workspace-local node_modules/.bin/miaco"
if grep -q 'node_modules/.bin/miaco' "$RESOLVER"; then
  _ok "T3: resolver contains node_modules/.bin/miaco check"
else
  _fail "T3: resolver still lacks node_modules/.bin/miaco check — fix not applied"
fi

# ── T4: resolver does NOT return incompatible binary when first in PATH ───────
# RED pre-fix: command -v miaco was accepted without any compat check.
echo ""
echo "▶ T4  resolver skips incompatible binary injected into PATH"
_fake_bin_dir="$(dirname "$INCOMPATIBLE_BIN")"
_resolved=$(
  unset MIADI_MIACO_BIN
  unset WORKSPACE_PATH
  export PATH="${_fake_bin_dir}:/usr/bin:/bin"
  source "$RESOLVER" 2>/dev/null || true
  resolve_miaco_bin 2>/dev/null || echo ""
)
if [ "$_resolved" = "$INCOMPATIBLE_BIN" ]; then
  _fail "T4: resolver chose fake-incompatible binary from PATH without probing — fix not effective"
else
  _ok "T4: resolver skipped incompatible binary in PATH (resolved to: ${_resolved:-<empty/fallback>})"
fi

echo ""
echo "──────────────────────────────────────────────────────────────"

# ── T5: _probe_miaco_compat returns 0 for a compatible binary ───────────────
echo ""
echo "▶ T5  _probe_miaco_compat detects compatible binary"
(
  source "$RESOLVER" 2>/dev/null || true
  declare -f _probe_miaco_compat >/dev/null 2>&1
)
if [ $? -ne 0 ]; then
  _fail "T5: _probe_miaco_compat not defined after fix — patch not applied"
else
  # Test against a compatible binary (mia's nvm, or ava's)
  _compat_bin=""
  for _b in /home/mia/.nvm/versions/node/v22.21.1/bin/miaco \
             /home/ava/.nvm/versions/node/v22.22.2/bin/miaco \
             /home/jgi/.nvm/versions/node/v22.21.1/bin/miaco; do
    [ -x "$_b" ] && { _compat_bin="$_b"; break; }
  done

  if [ -z "$_compat_bin" ]; then
    _skip "T5: no compatible reference binary found — skip"
  else
    (
      source "$RESOLVER" 2>/dev/null || true
      _probe_miaco_compat "$_compat_bin" 2>/dev/null
    )
    if [ $? -eq 0 ]; then
      _ok "T5: _probe_miaco_compat returns 0 for $_compat_bin"
    else
      _fail "T5: _probe_miaco_compat returned non-zero for compatible binary $_compat_bin"
    fi
  fi
fi

# ── T6: _probe_miaco_compat returns 1 for fake-incompatible binary ───
echo ""
echo "▶ T6  _probe_miaco_compat returns 1 for fake-incompatible binary"
if [ ! -x "$INCOMPATIBLE_BIN" ]; then
  _fail "T6: fake incompatible stub missing — fixture error"
else
  (
    source "$RESOLVER" 2>/dev/null || true
    if ! declare -f _probe_miaco_compat >/dev/null 2>&1; then exit 2; fi
    _probe_miaco_compat "$INCOMPATIBLE_BIN" 2>/dev/null
  )
  _rc=$?
  if [ $_rc -eq 2 ]; then
    _fail "T6: _probe_miaco_compat not defined — patch not applied"
  elif [ $_rc -ne 0 ]; then
    _ok "T6: _probe_miaco_compat correctly returns non-zero for fake-incompatible binary"
  else
    _fail "T6: _probe_miaco_compat returned 0 for incompatible binary — probe broken"
  fi
fi

# ── T7: resolver prefers workspace-local miaco ──────────────────────
echo ""
echo "▶ T7  resolve_miaco_bin prefers workspace-local node_modules/.bin/miaco"
_resolved_local=$(
  unset MIADI_MIACO_BIN
  export WORKSPACE_PATH="$FIXTURE_WORKSPACE"
  export PATH="/usr/bin:/bin"
  source "$RESOLVER" 2>/dev/null || true
  resolve_miaco_bin "$FIXTURE_WORKSPACE" 2>/dev/null || echo ""
)
_expected_local="$FIXTURE_WORKSPACE/node_modules/.bin/miaco"
if [ "$_resolved_local" = "$_expected_local" ]; then
  _ok "T7: resolver returned workspace-local stub: $_resolved_local"
else
  _fail "T7: expected '$_expected_local', got '$_resolved_local'"
fi

# ── T8: resolver skips incompatible PATH binary, returns compatible ──
echo ""
echo "▶ T8  resolve_miaco_bin skips incompatible PATH binary; picks compatible"
_fake_bin_dir="$(dirname "$INCOMPATIBLE_BIN")"
_resolved_compat=$(
  unset MIADI_MIACO_BIN
  unset WORKSPACE_PATH
  # Put fake-incompatible in PATH — resolver must probe past it
  export PATH="${_fake_bin_dir}:/usr/bin:/bin"
  source "$RESOLVER" 2>/dev/null || true
  resolve_miaco_bin 2>/dev/null || echo ""
)
if [ "$_resolved_compat" = "$INCOMPATIBLE_BIN" ]; then
  _fail "T8: resolver still chose incompatible fake binary — fix not effective"
elif [ -z "$_resolved_compat" ]; then
  _fail "T8: resolver returned empty — no compatible binary found (NVM scan may have failed)"
else
  # Confirm the returned binary actually passes the compat probe
  (
    source "$RESOLVER" 2>/dev/null || true
    _probe_miaco_compat "$_resolved_compat" 2>/dev/null
  )
  if [ $? -eq 0 ]; then
    _ok "T8: resolver skipped incompatible binary and returned compatible: $_resolved_compat"
  else
    _fail "T8: resolver returned '$_resolved_compat' but it fails compat probe"
  fi
fi

# ── T9: MIADI_MIACO_BIN override still honoured (no regression) ─────
echo ""
echo "▶ T9  MIADI_MIACO_BIN explicit override is honoured without probing"
_override_bin="/usr/bin/env"  # something executable but not miaco — override must be trusted as-is
_resolved_override=$(
  export MIADI_MIACO_BIN="$_override_bin"
  source "$RESOLVER" 2>/dev/null || true
  resolve_miaco_bin 2>/dev/null || echo ""
)
if [ "$_resolved_override" = "$_override_bin" ]; then
  _ok "T9: MIADI_MIACO_BIN='$_override_bin' returned unchanged (override respected)"
else
  _fail "T9: expected '$_override_bin', got '$_resolved_override' — override regression"
fi

# ── Summary ──────────────────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════════════════"
echo "  Results: $PASS passed, $FAIL failed"
echo "══════════════════════════════════════════════════════════════"

[ "$FAIL" -gt 0 ] && exit 1
exit 0
