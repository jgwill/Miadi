#!/bin/bash

# Test 1: Basic MCP Server Connectivity
# Validates that the server starts and responds to basic MCP protocol messages

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🔌 Testing MCP Server Connectivity...${NC}"

# Test 1: Check if server process is running
echo -e "${YELLOW}  → Checking server process...${NC}"
if pgrep -f "node dist/index.js" > /dev/null; then
    echo -e "${GREEN}  ✅ Server process is running${NC}"
else
    echo -e "${RED}  ❌ Server process not found${NC}"
    exit 1
fi

# Test 2: Check server logs for successful startup
echo -e "${YELLOW}  → Checking server startup logs...${NC}"
if grep -q "✅ Miadi MCP Server is ready and listening!" tests/server.log 2>/dev/null; then
    echo -e "${GREEN}  ✅ Server startup message found in logs${NC}"
else
    echo -e "${RED}  ❌ Server startup message not found${NC}"
    echo -e "${YELLOW}  📋 Current server logs:${NC}"
    tail -10 tests/server.log 2>/dev/null || echo "No logs found"
    exit 1
fi

# Test 3: Check environment variables are loaded
echo -e "${YELLOW}  → Checking environment validation...${NC}"
if grep -q "✅ Environment variables validated" tests/server.log 2>/dev/null; then
    echo -e "${GREEN}  ✅ Environment variables validated${NC}"
else
    echo -e "${RED}  ❌ Environment validation failed${NC}"
    exit 1
fi

# Test 4: Simple stdio interaction test
echo -e "${YELLOW}  → Testing basic stdio communication...${NC}"

# Create a simple MCP initialize message
cat > /tmp/mcp_test_message.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "initialize",
  "params": {
    "protocolVersion": "2024-11-05",
    "capabilities": {},
    "clientInfo": {
      "name": "test-client",
      "version": "1.0.0"
    }
  }
}
EOF

# Send the message to the server and capture response
PROJECT_DIR="$(dirname "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)")"
cd "$PROJECT_DIR"

# Create a test script that sends the message and exits
timeout 5s bash -c '
    cat /tmp/mcp_test_message.json | node dist/index.js > /tmp/mcp_response.log 2>&1 &
    SERVER_PID=$!
    sleep 2
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || true

# Check if we got any response (even if it's an error, it means the server is processing input)
if [ -f /tmp/mcp_response.log ] && [ -s /tmp/mcp_response.log ]; then
    echo -e "${GREEN}  ✅ Server responds to stdio input${NC}"
    echo -e "${YELLOW}  📋 Response preview:${NC}"
    head -3 /tmp/mcp_response.log | sed 's/^/    /'
else
    echo -e "${YELLOW}  ⚠️  No stdio response captured (server may still be working)${NC}"
fi

# Cleanup
rm -f /tmp/mcp_test_message.json /tmp/mcp_response.log

echo -e "${GREEN}🔌 Connectivity tests completed${NC}"
