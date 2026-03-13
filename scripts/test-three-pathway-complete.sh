#!/bin/bash

# Three-Pathway Agent System Complete Test Script
# Tests session management, capability resolution, and cue detection with actual data

set -e

echo "🌀 Three-Pathway Agent System Complete Test"
echo "==========================================="

# Configuration
API_BASE=${API_BASE_URL:-"http://localhost:3334"}
TEMP_DIR="/tmp/three-pathway-test"
mkdir -p $TEMP_DIR

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

log() {
    echo -e "${BLUE}[$(date +'%H:%M:%S')]${NC} $1"
}

success() {
    echo -e "${GREEN}✅ $1${NC}"
}

error() {
    echo -e "${RED}❌ $1${NC}"
}

warning() {
    echo -e "${YELLOW}⚠️  $1${NC}"
}

# Test function
test_api() {
    local description="$1"
    local method="$2"
    local url="$3"
    local data="$4"
    local expected_status="${5:-200}"
    
    log "Testing: $description"
    
    if [ "$method" = "GET" ]; then
        response=$(curl -s -w "\n%{http_code}" "$API_BASE$url")
    else
        response=$(curl -s -w "\n%{http_code}" -X "$method" \
            -H "Content-Type: application/json" \
            -d "$data" \
            "$API_BASE$url")
    fi
    
    # Split response and status code
    status_code=$(echo "$response" | tail -n1)
    body=$(echo "$response" | head -n -1)
    
    # Save response for inspection
    echo "$body" | jq . > "$TEMP_DIR/$(echo $description | tr ' ' '_' | tr '[:upper:]' '[:lower:]').json" 2>/dev/null || echo "$body" > "$TEMP_DIR/$(echo $description | tr ' ' '_' | tr '[:upper:]' '[:lower:]').txt"
    
    if [ "$status_code" -eq "$expected_status" ]; then
        success "$description (Status: $status_code)"
        return 0
    else
        error "$description (Expected: $expected_status, Got: $status_code)"
        echo "Response: $body"
        return 1
    fi
}

echo ""
echo "📋 Available Personas and Modes"
echo "================================"

# Display available personas
echo "🎭 Available Personas:"
echo "- mia-recursive-architect (Mia - Technical Architect)"
echo "- miette-sprite (Miette - Empathetic Guide)"  
echo "- resonova-harmonizer (ResoNova - Story Weaver)"
echo "- seraphine-navigator (Seraphine - Sacred Coordinator)"
echo "- unified-collective (Unified - Combined Perspective)"

echo ""
echo "🎮 Available Modes:"
echo "- walking (Mobile, voice-first)"
echo "- desktop (Full workspace)" 
echo "- meditation (Mindful interaction)"
echo "- dancing (Rhythm & movement)"
echo "- driving (Hands-free vehicle)"
echo "- meeting (Collaborative)"
echo "- coding (Development focused)"

echo ""
echo "🧪 Starting Tests..."
echo "==================="

# Test 1: Create session with Mia in desktop mode
SESSION_DATA='{
    "persona": "mia-recursive-architect",
    "mode": "desktop",
    "userId": "test-user-123"
}'

if test_api "Create session with Mia in desktop mode" "POST" "/api/session/start" "$SESSION_DATA"; then
    SESSION_ID=$(cat "$TEMP_DIR/create_session_with_mia_in_desktop_mode.json" | jq -r '.session.id')
    success "Session created with ID: $SESSION_ID"
else
    error "Failed to create session"
    exit 1
fi

# Test 2: Get current session
test_api "Get current session" "GET" "/api/session/current?sessionId=$SESSION_ID"

# Test 3: Resolve capabilities for this combination
CAPABILITY_DATA='{
    "persona": "mia-recursive-architect",
    "mode": "desktop"
}'

test_api "Resolve capabilities for Mia + desktop" "POST" "/api/capabilities/resolve" "$CAPABILITY_DATA"

# Test 4: Switch to meditation mode
SWITCH_MODE_DATA='{
    "sessionId": "'$SESSION_ID'",
    "newMode": "meditation"
}'

