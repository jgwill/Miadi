#!/usr/bin/env bash
# test_engine_bin_resolution.sh
# RED→GREEN shell-level test that demonstrates:
#   1. bare "codex" fails when nvm PATH is stripped (RED)
#   2. MIA_CODE_CLAUDE_BIN + resolve_engine_bin.sh makes it pass (GREEN after fix)
#
# Run: bash .github-hooks/tests/test_engine_bin_resolution.sh
# Exit 0 = all assertions passed.

set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
HANDLER_DIR="$(dirname "$SCRIPT_DIR")/handlers"
PASS=0
FAIL=0

_ok() {  echo "  ✅ $1"; PASS=$((PASS+1)); }
_fail() { echo "  ❌ $1"; FAIL=$((FAIL+1)); }

echo "══════════════════════════════════════════════════"
echo "  Engine Binary Resolution Tests"
echo "══════════════════════════════════════════════════"

# ─── TEST 1: bare binary names fail in restricted PATH ─────────────────────
echo ""
echo "▶ T1: bare 'codex' spawn fails in restricted PATH (should fail)"
if (
  export PATH="/usr/bin:/bin"
  ! command -v codex >/dev/null 2>&1
); then
  _ok "codex not found in restricted PATH (confirms the root cause)"
else
  _fail "codex unexpectedly found in restricted PATH — binary resolution test is inconclusive"
fi

echo ""
echo "▶ T2: bare 'copilot' not found in restricted PATH (should fail)"
if (
  export PATH="/usr/bin:/bin"
  ! command -v copilot >/dev/null 2>&1
); then
  _ok "copilot not found in restricted PATH (confirms the root cause)"
else
  _fail "copilot unexpectedly found in restricted PATH — binary resolution test is inconclusive"
fi

# ─── TEST 3: resolve_engine_bin.sh exists ──────────────────────────────────
echo ""
echo "▶ T3: resolve_engine_bin.sh exists in handlers/"
if [ -f "$HANDLER_DIR/resolve_engine_bin.sh" ]; then
  _ok "resolve_engine_bin.sh exists"
else
  _fail "resolve_engine_bin.sh MISSING — this is what the fix must create"
fi

# ─── TEST 4: resolve_engine_bin function works ─────────────────────────────
echo ""
echo "▶ T4: resolve_engine_bin provides absolute paths for claude"
if [ -f "$HANDLER_DIR/resolve_engine_bin.sh" ]; then
  # shellcheck source=/dev/null
  source "$HANDLER_DIR/resolve_engine_bin.sh"
  if declare -f resolve_engine_bin >/dev/null 2>&1; then
    CLAUDE_BIN=$(resolve_engine_bin claude 2>/dev/null || echo "")
    if [ -n "$CLAUDE_BIN" ] && [[ "$CLAUDE_BIN" = /* ]]; then
      _ok "resolve_engine_bin claude → $CLAUDE_BIN"
    else
      _fail "resolve_engine_bin claude returned: '${CLAUDE_BIN}' (expected absolute path)"
    fi
  else
    _fail "resolve_engine_bin function not defined in resolve_engine_bin.sh"
  fi
else
  _fail "resolve_engine_bin.sh missing — skipping T4"
fi

# ─── TEST 5: resolve_engine_bin for copilot ───────────────────────────────
echo ""
echo "▶ T5: resolve_engine_bin provides absolute paths for copilot"
if [ -f "$HANDLER_DIR/resolve_engine_bin.sh" ]; then
  source "$HANDLER_DIR/resolve_engine_bin.sh" 2>/dev/null || true
  if declare -f resolve_engine_bin >/dev/null 2>&1; then
    COPILOT_BIN=$(resolve_engine_bin copilot 2>/dev/null || echo "")
    if [ -n "$COPILOT_BIN" ] && [[ "$COPILOT_BIN" = /* ]]; then
      _ok "resolve_engine_bin copilot → $COPILOT_BIN"
    else
      _fail "resolve_engine_bin copilot returned: '${COPILOT_BIN}' (expected absolute path)"
    fi
  else
    _fail "resolve_engine_bin function missing — skipping T5"
  fi
else
  _fail "resolve_engine_bin.sh missing — skipping T5"
fi

# ─── TEST 6: MIA_CODE_*_BIN env exports are set after export_engine_bins ──
echo ""
echo "▶ T6: export_engine_bins sets MIA_CODE_CLAUDE_BIN and MIA_CODE_COPILOT_BIN"
if [ -f "$HANDLER_DIR/resolve_engine_bin.sh" ]; then
  source "$HANDLER_DIR/resolve_engine_bin.sh" 2>/dev/null || true
  if declare -f export_engine_bins >/dev/null 2>&1; then
    result=$(
      # shellcheck source=/dev/null
      source "$HANDLER_DIR/resolve_engine_bin.sh"
      export_engine_bins
      echo "CLAUDE=${MIA_CODE_CLAUDE_BIN:-UNSET} COPILOT=${MIA_CODE_COPILOT_BIN:-UNSET}"
    )
    if echo "$result" | grep -q "CLAUDE=/"; then
      _ok "MIA_CODE_CLAUDE_BIN is set to absolute path: $result"
    else
      _fail "MIA_CODE_CLAUDE_BIN not set or not absolute: $result"
    fi
  else
    _fail "export_engine_bins function missing in resolve_engine_bin.sh"
  fi
else
  _fail "resolve_engine_bin.sh missing — skipping T6"
fi

# ─── TEST 7: milestone hook does NOT use --engine codex ───────────────────
echo ""
echo "▶ T7: milestone hook uses claude engine (not codex)"
MILESTONE_HOOK="$(dirname "$SCRIPT_DIR")/milestone"
if [ -f "$MILESTONE_HOOK" ]; then
  if grep -q "\-\-engine codex" "$MILESTONE_HOOK"; then
    _fail "milestone hook still contains '--engine codex' — fix not applied"
  else
    _ok "milestone hook does not use '--engine codex'"
  fi
else
  _fail "milestone hook not found at $MILESTONE_HOOK"
fi

# ─── TEST 8: milestone_issue_handler does NOT use --engine codex ──────────
echo ""
echo "▶ T8: milestone_issue_handler hook uses claude engine (not codex)"
MIH_HOOK="$(dirname "$SCRIPT_DIR")/milestone_issue_handler"
if [ -f "$MIH_HOOK" ]; then
  if grep -q "\-\-engine codex" "$MIH_HOOK"; then
    _fail "milestone_issue_handler still contains '--engine codex' — fix not applied"
  else
    _ok "milestone_issue_handler does not use '--engine codex'"
  fi
else
  _fail "milestone_issue_handler not found at $MIH_HOOK"
fi

# ─── Summary ───────────────────────────────────────────────────────────────
echo ""
echo "══════════════════════════════════════════════════"
echo "  Results: $PASS passed, $FAIL failed"
echo "══════════════════════════════════════════════════"

if [ "$FAIL" -gt 0 ]; then
  exit 1
fi
exit 0
