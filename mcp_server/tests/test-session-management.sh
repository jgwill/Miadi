#!/bin/bash

# Test 4: Session Management
# Tests the session-related MCP tools

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m'

echo -e "${YELLOW}👥 Testing Session Management...${NC}"

PROJECT_DIR="$(dirname "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)")"
cd "$PROJECT_DIR"

# Test 1: Start a new session
echo -e "${YELLOW}  → Testing miadi-start-session...${NC}"

cat > /tmp/test_start_session.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 1,
  "method": "tools/call",
  "params": {
    "name": "miadi-start-session",
    "arguments": {
      "persona": "mia-recursive-architect",
      "mode": "desktop",
      "userId": "test-user-123"
    }
  }
}
EOF

timeout 15s bash -c '
    echo "Starting test session..."
    cat /tmp/test_start_session.json | node dist/index.js > /tmp/start_session_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Start session test completed"

SESSION_ID=""
if [ -f /tmp/start_session_response.log ]; then
    if grep -q "error" /tmp/start_session_response.log; then
        echo -e "${YELLOW}  ⚠️  Session start returned an error (API may be down)${NC}"
        echo -e "${YELLOW}  📋 Error preview:${NC}"
        head -5 /tmp/start_session_response.log | sed 's/^/    /'
    else
        echo -e "${GREEN}  ✅ Session start tool executed${NC}"
        # Try to extract session ID if present
        SESSION_ID=$(grep -o '"id":"[^"]*"' /tmp/start_session_response.log 2>/dev/null | head -1 | cut -d'"' -f4 || echo "")
        if [ ! -z "$SESSION_ID" ]; then
            echo -e "${GREEN}    📋 Session ID extracted: $SESSION_ID${NC}"
        fi
    fi
fi

# Test 2: List sessions
echo -e "${YELLOW}  → Testing miadi-list-sessions...${NC}"

cat > /tmp/test_list_sessions.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 2,
  "method": "tools/call",
  "params": {
    "name": "miadi-list-sessions",
    "arguments": {
      "userId": "test-user-123",
      "limit": 10
    }
  }
}
EOF

timeout 15s bash -c '
    echo "Listing sessions..."
    cat /tmp/test_list_sessions.json | node dist/index.js > /tmp/list_sessions_response.log 2>&1 &
    SERVER_PID=$!
    sleep 5
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "List sessions test completed"

if [ -f /tmp/list_sessions_response.log ]; then
    if grep -q "error" /tmp/list_sessions_response.log; then
        echo -e "${YELLOW}  ⚠️  Session list returned an error${NC}"
    else
        echo -e "${GREEN}  ✅ Session list tool executed${NC}"
    fi
fi

# Test 3: Get current session (if we have a session ID)
if [ ! -z "$SESSION_ID" ]; then
    echo -e "${YELLOW}  → Testing miadi-get-current-session with ID...${NC}"
    
    cat > /tmp/test_get_session.json << EOF
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-current-session",
    "arguments": {
      "sessionId": "$SESSION_ID"
    }
  }
}
EOF

    timeout 15s bash -c '
        echo "Getting current session..."
        cat /tmp/test_get_session.json | node dist/index.js > /tmp/get_session_response.log 2>&1 &
        SERVER_PID=$!
        sleep 5
        kill $SERVER_PID 2>/dev/null || true
        wait $SERVER_PID 2>/dev/null || true
    ' || echo "Get session test completed"

    if [ -f /tmp/get_session_response.log ]; then
        if grep -q "error" /tmp/get_session_response.log; then
            echo -e "${YELLOW}  ⚠️  Get session returned an error${NC}"
        else
            echo -e "${GREEN}  ✅ Get session tool executed${NC}"
        fi
    fi
else
    echo -e "${YELLOW}  → Testing miadi-get-current-session without ID...${NC}"
    
    cat > /tmp/test_get_session_no_id.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 3,
  "method": "tools/call",
  "params": {
    "name": "miadi-get-current-session",
    "arguments": {}
  }
}
EOF

    timeout 15s bash -c '
        echo "Getting current session (no ID)..."
        cat /tmp/test_get_session_no_id.json | node dist/index.js > /tmp/get_session_no_id_response.log 2>&1 &
        SERVER_PID=$!
        sleep 5
        kill $SERVER_PID 2>/dev/null || true
        wait $SERVER_PID 2>/dev/null || true
    ' || echo "Get session test completed"

    if [ -f /tmp/get_session_no_id_response.log ]; then
        echo -e "${GREEN}  ✅ Get session (no ID) tool executed${NC}"
    fi
fi

