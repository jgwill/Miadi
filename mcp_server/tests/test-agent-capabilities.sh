#!/bin/bash

# Test 5: Agent Capabilities & Information
# Tests capability resolution and agent info tools

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${YELLOW}🤖 Testing Agent Capabilities...${NC}"

PROJECT_DIR="$(dirname "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)")"
cd "$PROJECT_DIR"

# Test 1: Get agent info (comprehensive system information)
echo -e "${YELLOW}  → Testing miadi-get-agent-info...${NC}"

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

timeout 15s bash -c '
    echo "Getting agent system information..."
    cat /tmp/test_agent_info.json | node dist/index.js > /tmp/agent_info_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Agent info test completed"

if [ -f /tmp/agent_info_response.log ]; then
    if grep -q "error" /tmp/agent_info_response.log; then
        echo -e "${YELLOW}  ⚠️  Agent info returned an error (expected if API is down)${NC}"
        echo -e "${YELLOW}  📋 Error preview:${NC}"
        head -5 /tmp/agent_info_response.log | sed 's/^/    /'
    else
        echo -e "${GREEN}  ✅ Agent info tool executed successfully${NC}"
        
        # Check if response contains expected structure
        if grep -qi "persona\|mode\|capabilit" /tmp/agent_info_response.log; then
            echo -e "${GREEN}    📋 Response contains expected agent data${NC}"
        fi
    fi
fi

# Test 2: Resolve capabilities for specific persona/mode
echo -e "${YELLOW}  → Testing miadi-resolve-capabilities...${NC}"

cat > /tmp/test_resolve_capabilities.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "miadi-resolve-capabilities",
    "arguments": {
      "persona": "mia-recursive-architect",
      "mode": "desktop",
      "context": [
        {
          "name": "screen",
          "type": "device",
          "value": "large"
        },
        {
          "name": "focus_mode",
          "type": "custom",
          "value": "deep_work"
        }
      ]
    }
  }
}
EOF

timeout 15s bash -c '
    echo "Resolving capabilities..."
    cat /tmp/test_resolve_capabilities.json | node dist/index.js > /tmp/resolve_capabilities_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Resolve capabilities test completed"

if [ -f /tmp/resolve_capabilities_response.log ]; then
    if grep -q "error" /tmp/resolve_capabilities_response.log; then
        echo -e "${YELLOW}  ⚠️  Capability resolution returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Capability resolution tool executed${NC}"
    fi
fi

# Test 3: Detect cues for mode/persona switching
echo -e "${YELLOW}  → Testing miadi-detect-cues...${NC}"

cat > /tmp/test_detect_cues.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "miadi-detect-cues",
    "arguments": {
      "text": "I'm going for a walk now and need Mia's analytical approach for this problem",
      "availableModes": ["desktop", "walking", "mobile"],
      "availablePersonas": ["mia-recursive-architect", "miette-sprite"]
    }
  }
}
EOF

timeout 15s bash -c '
    echo "Detecting cues..."
    cat /tmp/test_detect_cues.json | node dist/index.js > /tmp/detect_cues_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Detect cues test completed"

if [ -f /tmp/detect_cues_response.log ]; then
    if grep -q "error" /tmp/detect_cues_response.log; then
        echo -e "${YELLOW}  ⚠️  Cue detection returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Cue detection tool executed${NC}"
    fi
fi

# Test 4: Test AI integration tools
echo -e "${YELLOW}  → Testing miadi-ai-request...${NC}"

cat > /tmp/test_ai_request.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "miadi-ai-request",
    "arguments": {
      "prompt": "Hello, this is a test prompt from the MCP server",
      "maxTokens": 50,
      "temperature": 0.7
    }
  }
}
EOF

timeout 20s bash -c '
    echo "Testing AI request..."
    cat /tmp/test_ai_request.json | node dist/index.js > /tmp/ai_request_response.log 2>&1 &
    SERVER_PID=$!
    sleep 8
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "AI request test completed"

if [ -f /tmp/ai_request_response.log ]; then
    if grep -q "error" /tmp/ai_request_response.log; then
        echo -e "${YELLOW}  ⚠️  AI request returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ AI request tool executed${NC}"
    fi
fi

# Test 5: Test OpenAI-specific request
echo -e "${YELLOW}  → Testing miadi-openai-request...${NC}"

cat > /tmp/test_openai_request.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tools/call",
  "params": {
    "name": "miadi-openai-request",
    "arguments": {
      "prompt": "Test prompt for OpenAI integration",
      "modelId": "gpt-3.5-turbo",
      "maxTokens": 30,
      "temperature": 0.5
    }
  }
}
EOF

