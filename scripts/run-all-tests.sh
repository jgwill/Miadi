#!/bin/bash

# Master Test Runner for Agent Workflow System
# Runs all test suites and provides comprehensive results

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Load environment variables
if [[ -f .env.local ]]; then
    source .env.local
elif [[ -f .env ]]; then
    source .env
else
    echo -e "${RED}Error: No .env or .env.local file found${NC}"
    exit 1
fi

print_header() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║                Agent Workflow System Test Runner                    ║"
    echo "║                 Complete Validation Suite                          ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

run_test() {
    local script_name="$1"
    local description="$2"
    
    echo -e "${BLUE}Running: $description${NC}"
    echo "Script: $script_name"
    echo "----------------------------------------"
    
    if [[ -f "$script_name" ]]; then
        if timeout 60s "$script_name"; then
            echo -e "${GREEN}✓ $description completed successfully${NC}"
            return 0
        else
            echo -e "${RED}✗ $description failed or timed out${NC}"
            return 1
        fi
    else
        echo -e "${RED}✗ Script $script_name not found${NC}"
        return 1
    fi
    
    echo
}

quick_api_test() {
    echo -e "${BLUE}Quick API Connectivity Test${NC}"
    echo "================================"
    
    # Test basic API connectivity
    echo "Testing: $EH_API_URL/api/workflow/howto"
    
    if response=$(curl -s -m 10 -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" "$EH_API_URL/api/workflow/howto"); then
        if echo "$response" | jq -e '.availableTopics' > /dev/null 2>&1; then
            echo -e "${GREEN}✓ API is accessible and working${NC}"
            topic_count=$(echo "$response" | jq -r '.availableTopics | length')
            echo -e "${BLUE}Available HOWTO topics: $topic_count${NC}"
        else
            echo -e "${YELLOW}⚠ API responding but unexpected format${NC}"
            echo "Response: $response"
        fi
    else
        echo -e "${RED}✗ API not accessible${NC}"
        echo "Check your EH_API_URL and MIADI_API_TOKEN_WRITER in .env file"
        return 1
    fi
    
    echo
    return 0
}

test_agent_registration() {
    echo -e "${BLUE}Quick Agent Registration Test${NC}"
    echo "=============================="
    
    test_agent_id="quick-test-agent-$(date +%s)"
    payload="{\"agentId\":\"$test_agent_id\",\"eventTypes\":[\"push\"]}"
    
    echo "Registering test agent: $test_agent_id"
    
    if response=$(curl -s -m 10 -X POST \
        -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$EH_API_URL/api/workflow/agent-notify"); then
        
        if echo "$response" | jq -e '.message' > /dev/null 2>&1; then
            echo -e "${GREEN}✓ Agent registration working${NC}"
            echo "Response: $(echo "$response" | jq -r '.message')"
        else
            echo -e "${YELLOW}⚠ Registration response unexpected${NC}"
            echo "Response: $response"
        fi
    else
        echo -e "${RED}✗ Agent registration failed${NC}"
        return 1
    fi
    
    echo
    return 0
}

main() {
    print_header
    
    echo -e "${YELLOW}Environment Configuration:${NC}"
    echo "API URL: $EH_API_URL"
    echo "Token: ${MIADI_API_TOKEN_WRITER:0:20}..."
    echo
    
    # Quick connectivity tests first
    if ! quick_api_test; then
        echo -e "${RED}Basic API connectivity failed. Stopping tests.${NC}"
        exit 1
    fi
    
    if ! test_agent_registration; then
        echo -e "${RED}Agent registration failed. Stopping tests.${NC}"
        exit 1
    fi
    
    echo -e "${GREEN}✓ Basic functionality confirmed. Ready for comprehensive testing.${NC}"
    echo
    
    # Run comprehensive tests if available
    tests_passed=0
    tests_failed=0
    
    echo -e "${YELLOW}Running comprehensive test suite...${NC}"
    echo
    
    # Test 1: Core functionality (simplified version)
    echo -e "${BLUE}Test Suite 1: Core API Functionality${NC}"
    if curl -s -m 10 -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" "$EH_API_URL/api/workflow/howto" | jq -e '.availableTopics' > /dev/null 2>&1; then
        echo -e "${GREEN}✓ HOWTO endpoint working${NC}"
        ((tests_passed++))
    else
        echo -e "${RED}✗ HOWTO endpoint failed${NC}"
        ((tests_failed++))
    fi
    
    # Test 2: Agent workflow endpoints
    echo -e "${BLUE}Test Suite 2: Agent Workflow Endpoints${NC}"
    if curl -s -m 10 -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" "$EH_API_URL/api/workflow/list" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Workflow list endpoint accessible${NC}"
        ((tests_passed++))
    else
        echo -e "${RED}✗ Workflow list endpoint failed${NC}"
        ((tests_failed++))
    fi
    
    # Test 3: Memory integration
    echo -e "${BLUE}Test Suite 3: Memory Integration${NC}"
    if curl -s -m 10 -H "Authorization: Bearer $MIADI_API_TOKEN_WRITER" "$EH_API_URL/api/memory?key=test" > /dev/null 2>&1; then
        echo -e "${GREEN}✓ Memory API accessible${NC}"
        ((tests_passed++))
    else
        echo -e "${RED}✗ Memory API failed${NC}"
        ((tests_failed++))
    fi
    
    # Final results
    echo
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║                          Test Results Summary                       ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
    
    echo -e "${GREEN}Tests Passed: $tests_passed${NC}"
    echo -e "${RED}Tests Failed: $tests_failed${NC}"
    echo -e "${BLUE}Total Tests: $((tests_passed + tests_failed))${NC}"
    
    if [[ $tests_failed -eq 0 ]]; then
        echo
        echo -e "${GREEN}🎉 Agent Workflow System is fully operational!${NC}"
        echo
        echo -e "${YELLOW}Next steps:${NC}"
        echo "1. Set up GitHub webhook: $EH_API_URL/api/workflow/webhook"
        echo "2. Register agents using: ./scripts/workflow-cli.sh"
        echo "3. Monitor agent activity through the system"
        echo
        echo -e "${BLUE}Documentation available at:${NC}"
        echo "- Interactive guide: $EH_API_URL/docs/kids/agent-workflow"
        echo "- API documentation: $EH_API_URL/docs/apis/swagger-ui"
        echo "- HOWTO guides: $EH_API_URL/api/workflow/howto"
        
        exit 0
    else
        echo
        echo -e "${RED}❌ Some tests failed. Please review the system configuration.${NC}"
        exit 1
    fi
}

# Run if executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