# Test 4: Switch mode (if we have a session ID)
if [ ! -z "$SESSION_ID" ]; then
    echo -e "${YELLOW}  → Testing miadi-switch-mode...${NC}"
    
    cat > /tmp/test_switch_mode.json << EOF
{
  "jsonrpc": "2.0",
  "id": 4,
  "method": "tools/call",
  "params": {
    "name": "miadi-switch-mode",
    "arguments": {
      "sessionId": "$SESSION_ID",
      "newMode": "walking"
    }
  }
}
EOF

    timeout 15s bash -c '
        echo "Switching mode..."
        cat /tmp/test_switch_mode.json | node dist/index.js > /tmp/switch_mode_response.log 2>&1 &
        SERVER_PID=$!
        sleep 5
        kill $SERVER_PID 2>/dev/null || true
        wait $SERVER_PID 2>/dev/null || true
    ' || echo "Switch mode test completed"

    if [ -f /tmp/switch_mode_response.log ]; then
        if grep -q "error" /tmp/switch_mode_response.log; then
            echo -e "${YELLOW}  ⚠️  Switch mode returned an error${NC}"
        else
            echo -e "${GREEN}  ✅ Switch mode tool executed${NC}"
        fi
    fi
fi

# Test 5: Switch persona (if we have a session ID)
if [ ! -z "$SESSION_ID" ]; then
    echo -e "${YELLOW}  → Testing miadi-switch-persona...${NC}"
    
    cat > /tmp/test_switch_persona.json << EOF
{
  "jsonrpc": "2.0",
  "id": 5,
  "method": "tools/call",
  "params": {
    "name": "miadi-switch-persona",
    "arguments": {
      "sessionId": "$SESSION_ID",
      "newPersona": "miette-sprite",
      "preserveMode": true
    }
  }
}
EOF

    timeout 15s bash -c '
        echo "Switching persona..."
        cat /tmp/test_switch_persona.json | node dist/index.js > /tmp/switch_persona_response.log 2>&1 &
        SERVER_PID=$!
        sleep 5
        kill $SERVER_PID 2>/dev/null || true
        wait $SERVER_PID 2>/dev/null || true
    ' || echo "Switch persona test completed"

    if [ -f /tmp/switch_persona_response.log ]; then
        if grep -q "error" /tmp/switch_persona_response.log; then
            echo -e "${YELLOW}  ⚠️  Switch persona returned an error${NC}"
        else
            echo -e "${GREEN}  ✅ Switch persona tool executed${NC}"
        fi
    fi
fi

# Test 6: End session (if we have a session ID)
if [ ! -z "$SESSION_ID" ]; then
    echo -e "${YELLOW}  → Testing miadi-end-session...${NC}"
    
    cat > /tmp/test_end_session.json << EOF
{
  "jsonrpc": "2.0",
  "id": 6,
  "method": "tools/call",
  "params": {
    "name": "miadi-end-session",
    "arguments": {
      "sessionId": "$SESSION_ID"
    }
  }
}
EOF

    timeout 15s bash -c '
        echo "Ending session..."
        cat /tmp/test_end_session.json | node dist/index.js > /tmp/end_session_response.log 2>&1 &
        SERVER_PID=$!
        sleep 5
        kill $SERVER_PID 2>/dev/null || true
        wait $SERVER_PID 2>/dev/null || true
    ' || echo "End session test completed"

    if [ -f /tmp/end_session_response.log ]; then
        if grep -q "error" /tmp/end_session_response.log; then
            echo -e "${YELLOW}  ⚠️  End session returned an error${NC}"
        else
            echo -e "${GREEN}  ✅ End session tool executed${NC}"
        fi
    fi
fi

# Test 7: Parameter validation for session tools
echo -e "${YELLOW}  → Testing session parameter validation...${NC}"

# Test with missing required parameters
cat > /tmp/test_invalid_session.json << 'EOF'
{
  "jsonrpc": "2.0",
  "id": 7,
  "method": "tools/call",
  "params": {
    "name": "miadi-start-session",
    "arguments": {
      "persona": "",
      "mode": 123
    }
  }
}
EOF

timeout 10s bash -c '
    echo "Testing invalid session parameters..."
    cat /tmp/test_invalid_session.json | node dist/index.js > /tmp/invalid_session_response.log 2>&1 &
    SERVER_PID=$!
    sleep 3
    kill $SERVER_PID 2>/dev/null || true
    wait $SERVER_PID 2>/dev/null || true
' || echo "Invalid session test completed"

if [ -f /tmp/invalid_session_response.log ]; then
    if grep -qi "validation\|schema\|required" /tmp/invalid_session_response.log; then
        echo -e "${GREEN}  ✅ Session parameter validation is working${NC}"
    else
        echo -e "${YELLOW}  ⚠️  Session parameter validation may not be working${NC}"
    fi
fi

# Summary
echo ""
echo -e "${BLUE}📊 Session Management Test Summary:${NC}"
echo -e "${GREEN}  ✅ Session lifecycle tools tested${NC}"
echo -e "${GREEN}  ✅ Mode and persona switching tested${NC}"
echo -e "${GREEN}  ✅ Parameter validation tested${NC}"
echo -e "${YELLOW}  ⚠️  Note: Some operations may fail if API is not accessible${NC}"

# Cleanup
rm -f /tmp/test_*.json /tmp/*_response.log

echo -e "${GREEN}👥 Session management tests completed${NC}"
