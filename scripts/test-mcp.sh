#!/bin/bash
# Test script for MCP endpoint

set -e

BASE_URL="${1:-http://localhost:3335}"
TOKEN="${MCP_AUTH_TOKEN:-test-token}"

echo "🧪 Testing Miadi MCP Endpoint"
echo "   URL: $BASE_URL/api/mcp"
echo ""

# Test 1: Health check (no auth)
echo "1️⃣  Health Check (no auth required)..."
HEALTH=$(curl -s "$BASE_URL/api/mcp?health=true")
if echo "$HEALTH" | grep -q "healthy"; then
    echo "   ✅ Health check passed"
else
    echo "   ❌ Health check failed"
    echo "   Response: $HEALTH"
    exit 1
fi

echo ""

# Test 2: Initialize (with auth)
echo "2️⃣  Initialize Session..."
INIT=$(curl -s -X POST "$BASE_URL/api/mcp" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d '{
        "jsonrpc": "2.0",
        "method": "initialize",
        "params": {"capabilities": {}},
        "id": 1
    }')

if echo "$INIT" | grep -q "protocolVersion"; then
    echo "   ✅ Initialize succeeded"
    SESSION_ID=$(echo "$INIT" | grep -o '"Mcp-Session-Id":"[^"]*"' | cut -d'"' -f4 || echo "")
    if [ -n "$SESSION_ID" ]; then
        echo "   📝 Session ID: $SESSION_ID"
    fi
else
    echo "   ❌ Initialize failed"
    echo "   Response: $INIT"
fi

echo ""

# Test 3: List tools
echo "3️⃣  List Tools..."
TOOLS=$(curl -s -X POST "$BASE_URL/api/mcp" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d '{
        "jsonrpc": "2.0",
        "method": "tools/list",
        "params": {},
        "id": 2
    }')

TOOL_COUNT=$(echo "$TOOLS" | grep -o '"name"' | wc -l | tr -d ' ')
if [ "$TOOL_COUNT" -gt 0 ]; then
    echo "   ✅ Found $TOOL_COUNT tools"
    echo "$TOOLS" | grep -o '"name":"[^"]*"' | cut -d'"' -f4 | sed 's/^/      - /'
else
    echo "   ⚠️  No tools found"
fi

echo ""

# Test 4: Call a tool
echo "4️⃣  Call Tool (scanKeys)..."
RESULT=$(curl -s -X POST "$BASE_URL/api/mcp" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $TOKEN" \
    -d '{
        "jsonrpc": "2.0",
        "method": "tools/call",
        "params": {
            "name": "scanKeys",
            "arguments": {"pattern": "*", "limit": 5}
        },
        "id": 3
    }')

if echo "$RESULT" | grep -q "result"; then
    echo "   ✅ Tool call succeeded"
else
    echo "   ⚠️  Tool call response: $(echo $RESULT | cut -c1-100)..."
fi

echo ""
echo "✨ Tests complete!"
echo ""
echo "For Claude.ai configuration, use:"
echo "   URL: $BASE_URL/api/mcp"
echo "   Token: Bearer $TOKEN"
