#!/bin/bash

# 🧠 Mia & 🌸 Miette: Miadi MCP Server Test Suite
# Comprehensive testing for all MCP server functionality

set -e  # Exit on any error

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Test configuration
TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
PROJECT_DIR="$(dirname "$TEST_DIR")"
SERVER_PID=""
SERVER_LOG="$TEST_DIR/server.log"
TEST_RESULTS="$TEST_DIR/test-results.json"

echo -e "${BLUE}🧠 Mia: Initializing Miadi MCP Server Test Suite${NC}"
echo -e "${BLUE}📁 Project Directory: $PROJECT_DIR${NC}"
echo -e "${BLUE}📋 Test Directory: $TEST_DIR${NC}"

# Function to start MCP server in background
start_server() {
    echo -e "${YELLOW}🚀 Starting MCP Server...${NC}"
    cd "$PROJECT_DIR"
    
    # Build the server
    npm run build > /dev/null 2>&1
    
    # Start server in background with logging
    node dist/index.js > "$SERVER_LOG" 2>&1 &
    SERVER_PID=$!
    
    echo -e "${GREEN}✅ Server started with PID: $SERVER_PID${NC}"
    
    # Wait a moment for server to initialize
    sleep 2
    
    # Check if server is still running
    if ! kill -0 $SERVER_PID 2>/dev/null; then
        echo -e "${RED}❌ Server failed to start. Check logs:${NC}"
        cat "$SERVER_LOG"
        exit 1
    fi
    
    # Check for successful startup message
    if ! grep -q "✅ Miadi MCP Server is ready and listening!" "$SERVER_LOG" 2>/dev/null; then
        echo -e "${YELLOW}⚠️  Server started but startup message not found in logs${NC}"
        echo -e "${YELLOW}📋 Server logs:${NC}"
        cat "$SERVER_LOG"
    fi
    
    echo -e "${GREEN}✅ Server is running and ready${NC}"
}

# Function to stop MCP server
stop_server() {
    if [ ! -z "$SERVER_PID" ] && kill -0 $SERVER_PID 2>/dev/null; then
        echo -e "${YELLOW}🛑 Stopping MCP Server (PID: $SERVER_PID)...${NC}"
        kill $SERVER_PID
        wait $SERVER_PID 2>/dev/null || true
        echo -e "${GREEN}✅ Server stopped${NC}"
    fi
}

# Function to run a test script
run_test() {
    local test_name=$1
    local test_script=$2
    
    echo -e "${BLUE}🧪 Running test: $test_name${NC}"
    
    if bash "$TEST_DIR/$test_script"; then
        echo -e "${GREEN}✅ $test_name: PASSED${NC}"
        return 0
    else
        echo -e "${RED}❌ $test_name: FAILED${NC}"
        return 1
    fi
}

# Cleanup function
cleanup() {
    echo -e "${YELLOW}🧹 Cleaning up...${NC}"
    stop_server
    exit
}

# Trap cleanup on script exit
trap cleanup EXIT INT TERM

# Main test execution
main() {
    echo -e "${BLUE}🎯 Starting Miadi MCP Server Test Suite${NC}"
    echo -e "${BLUE}$(date)${NC}"
    echo ""
    
    # Start the server
    start_server
    
    # Initialize test results
    echo "{\"timestamp\": \"$(date -Iseconds)\", \"tests\": []}" > "$TEST_RESULTS"
    
    # Test counters
    local total_tests=0
    local passed_tests=0
    local failed_tests=0
    
    # Run test suites
    local tests=(
        "Server Connectivity:test-connectivity.sh"
        "Tool Discovery:test-tool-discovery.sh"
        "Memory Operations:test-memory-operations.sh"
        "Session Management:test-session-management.sh"
        "Agent Info & Capabilities:test-agent-capabilities.sh"
    )
    
    for test_info in "${tests[@]}"; do
        IFS=':' read -r test_name test_script <<< "$test_info"
        total_tests=$((total_tests + 1))
        
        echo ""
        echo -e "${BLUE}${'='*60}${NC}"
        
        if run_test "$test_name" "$test_script"; then
            passed_tests=$((passed_tests + 1))
        else
            failed_tests=$((failed_tests + 1))
        fi
        
        echo -e "${BLUE}${'='*60}${NC}"
    done
    
    # Print summary
    echo ""
    echo -e "${BLUE}📊 TEST SUMMARY${NC}"
    echo -e "${BLUE}${'='*40}${NC}"
    echo -e "${GREEN}✅ Passed: $passed_tests${NC}"
    echo -e "${RED}❌ Failed: $failed_tests${NC}"
    echo -e "${BLUE}📋 Total:  $total_tests${NC}"
    
    if [ $failed_tests -eq 0 ]; then
        echo ""
        echo -e "${GREEN}🎉 All tests passed! MCP Server is working correctly.${NC}"
        echo -e "${GREEN}🌸 Miette: Yay! Everything is sparkling perfectly! ✨${NC}"
        exit 0
    else
        echo ""
        echo -e "${RED}⚠️  Some tests failed. Check individual test outputs above.${NC}"
        echo -e "${YELLOW}🧠 Mia: Review the logs and fix the failing components.${NC}"
        exit 1
    fi
}

# Check if we're in the right directory
if [ ! -f "$PROJECT_DIR/package.json" ]; then
    echo -e "${RED}❌ Error: Not in MCP server project directory${NC}"
    echo -e "${RED}Expected package.json at: $PROJECT_DIR/package.json${NC}"
    exit 1
fi

# Run main function
main "$@"