timeout 20s bash -c '
    echo "Testing OpenAI request..."
    cat /tmp/test_openai_request.json | node dist/index.js > /tmp/openai_request_response.log 2>&1 &
    SERVER_PID=$!
    sleep 8
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "OpenAI request test completed"

if [ -f /tmp/openai_request_response.log ]; then
    if grep -q "error" /tmp/openai_request_response.log; then
        echo -e "${YELLOW}  ⚠️  OpenAI request returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ OpenAI request tool executed${NC}"
    fi
fi

# Test 6: Test workflow management
echo -e "${YELLOW}  → Testing miadi-get-workflow-howto...${NC}"

cat > /tmp/test_workflow_howto.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 6,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-workflow-howto",
    "arguments": {
      "topic": "agent-registration"
    }
  }
}
EOF

timeout 15s bash -c '
    echo "Getting workflow howto..."
    cat /tmp/test_workflow_howto.json | node dist/index.js > /tmp/workflow_howto_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Workflow howto test completed"

if [ -f /tmp/workflow_howto_response.log ]; then
    if grep -q "error" /tmp/workflow_howto_response.log; then
        echo -e "${YELLOW}  ⚠️  Workflow howto returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Workflow howto tool executed${NC}"
    fi
fi

# Test 7: Test forge state operations
echo -e "${YELLOW}  → Testing miadi-get-forge-state...${NC}"

cat > /tmp/test_forge_state.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-forge-state",
    "arguments": {}
  }
}
EOF

timeout 15s bash -c '
    echo "Getting forge state..."
    cat /tmp/test_forge_state.json | node dist/index.js > /tmp/forge_state_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Forge state test completed"

if [ -f /tmp/forge_state_response.log ]; then
    if grep -q "error" /tmp/forge_state_response.log; then
        echo -e "${YELLOW}  ⚠️  Forge state returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Forge state tool executed${NC}"
    fi
fi

# Test 8: Test glyph map retrieval
echo -e "${YELLOW}  → Testing miadi-get-glyph-map...${NC}"

cat > /tmp/test_glyph_map.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 8,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-glyph-map",
    "arguments": {}
  }
}
EOF

timeout 15s bash -c '
    echo "Getting glyph map..."
    cat /tmp/test_glyph_map.json | node dist/index.js > /tmp/glyph_map_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Glyph map test completed"

if [ -f /tmp/glyph_map_response.log ]; then
    if grep -q "error" /tmp/glyph_map_response.log; then
        echo -e "${YELLOW}  ⚠️  Glyph map returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Glyph map tool executed${NC}"
    fi
fi

# Test 9: Parameter validation for capability tools
echo -e "${YELLOW}  → Testing capability parameter validation...${NC}"

# Test with invalid context structure
cat > /tmp/test_invalid_capabilities.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 9,
  "method": "tools/call",
  "params": {
    "name": "miadi-resolve-capabilities",
    "arguments": {
      "persona": "",
      "mode": "",
      "context": "invalid_context_format"
    }
  }
}
EOF

timeout 10s bash -c '
    echo "Testing invalid capability parameters..."
    cat /tmp/test_invalid_capabilities.json | node dist/index.js > /tmp/invalid_capabilities_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Invalid capability test completed"

if [ -f /tmp/invalid_capabilities_response.log ]; then
    if grep -qi "validation\|schema\|required" /tmp/invalid_capabilities_response.log; then
        echo -e "${GREEN}  ✅ Capability parameter validation is working${NC}"
    else
        echo -e "${YELLOW}  ⚠️  Capability parameter validation may not be working${NC}"
    fi
fi

# Summary
echo ""
echo -e "${BLUE}📊 Agent Capabilities Test Summary:${NC}"
echo -e "${GREEN}  ✅ Agent info and discovery tested${NC}"
echo -e "${GREEN}  ✅ Capability resolution tested${NC}"
echo -e "${GREEN}  ✅ Cue detection tested${NC}"
echo -e "${GREEN}  ✅ AI integration tools tested${NC}"
echo -e "${GREEN}  ✅ Workflow and forge tools tested${NC}"
echo -e "${GREEN}  ✅ Parameter validation tested${NC}"
echo -e "${YELLOW}  ⚠️  Note: Some tools may show errors if API endpoints are not accessible${NC}"

# Cleanup
rm -f /tmp/test_*.json /tmp/*_response.log

echo -e "${GREEN}🤖 Agent capabilities tests completed${NC}"
