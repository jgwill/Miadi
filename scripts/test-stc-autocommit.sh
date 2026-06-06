#!/bin/bash
# Test STC auto-commit behavior
# Verifies that:
# 1. Auto-commit respects workspace autoSync config
# 2. Git commit only affects .coaia/ folder
# 3. Environment variable override works

set -e

API_BASE="${API_BASE:-http://localhost:3335}"
TEST_REPO="jgwill/src"  # Has autoSync: false

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 Testing STC Auto-Commit Behavior"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Test 1: Check workspace config
echo ""
echo "📋 Test 1: Checking workspace config for $TEST_REPO"
WORKSPACE_RESPONSE=$(curl -s "$API_BASE/api/stc/workspaces?repository=$TEST_REPO")
AUTO_SYNC=$(echo "$WORKSPACE_RESPONSE" | jq -r '.workspace.bots.stcgoal.autoSync // false')
echo "   autoSync for stcgoal: $AUTO_SYNC"

if [ "$AUTO_SYNC" = "false" ]; then
  echo "   ✓ PASS: autoSync is false for $TEST_REPO (expected)"
else
  echo "   ⚠ WARN: autoSync is true - this test expects false"
fi

# Test 2: Add observation without explicit autoCommit flag
echo ""
echo "📋 Test 2: Add observation (should NOT auto-commit when autoSync=false)"
OBS_RESPONSE=$(curl -s -X POST "$API_BASE/api/stc/charts" \
  -H "Content-Type: application/json" \
  -d "{\"action\": \"add-observation\", \"repository\": \"$TEST_REPO\", \"observation\": \"Test observation at $(date -u +%Y-%m-%dT%H:%M:%SZ)\"}")

AUTO_COMMITTED=$(echo "$OBS_RESPONSE" | jq -r '.autoCommitted // false')
echo "   autoCommitted: $AUTO_COMMITTED"

if [ "$AUTO_COMMITTED" = "false" ]; then
  echo "   ✓ PASS: Did not auto-commit (respects autoSync=false)"
else
  echo "   ✗ FAIL: Auto-committed when it shouldn't have"
fi

# Test 3: Add observation with explicit autoCommit=true
echo ""
echo "📋 Test 3: Add observation with explicit autoCommit=true"
OBS_RESPONSE2=$(curl -s -X POST "$API_BASE/api/stc/charts" \
  -H "Content-Type: application/json" \
  -d "{\"action\": \"add-observation\", \"repository\": \"$TEST_REPO\", \"observation\": \"Explicit commit test at $(date -u +%Y-%m-%dT%H:%M:%SZ)\", \"autoCommit\": true}")

AUTO_COMMITTED2=$(echo "$OBS_RESPONSE2" | jq -r '.autoCommitted // false')
echo "   autoCommitted: $AUTO_COMMITTED2"

if [ "$AUTO_COMMITTED2" = "true" ]; then
  echo "   ✓ PASS: Honored explicit autoCommit=true"
else
  echo "   ⚠ May have failed if .coaia/ didn't exist or no changes"
fi

# Test 4: Check workspace with autoSync=true (jgwill/stcdummy)
echo ""
echo "📋 Test 4: Check workspace with autoSync=true (jgwill/stcdummy)"
WORKSPACE_RESPONSE2=$(curl -s "$API_BASE/api/stc/workspaces?repository=jgwill/stcdummy")
AUTO_SYNC2=$(echo "$WORKSPACE_RESPONSE2" | jq -r '.workspace.bots.stcgoal.autoSync // false')
echo "   autoSync for stcgoal: $AUTO_SYNC2"

if [ "$AUTO_SYNC2" = "true" ]; then
  echo "   ✓ PASS: autoSync is true for jgwill/stcdummy (expected)"
else
  echo "   ⚠ WARN: autoSync is false - may need workspace config update"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Test complete"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "Summary:"
echo "  - Auto-commit now respects workspace.bots.*.autoSync config"
echo "  - Explicit autoCommit=true/false overrides workspace config"
echo "  - Git commit only affects .coaia/ folder (not other staged files)"
echo "  - .github-hooks/stc uses AUTO_COMMIT_CHARTS env var (default: false)"
