#!/bin/bash

# Quick Test Script for Miadi MCP Server
# Runs a subset of tests for rapid validation

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${BLUE}🚀 Quick Miadi MCP Server Test${NC}"
echo -e "${BLUE}Running essential validation tests...${NC}"
echo ""

TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$TEST_DIR")"

# Check if we're in the right directory
if [ ! -f "$PROJECT_DIR/package.json" ]; then
    echo -e "${RED}❌ Error: Not in MCP server project directory${NC}"
    exit 1
fi

cd "$PROJECT_DIR"

# Test 1: Build verification
echo -e "${YELLOW}📦 Building MCP server...${NC}"
if npm run build > /dev/null 2>&1; then
    echo -e "${GREEN}✅ Build successful${NC}"
else
    echo -e "${RED}❌ Build failed${NC}"
    exit 1
fi

# Test 2: Environment check
echo -e "${YELLOW}🔧 Checking environment...${NC}"
if [ -f .env ]; then
    if grep -q "EH_TOKEN" .env && grep -q "EH_API_URL" .env; then
        echo -e "${GREEN}✅ Environment variables configured${NC}"
    else
        echo -e "${YELLOW}⚠️  Environment variables may be incomplete${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  No .env file found${NC}"
fi

# Test 3: Server startup test
echo -e "${YELLOW}🚀 Testing server startup...${NC}"
timeout 5s npm start > /tmp/quick_test_startup.log 2>&1 || true

if grep -q "✅ Miadi MCP Server is ready and listening!" /tmp/quick_test_startup.log; then
    echo -e "${GREEN}✅ Server starts successfully${NC}"
else
    echo -e "${RED}❌ Server startup failed${NC}"
    echo -e "${YELLOW}📋 Startup log:${NC}"
    cat /tmp/quick_test_startup.log
    exit 1
fi

# Test 4: Tool registration check
echo -e "${YELLOW}🔍 Checking tool registrations...${NC}"
tool_count=$(grep -c "server.tool" src/index.ts || echo "0")
if [ "$tool_count" -gt 20 ]; then
    echo -e "${GREEN}✅ $tool_count tools registered${NC}"
else
    echo -e "${YELLOW}⚠️  Only $tool_count tools found${NC}"
fi

# Test 5: Basic tool execution test
echo -e "${YELLOW}🧪 Testing basic tool execution...${NC}"

cat > /tmp/quick_test_tool.json << 'EOF'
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

timeout 10s bash -c '
    cat /tmp/quick_test_tool.json | node dist/index.js > /tmp/quick_test_tool_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Tool test completed"

if [ -f /tmp/quick_test_tool_response.log ]; then
    if grep -q "miadi-get-agent-info" /tmp/quick_test_tool_response.log; then
        echo -e "${GREEN}✅ Tool execution working${NC}"
    else
        echo -e "${YELLOW}⚠️  Tool execution may have issues${NC}"
    fi
else
    echo -e "${YELLOW}⚠️  No tool response captured${NC}"
fi

# Cleanup
rm -f /tmp/quick_test_*.log /tmp/quick_test_*.json

echo ""
echo -e "${GREEN}🎉 Quick test completed successfully!${NC}"
echo -e "${BLUE}💡 For comprehensive testing, run: ./tests/run-all-tests.sh${NC}"
echo ""
echo -e "${BLUE}🔧 Next steps:${NC}"
echo -e "${BLUE}  1. Configure Claude Desktop with this MCP server${NC}"
echo -e "${BLUE}  2. Test with MCP Inspector: npx @modelcontextprotocol/inspector npm start${NC}"
echo -e "${BLUE}  3. Run full test suite: ./tests/run-all-tests.sh${NC}"