test_api "Switch to meditation mode" "PUT" "/api/session/switch-mode" "$SWITCH_MODE_DATA"

# Test 5: Switch to Miette persona
SWITCH_PERSONA_DATA='{
    "sessionId": "'$SESSION_ID'",
    "newPersona": "miette-sprite"
}'

test_api "Switch to Miette persona" "PUT" "/api/session/switch-persona" "$SWITCH_PERSONA_DATA"

# Test 6: Test cue detection
CUE_DATA='{
    "text": "I need to focus and get some coding done",
    "currentPersona": "miette-sprite",
    "currentMode": "meditation"
}'

test_api "Detect cues for mode switching" "POST" "/api/cues/detect" "$CUE_DATA"

# Test 7: Create another session with different combination
SESSION_DATA_2='{
    "persona": "resonova-harmonizer",
    "mode": "dancing"
}'

if test_api "Create ResoNova dancing session" "POST" "/api/session/start" "$SESSION_DATA_2"; then
    SESSION_ID_2=$(cat "$TEMP_DIR/create_resonova_dancing_session.json" | jq -r '.session.id')
    success "Second session created with ID: $SESSION_ID_2"
fi

# Test 8: Resolve capabilities for ResoNova + dancing
CAPABILITY_DATA_2='{
    "persona": "resonova-harmonizer", 
    "mode": "dancing"
}'

test_api "Resolve capabilities for ResoNova + dancing" "POST" "/api/capabilities/resolve" "$CAPABILITY_DATA_2"

# Test 9: End first session
test_api "End first session" "DELETE" "/api/session/end?sessionId=$SESSION_ID"

# Test 10: Try to get ended session (should fail)
test_api "Try to get ended session" "GET" "/api/session/current?sessionId=$SESSION_ID" "" 404

# Test 11: List all active sessions
test_api "List active sessions" "GET" "/api/session/list"

# Test 12: Test agent info discovery endpoint
test_api "Get agent system information" "GET" "/api/agent-info"

echo ""
echo "📊 Test Results Summary"
echo "======================"

success_count=$(find "$TEMP_DIR" -name "*.json" | wc -l)
total_tests=12

echo "✅ Successful tests: $success_count/$total_tests"
echo "📁 Test artifacts saved in: $TEMP_DIR"

echo ""
echo "🔍 Capability Examples from Tests:"
echo "=================================="

if [ -f "$TEMP_DIR/resolve_capabilities_for_mia_+_desktop.json" ]; then
    echo "🔧 Mia (desktop mode) capabilities:"
    cat "$TEMP_DIR/resolve_capabilities_for_mia_+_desktop.json" | jq -r '.capabilities[].id' | head -5 | sed 's/^/  - /'
fi

if [ -f "$TEMP_DIR/resolve_capabilities_for_resonova_+_dancing.json" ]; then
    echo ""
    echo "🎵 ResoNova (dancing mode) capabilities:"
    cat "$TEMP_DIR/resolve_capabilities_for_resonova_+_dancing.json" | jq -r '.capabilities[].id' | head -5 | sed 's/^/  - /'
fi

echo ""
echo "🎯 Quick Usage Examples:"
echo "========================"
echo "# Start a session with Seraphine in meeting mode:"
echo "curl -X POST $API_BASE/api/session/start \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -d '{\"persona\": \"seraphine-navigator\", \"mode\": \"meeting\"}'"
echo ""
echo "# Switch to coding mode:"
echo "curl -X PUT $API_BASE/api/session/switch-mode \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -d '{\"sessionId\": \"your-session-id\", \"newMode\": \"coding\"}'"
echo ""
echo "# Resolve capabilities for any combination:"
echo "curl -X POST $API_BASE/api/capabilities/resolve \\"
echo "  -H 'Content-Type: application/json' \\"
echo "  -d '{\"persona\": \"unified-collective\", \"mode\": \"desktop\"}'"

echo ""
success "Three-Pathway Agent System test completed!"
