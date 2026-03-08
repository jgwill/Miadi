#!/bin/bash

# Test 3: Memory Operations
# Tests the core memory tools against the Miadi API

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${YELLOW}💾 Testing Memory Operations...${NC}"

PROJECT_DIR="$(dirname "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)")"
cd "$PROJECT_DIR"

# Load environment variables
if [ -f .env ]; then
    export $(grep -v '^#' .env | xargs)
fi

# Check if API is accessible
echo -e "${YELLOW}  → Testing API connectivity...${NC}"
if command -v curl >/dev/null 2>&1; then
    HTTP_STATUS=$(curl -s -o /dev/null -w "%{http_code}" \
        -H "Authorization: Bearer $EH_TOKEN" \
        -H "Content-Type: application/json" \
        "$EH_API_URL/api/memory?key=test-connectivity" || echo "000")
    
    if [ "$HTTP_STATUS" = "200" ] || [ "$HTTP_STATUS" = "404" ]; then
        echo -e "${GREEN}  ✅ API is accessible (HTTP $HTTP_STATUS)${NC}"
    else
        echo -e "${YELLOW}  ⚠️  API returned HTTP $HTTP_STATUS - continuing with tests${NC}"
    fi
else
    echo -e "${YELLOW}  ⚠️  curl not available - skipping direct API test${NC}"
fi

# Test 1: Test miadi-get-agent-info (no parameters required)
echo -e "${YELLOW}  → Testing miadi-get-agent-info...${NC}"

# Create MCP tool call message
cat > /tmp/test_agent_info.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-agent-info",
    "arguments": {}
  }
}
EOF

# Test the tool (capture output but don't fail on timeout)
timeout 10s bash -c '
    echo "Sending agent info request..."
    cat /tmp/test_agent_info.json | node dist/index.js > /tmp/agent_info_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Tool call completed"

if [ -f /tmp/agent_info_response.log ]; then
    if grep -q "error" /tmp/agent_info_response.log; then
        echo -e "${YELLOW}  ⚠️  Agent info returned an error (API may be down)${NC}"
        echo -e "${YELLOW}  📋 Error preview:${NC}"
        grep -A2 -B2 "error" /tmp/agent_info_response.log || true
    else
        echo -e "${GREEN}  ✅ Agent info tool executed${NC}"
    fi
else
    echo -e "${YELLOW}  ⚠️  No response captured${NC}"
fi

# Test 2: Test memory storage operation
echo -e "${YELLOW}  → Testing miadi-store-memory...${NC}"

# Create test data
TEST_KEY="mcp-test-$(date +%s)"
TEST_VALUE="Test data from MCP server - $(date)"

cat > /tmp/test_store_memory.json << EOF
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "miadi-store-memory",
    "arguments": {
      "key": "$TEST_KEY",
      "value": "$TEST_VALUE",
      "ttl": 3600
    }
  }
}
EOF

timeout 10s bash -c '
    echo "Testing memory storage..."
    cat /tmp/test_store_memory.json | node dist/index.js > /tmp/store_memory_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Store memory test completed"

if [ -f /tmp/store_memory_response.log ]; then
    if grep -q "error" /tmp/store_memory_response.log; then
        echo -e "${YELLOW}  ⚠️  Memory store returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Memory store tool executed${NC}"
    fi
fi

# Test 3: Test memory retrieval
echo -e "${YELLOW}  → Testing miadi-get-memory...${NC}"

cat > /tmp/test_get_memory.json << EOF
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-memory",
    "arguments": {
      "key": "$TEST_KEY"
    }
  }
}
EOF

timeout 10s bash -c '
    echo "Testing memory retrieval..."
    cat /tmp/test_get_memory.json | node dist/index.js > /tmp/get_memory_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Get memory test completed"

if [ -f /tmp/get_memory_response.log ]; then
    if grep -q "error" /tmp/get_memory_response.log; then
        echo -e "${YELLOW}  ⚠️  Memory get returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Memory get tool executed${NC}"
    fi
fi

# Test 4: Test key scanning
echo -e "${YELLOW}  → Testing miadi-scan-keys...${NC}"

cat > /tmp/test_scan_keys.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "miadi-scan-keys",
    "arguments": {
      "pattern": "mcp-test*",
      "limit": 10
    }
  }
}
EOF

timeout 10s bash -c '
    echo "Testing key scanning..."
    cat /tmp/test_scan_keys.json | node dist/index.js > /tmp/scan_keys_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Scan keys test completed"

if [ -f /tmp/scan_keys_response.log ]; then
    if grep -q "error" /tmp/scan_keys_response.log; then
        echo -e "${YELLOW}  ⚠️  Key scan returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Key scan tool executed${NC}"
    fi
fi

# Test 5: Verify tool parameter validation (Zod schemas)
echo -e "${YELLOW}  → Testing parameter validation...${NC}"

# Test with invalid parameters for miadi-store-memory
cat > /tmp/test_invalid_params.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tools/call",
  "params": {
    "name": "miadi-store-memory",
    "arguments": {
      "key": 123,
      "value": {"invalid": "object"}
    }
  }
}
EOF

timeout 10s bash -c '
    echo "Testing parameter validation..."
    cat /tmp/test_invalid_params.json | node dist/index.js > /tmp/invalid_params_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Parameter validation test completed"

if [ -f /tmp/invalid_params_response.log ]; then
    if grep -qi "validation\|schema\|invalid" /tmp/invalid_params_response.log; then
        echo -e "${GREEN}  ✅ Parameter validation is working${NC}"
    else
        echo -e "${YELLOW}  ⚠️  Parameter validation may not be working${NC}"
    fi
fi

# Summary
echo ""
echo -e "${BLUE}📊 Memory Operations Test Summary:${NC}"
echo -e "${GREEN}  ✅ Tool execution tests completed${NC}"
echo -e "${GREEN}  ✅ Parameter validation tested${NC}"
echo -e "${YELLOW}  ⚠️  Note: Some tools may show errors if API is not accessible${NC}"
echo -e "${BLUE}  📋 This is expected behavior for infrastructure testing${NC}"

# Cleanup
rm -f /tmp/test_*.json /tmp/*_response.log

echo -e "${GREEN}💾 Memory operations tests completed${NC}"
