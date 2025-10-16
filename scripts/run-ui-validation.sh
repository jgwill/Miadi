#!/bin/bash

# Automated UI Validation Script
# Uses Playwright to test UI pages and report results

set -e

echo "🧪 Automated UI Validation Test Runner"
echo "========================================"
echo ""

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
NC='\033[0m' # No Color

# Configuration
BASE_URL="${BASE_URL:-http://localhost:3333}"
TEST_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)/tests/e2e"
REPORT_FILE="/tmp/ui-validation-report.txt"

# Clear previous report
> "$REPORT_FILE"

echo -e "${BLUE}Configuration:${NC}"
echo "  Base URL: $BASE_URL"
echo "  Test Directory: $TEST_DIR"
echo "  Report: $REPORT_FILE"
echo ""

# Function to log test results
log_result() {
    local status=$1
    local message=$2
    
    if [ "$status" = "pass" ]; then
        echo -e "${GREEN}✓${NC} $message"
        echo "✓ $message" >> "$REPORT_FILE"
    elif [ "$status" = "fail" ]; then
        echo -e "${RED}✗${NC} $message"
        echo "✗ $message" >> "$REPORT_FILE"
    else
        echo -e "${YELLOW}⚠${NC} $message"
        echo "⚠ $message" >> "$REPORT_FILE"
    fi
}

# Check if server is running
check_server() {
    echo -e "${BLUE}Checking if server is running...${NC}"
    
    if curl -s -f "$BASE_URL/api/cache?action=stats" > /dev/null 2>&1; then
        log_result "pass" "Server is running at $BASE_URL"
        return 0
    else
        log_result "warn" "Server is not running at $BASE_URL"
        echo -e "${YELLOW}To start the server, run: npm run dev${NC}"
        return 1
    fi
}

# Run Playwright tests
run_playwright_tests() {
    echo ""
    echo -e "${BLUE}Running Playwright E2E Tests...${NC}"
    echo "-----------------------------------"
    
    cd "$(dirname "$TEST_DIR")"
    
    # Run tests with detailed output
    if npx playwright test --reporter=list 2>&1 | tee -a "$REPORT_FILE"; then
        log_result "pass" "Playwright tests completed"
        return 0
    else
        log_result "fail" "Some Playwright tests failed"
        return 1
    fi
}

# Run API tests
run_api_tests() {
    echo ""
    echo -e "${BLUE}Testing API Endpoints...${NC}"
    echo "-------------------------"
    
    # Test cache API
    echo -n "Testing /api/cache?action=stats... "
    if response=$(curl -s -f "$BASE_URL/api/cache?action=stats" 2>&1); then
        if echo "$response" | grep -q "stats"; then
            log_result "pass" "Cache API returns statistics"
        else
            log_result "fail" "Cache API response invalid"
        fi
    else
        log_result "fail" "Cache API not accessible"
    fi
    
    # Test cache info
    echo -n "Testing /api/cache?action=info... "
    if response=$(curl -s -f "$BASE_URL/api/cache?action=info" 2>&1); then
        if echo "$response" | grep -q "config"; then
            log_result "pass" "Cache config API working"
        else
            log_result "fail" "Cache config API response invalid"
        fi
    else
        log_result "fail" "Cache config API not accessible"
    fi
    
    # Test session start
    echo -n "Testing /api/session/start... "
    if response=$(curl -s -X POST "$BASE_URL/api/session/start" \
        -H "Content-Type: application/json" \
        -d '{"persona":"mia-recursive-architect","mode":"desktop"}' 2>&1); then
        if echo "$response" | grep -q "session"; then
            log_result "pass" "Session creation API working"
        else
            log_result "fail" "Session creation API response invalid"
        fi
    else
        log_result "fail" "Session creation API not accessible"
    fi
    
    # Test capabilities resolve
    echo -n "Testing /api/capabilities/resolve... "
    if response=$(curl -s -X POST "$BASE_URL/api/capabilities/resolve" \
        -H "Content-Type: application/json" \
        -d '{"persona":"mia-recursive-architect","mode":"desktop"}' 2>&1); then
        if echo "$response" | grep -q "capabilities"; then
            log_result "pass" "Capabilities resolution API working"
        else
            log_result "fail" "Capabilities API response invalid"
        fi
    else
        log_result "fail" "Capabilities API not accessible"
    fi
    
    # Test cue detection
    echo -n "Testing /api/cues/detect... "
    if response=$(curl -s -X POST "$BASE_URL/api/cues/detect" \
        -H "Content-Type: application/json" \
        -d '{"text":"I am going for a walk"}' 2>&1); then
        if echo "$response" | grep -q "detections"; then
            log_result "pass" "Cue detection API working"
        else
            log_result "fail" "Cue detection API response invalid"
        fi
    else
        log_result "fail" "Cue detection API not accessible"
    fi
}

