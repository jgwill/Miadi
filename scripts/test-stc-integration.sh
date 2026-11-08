#!/bin/bash
# test-stc-integration.sh
# Integration tests for STC Bot Workspace System
# Tests API endpoints and file operations

# Don't exit on error - we want to run all tests
# set -e

API_BASE="http://localhost:3335"
TEST_RESULTS=()
PASSED=0
FAILED=0

# Colors
GREEN='\033[0;32m'
RED='\033[0;31m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 STC Bot Integration Tests"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""

# Test function
test_api() {
  local name="$1"
  local method="$2"
  local endpoint="$3"
  local data="$4"
  local expected_field="$5"
  
  echo -n "Testing: $name... "
  
  if [ "$method" = "GET" ]; then
    RESPONSE=$(curl -s "$API_BASE$endpoint")
  else
    RESPONSE=$(curl -s -X "$method" "$API_BASE$endpoint" \
      -H "Content-Type: application/json" \
      -d "$data")
  fi
  
  # Check if expected field exists and has a value
  RESULT=$(echo "$RESPONSE" | jq -r ".$expected_field // \"null\"")
  
  if [ "$RESULT" != "null" ] && [ -n "$RESULT" ]; then
    echo -e "${GREEN}PASSED${NC}"
    ((PASSED++))
    TEST_RESULTS+=("✅ $name")
  else
    echo -e "${RED}FAILED${NC}"
    echo "   Response: $RESPONSE"
    ((FAILED++))
    TEST_RESULTS+=("❌ $name")
  fi
}

# Test 1: List workspaces
test_api "List workspaces" "GET" "/api/stc/workspaces" "" "success"

# Test 2: Resolve specific workspace
test_api "Resolve jgwill/jgtsrc" "GET" "/api/stc/workspaces?repository=jgwill/jgtsrc" "" "workspace.localPath"

# Test 3: Auto-clone fallback
test_api "Auto-clone fallback" "GET" "/api/stc/workspaces?repository=test/unknown-repo" "" "workspace.id"

# Test 4: Get STC files status
test_api "Get STC files" "GET" "/api/stc/files/jgwill/jgtsrc" "" "success"

# Test 5: Get specific STC file
test_api "Get STCGOAL.md" "GET" "/api/stc/files/jgwill/jgtsrc/STCGOAL.md" "" "exists"

# Test 6: Create/Update STC file
test_api "Write STCISSUE.md" "POST" "/api/stc/files/jgwill/jgtsrc/STCISSUE.md" \
  '{"content": "# STC Issues\n\n## Test Issue\n\nTest issue created by integration test.\n\n### Status: open\n"}' \
  "success"

# Test 7: Verify file was written
echo -n "Testing: Verify file on disk... "
if [ -f "/b/trading/STCISSUE.md" ]; then
  if grep -q "Test Issue" /b/trading/STCISSUE.md; then
    echo -e "${GREEN}PASSED${NC}"
    ((PASSED++))
    TEST_RESULTS+=("✅ Verify file on disk")
  else
    echo -e "${RED}FAILED - content mismatch${NC}"
    ((FAILED++))
    TEST_RESULTS+=("❌ Verify file on disk")
  fi
else
  echo -e "${RED}FAILED - file not found${NC}"
  ((FAILED++))
  TEST_RESULTS+=("❌ Verify file on disk")
fi

# Test 8: Create beat (narrative bridge)
test_api "Create narrative beat" "POST" "/api/narrative-bridge/create-beat" \
  '{"event_id": "test_123", "analysis": {"engineer": {"intent": "test", "confidence": 0.8, "suggested_flows": [], "context": {}}, "ceremony": {"intent": "test", "confidence": 0.8, "suggested_flows": [], "context": {}}, "story_engine": {"intent": "test_event", "confidence": 0.9, "suggested_flows": [], "context": {"act": 1, "phase": "test"}}, "lead_perspective": "engineer", "coherence_score": 0.85}, "raw_payload": {"test": true}}' \
  "beat_id"

# Summary
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📊 Test Results Summary"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
for result in "${TEST_RESULTS[@]}"; do
  echo "  $result"
done
echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo -e "Total: ${GREEN}$PASSED passed${NC}, ${RED}$FAILED failed${NC}"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Exit with appropriate code
if [ $FAILED -gt 0 ]; then
  exit 1
else
  exit 0
fi
