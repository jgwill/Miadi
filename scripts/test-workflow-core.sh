#!/bin/bash

# Agent Workflow Core Features Test Suite
# Autonomous testing of all agent workflow functionality

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Test results
TESTS_PASSED=0
TESTS_FAILED=0
TOTAL_TESTS=0

# Load environment variables
load_env() {
    if [[ -f .env.local ]]; then
        echo -e "${BLUE}Loading .env.local${NC}"
        export $(grep -v '^#' .env.local | xargs)
    elif [[ -f .env ]]; then
        echo -e "${BLUE}Loading .env${NC}"
        export $(grep -v '^#' .env | xargs)
    else
        echo -e "${RED}Error: No .env or .env.local file found${NC}"
        exit 1
    fi
}

# Configure API
configure_api() {
    API_BASE_URL="${EH_API_URL}"
    AUTH_TOKEN="${EH_TOKEN}"
    
    if [[ -z "$API_BASE_URL" ]]; then
        echo -e "${RED}Error: EH_API_URL not set in environment${NC}"
        exit 1
    fi
    
    if [[ -z "$AUTH_TOKEN" ]]; then
        echo -e "${RED}Error: EH_TOKEN not set in environment${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}Testing against: $API_BASE_URL${NC}"
}

# Test result tracking
pass_test() {
    ((TESTS_PASSED++))
    ((TOTAL_TESTS++))
    echo -e "   ${GREEN}✓ PASS${NC}: $1"
}

fail_test() {
    ((TESTS_FAILED++))
    ((TOTAL_TESTS++))
    echo -e "   ${RED}✗ FAIL${NC}: $1"
}

# Print test header
print_header() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║              Agent Workflow Core Features Test Suite                ║"
    echo "║                    Autonomous Testing Tool                          ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Test 1: API Connectivity
test_api_connectivity() {
    echo -e "${BLUE}Test 1: API Connectivity${NC}"
    
    # Test basic API connectivity
    response_code=$(curl -s -o /dev/null -w "%{http_code}" "$API_BASE_URL/api/workflow/howto" \
        -H "Authorization: Bearer $AUTH_TOKEN")
    
    if [[ "$response_code" == "200" ]]; then
        pass_test "API endpoint accessible"
    else
        fail_test "API endpoint not accessible (HTTP $response_code)"
    fi
    
    echo
}

# Test 2: HOWTO Endpoint
test_howto_endpoint() {
    echo -e "${BLUE}Test 2: HOWTO Endpoint Functionality${NC}"
    
    # Test HOWTO list endpoint
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/howto")
    
    if echo "$response" | jq -e '.availableTopics' > /dev/null 2>&1; then
        pass_test "HOWTO list endpoint returns valid JSON with topics"
    else
        fail_test "HOWTO list endpoint response invalid"
    fi
    
    # Test specific HOWTO topic
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/howto?topic=github-webhook-setup")
    
    if echo "$response" | jq -e '.topic' > /dev/null 2>&1; then
        pass_test "HOWTO specific topic endpoint returns valid response"
    else
        fail_test "HOWTO specific topic endpoint response invalid"
    fi
    
    echo
}

# Test 3: Agent Registration
test_agent_registration() {
    echo -e "${BLUE}Test 3: Agent Registration System${NC}"
    
    test_agent_id="test-agent-$(date +%s)"
    
    # Test agent registration
    payload="{\"agentId\":\"$test_agent_id\",\"eventTypes\":[\"push\",\"issues\"]}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    if echo "$response" | jq -e '.message' > /dev/null 2>&1; then
        pass_test "Agent registration successful"
    else
        fail_test "Agent registration failed: $response"
    fi
    
    # Store test agent ID for later tests
    echo "$test_agent_id" > /tmp/test_agent_id
    
    echo
}

# Test 4: Agent Event Checking
test_agent_events() {
    echo -e "${BLUE}Test 4: Agent Event Checking${NC}"
    
    if [[ ! -f /tmp/test_agent_id ]]; then
        fail_test "No test agent ID available from previous test"
        echo
        return
    fi
    
    test_agent_id=$(cat /tmp/test_agent_id)
    
    # Test checking agent events
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/agent-notify?agentId=$test_agent_id")
    
    if echo "$response" | jq -e '.events // .message' > /dev/null 2>&1; then
        pass_test "Agent event checking returns valid response"
    else
        fail_test "Agent event checking failed: $response"
    fi
    
    echo
}

# Test 5: Agent Listing
test_agent_listing() {
    echo -e "${BLUE}Test 5: Agent Listing via Scan${NC}"
    
    # Test scanning for registered agents
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/scan?pattern=agent:subscription:*")
    
    if echo "$response" | jq -e '.keys // .count' > /dev/null 2>&1; then
        agent_count=$(echo "$response" | jq -r '.count // 0' 2>/dev/null)
        pass_test "Agent listing successful (found $agent_count agents)"
    else
        fail_test "Agent listing failed: $response"
    fi
    
    echo
}