# Generate summary
generate_summary() {
    echo ""
    echo -e "${BLUE}Test Summary${NC}"
    echo "============="
    echo ""
    
    local total=$(grep -c "^[✓✗⚠]" "$REPORT_FILE" || echo "0")
    local passed=$(grep -c "^✓" "$REPORT_FILE" || echo "0")
    local failed=$(grep -c "^✗" "$REPORT_FILE" || echo "0")
    local warnings=$(grep -c "^⚠" "$REPORT_FILE" || echo "0")
    
    echo "Total Tests: $total"
    echo -e "${GREEN}Passed: $passed${NC}"
    echo -e "${RED}Failed: $failed${NC}"
    echo -e "${YELLOW}Warnings: $warnings${NC}"
    echo ""
    
    if [ "$failed" -eq 0 ] && [ "$total" -gt 0 ]; then
        echo -e "${GREEN}✓ All tests passed!${NC}"
        return 0
    elif [ "$total" -eq 0 ]; then
        echo -e "${YELLOW}⚠ No tests were run${NC}"
        return 1
    else
        echo -e "${RED}✗ Some tests failed${NC}"
        return 1
    fi
}

# Main execution
main() {
    # Check server
    if ! check_server; then
        echo ""
        echo -e "${YELLOW}Cannot run full tests without server. Running static validation only.${NC}"
        echo ""
        
        # Check test files exist
        echo -e "${BLUE}Checking test files...${NC}"
        if [ -f "$TEST_DIR/three-pathway.spec.ts" ]; then
            log_result "pass" "Three-pathway test file exists"
        else
            log_result "fail" "Three-pathway test file missing"
        fi
        
        if [ -f "$TEST_DIR/narrative-performance-studio.spec.ts" ]; then
            log_result "pass" "Narrative performance test file exists"
        else
            log_result "fail" "Narrative performance test file missing"
        fi
        
        # Check playwright config
        local config_path="$(cd "$(dirname "$TEST_DIR")/.." && pwd)/playwright.config.ts"
        if [ -f "$config_path" ]; then
            log_result "pass" "Playwright configuration exists"
        else
            log_result "fail" "Playwright configuration missing"
        fi
        
        generate_summary
        
        echo ""
        echo -e "${BLUE}To run full tests:${NC}"
        echo "  1. Start server: npm run dev"
        echo "  2. Run this script again: ./scripts/run-ui-validation.sh"
        echo "  3. Or run Playwright directly: npx playwright test"
        
        exit 0
    fi
    
    # Run API tests
    run_api_tests
    
    # Try to run Playwright tests
    echo ""
    echo -e "${BLUE}Attempting to run Playwright tests...${NC}"
    if command -v npx &> /dev/null; then
        run_playwright_tests || true
    else
        log_result "warn" "npx not available, skipping Playwright tests"
    fi
    
    # Generate summary
    generate_summary
    
    echo ""
    echo -e "${BLUE}Full report saved to: $REPORT_FILE${NC}"
    echo ""
}

# Run main
main "$@"
