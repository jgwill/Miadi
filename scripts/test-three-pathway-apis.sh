#!/bin/bash

# Test script for Three-Pathway Agent System APIs
set -e

API_BASE="http://localhost:3333"
CONTENT_TYPE="Content-Type: application/json"

echo "🔧 Testing Three-Pathway Agent System APIs..."

# Test 1: Start a session
echo "1. Testing session start..."
SESSION_RESPONSE=$(curl -s -X POST "$API_BASE/api/session/start" \
  -H "$CONTENT_TYPE" \
  -d '{
    "persona": "mia-recursive-architect",
    "mode": "desktop",
    "userId": "test-user"
  }')

echo "Session start response: $SESSION_RESPONSE"

# Extract session ID
SESSION_ID=$(echo "$SESSION_RESPONSE" | jq -r '.session.id // empty')
if [ -z "$SESSION_ID" ]; then
  echo "❌ Failed to start session"
  exit 1
fi
echo "✅ Session started with ID: $SESSION_ID"

# Test 2: Get current session
echo "2. Testing get current session..."
CURRENT_RESPONSE=$(curl -s -X GET "$API_BASE/api/session/current?sessionId=$SESSION_ID")
echo "Current session response: $CURRENT_RESPONSE"

# Test 3: Switch mode
echo "3. Testing mode switch..."
SWITCH_MODE_RESPONSE=$(curl -s -X PUT "$API_BASE/api/session/switch-mode" \
  -H "$CONTENT_TYPE" \
  -d '{
    "sessionId": "'$SESSION_ID'",
    "newMode": "walking"
  }')
echo "Mode switch response: $SWITCH_MODE_RESPONSE"

# Test 4: Switch persona
echo "4. Testing persona switch..."
SWITCH_PERSONA_RESPONSE=$(curl -s -X PUT "$API_BASE/api/session/switch-persona" \
  -H "$CONTENT_TYPE" \
  -d '{
    "sessionId": "'$SESSION_ID'",
    "newPersona": "miette-sprite",
    "preserveMode": false
  }')
echo "Persona switch response: $SWITCH_PERSONA_RESPONSE"

# Test 5: Capability resolution
echo "5. Testing capability resolution..."
CAPABILITIES_RESPONSE=$(curl -s -X POST "$API_BASE/api/capabilities/resolve" \
  -H "$CONTENT_TYPE" \
  -d '{
    "persona": "mia-recursive-architect",
    "mode": "desktop",
    "context": [
      {"name": "screen", "type": "device", "value": "large"}
    ]
  }')
echo "Capabilities response: $CAPABILITIES_RESPONSE"

# Test 6: Cue detection
echo "6. Testing cue detection..."
CUES_RESPONSE=$(curl -s -X POST "$API_BASE/api/cues/detect" \
  -H "$CONTENT_TYPE" \
  -d '{
    "text": "I am going for a walk now"
  }')
echo "Cues response: $CUES_RESPONSE"

# Test 7: End session
echo "7. Testing session end..."
END_RESPONSE=$(curl -s -X DELETE "$API_BASE/api/session/end?sessionId=$SESSION_ID")
echo "Session end response: $END_RESPONSE"

echo "🎉 All API tests completed!" 