# Test 6: Workflow Notifications
test_workflow_notifications() {
    echo -e "${BLUE}Test 6: Workflow Notification System${NC}"
    
    # Test sending workflow notification
    payload="{\"workflowRunId\":\"test-workflow-$(date +%s)\",\"eventName\":\"test_event\",\"eventData\":{\"test\":true}}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/notify")
    
    if echo "$response" | jq -e '.message // .success' > /dev/null 2>&1; then
        pass_test "Workflow notification sent successfully"
    else
        fail_test "Workflow notification failed: $response"
    fi
    
    echo
}

# Test 7: Workflow Listing
test_workflow_listing() {
    echo -e "${BLUE}Test 7: Workflow Listing${NC}"
    
    # Test workflow listing
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/list")
    
    if echo "$response" | jq -e '. // .workflows // .message' > /dev/null 2>&1; then
        pass_test "Workflow listing endpoint responds correctly"
    else
        fail_test "Workflow listing failed: $response"
    fi
    
    echo
}

# Test 8: Memory API Integration
test_memory_integration() {
    echo -e "${BLUE}Test 8: Memory API Integration${NC}"
    
    # Test memory access (used by agent system)
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/memory?key=test-key")
    
    response_code=$(curl -s -o /dev/null -w "%{http_code}" \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/memory?key=test-key")
    
    if [[ "$response_code" == "200" || "$response_code" == "404" ]]; then
        pass_test "Memory API accessible for agent data storage"
    else
        fail_test "Memory API not accessible (HTTP $response_code)"
    fi
    
    echo
}

# Test 9: Authentication Security
test_authentication() {
    echo -e "${BLUE}Test 9: Authentication Security${NC}"
    
    # Test without authentication
    response_code=$(curl -s -o /dev/null -w "%{http_code}" \
        "$API_BASE_URL/api/workflow/howto")
    
    if [[ "$response_code" == "401" ]]; then
        pass_test "Endpoints properly protected (require authentication)"
    else
        fail_test "Authentication not properly enforced (HTTP $response_code)"
    fi
    
    # Test with invalid token
    response_code=$(curl -s -o /dev/null -w "%{http_code}" \
        -H "Authorization: Bearer invalid-token" \
        "$API_BASE_URL/api/workflow/howto")
    
    if [[ "$response_code" == "401" ]]; then
        pass_test "Invalid tokens properly rejected"
    else
        fail_test "Invalid tokens not properly rejected (HTTP $response_code)"
    fi
    
    echo
}

# Test 10: Error Handling
test_error_handling() {
    echo -e "${BLUE}Test 10: Error Handling${NC}"
    
    # Test malformed request
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{invalid json}" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    if echo "$response" | jq -e '.error // .message' > /dev/null 2>&1; then
        pass_test "Malformed requests return proper error responses"
    else
        fail_test "Error handling not working properly"
    fi
    
    # Test non-existent endpoint
    response_code=$(curl -s -o /dev/null -w "%{http_code}" \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/nonexistent")
    
    if [[ "$response_code" == "404" ]]; then
        pass_test "Non-existent endpoints return 404"
    else
        fail_test "Non-existent endpoints don't return 404 (HTTP $response_code)"
    fi
    
    echo
}

# Cleanup function
cleanup() {
    echo -e "${BLUE}Cleaning up test data...${NC}"
    
    if [[ -f /tmp/test_agent_id ]]; then
        rm -f /tmp/test_agent_id
    fi
    
    echo -e "${GREEN}Cleanup complete${NC}"
}

# Print final results
print_results() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║                          Test Results                               ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    echo -e "${GREEN}Tests Passed: $TESTS_PASSED${NC}"
    echo -e "${RED}Tests Failed: $TESTS_FAILED${NC}"
    echo -e "${BLUE}Total Tests: $TOTAL_TESTS${NC}"
    
    if [[ $TESTS_FAILED -eq 0 ]]; then
        echo -e "${GREEN}🎉 All tests passed! Agent Workflow System is fully functional.${NC}"
        exit 0
    else
        echo -e "${RED}❌ Some tests failed. Please review the output above.${NC}"
        exit 1
    fi
}

# Main execution
main() {
    print_header
    load_env
    configure_api
    
    echo -e "${YELLOW}Starting comprehensive test suite...${NC}"
    echo
    
    # Run all tests
    test_api_connectivity
    test_howto_endpoint
    test_agent_registration
    test_agent_events
    test_agent_listing
    test_workflow_notifications
    test_workflow_listing
    test_memory_integration
    test_authentication
    test_error_handling
    
    cleanup
    print_results
}

# Run if executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi 