#!/bin/bash

# GitHub Webhook Test Suite
# Tests GitHub webhook integration and event processing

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
load_env() {
    if [[ -f .env.local ]]; then
        export $(grep -v '^#' .env.local | xargs)
    elif [[ -f .env ]]; then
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
    WEBHOOK_SECRET="${GITHUB_WEBHOOK_SECRET}"
    
    if [[ -z "$API_BASE_URL" ]] || [[ -z "$AUTH_TOKEN" ]]; then
        echo -e "${RED}Error: EH_API_URL or EH_TOKEN not set${NC}"
        exit 1
    fi
}

print_header() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║                 GitHub Webhook Test Suite                           ║"
    echo "║              Testing Webhook Integration                            ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Generate GitHub webhook signature
generate_signature() {
    local payload="$1"
    local secret="$2"
    
    if [[ -n "$secret" ]]; then
        echo -n "$payload" | openssl dgst -sha256 -hmac "$secret" | sed 's/^.* //'
    else
        echo "no-signature"
    fi
}

# Test webhook endpoint with simulated GitHub events
test_webhook_endpoint() {
    echo -e "${BLUE}Testing GitHub Webhook Endpoint${NC}"
    echo "==============================="
    
    webhook_url="$API_BASE_URL/api/workflow/webhook"
    
    echo -e "${YELLOW}Testing webhook endpoint accessibility...${NC}"
    
    # Test webhook endpoint without signature (should be accessible but may reject payload)
    response_code=$(curl -s -o /dev/null -w "%{http_code}" "$webhook_url")
    
    if [[ "$response_code" == "405" ]]; then
        echo -e "${GREEN}✓ Webhook endpoint accessible (returns 405 for GET, expects POST)${NC}"
    else
        echo -e "${YELLOW}⚠ Webhook endpoint response: HTTP $response_code${NC}"
    fi
    
    echo
}

# Test simulated push event
test_push_event() {
    echo -e "${BLUE}Testing Simulated Push Event${NC}"
    echo "============================"
    
    webhook_url="$API_BASE_URL/api/workflow/webhook"
    
    # Create simulated GitHub push payload
    push_payload='{
        "ref": "refs/heads/main",
        "before": "0000000000000000000000000000000000000000",
        "after": "1234567890abcdef1234567890abcdef12345678",
        "repository": {
            "id": 123456789,
            "name": "test-repo",
            "full_name": "testuser/test-repo",
            "owner": {
                "name": "testuser",
                "login": "testuser"
            }
        },
        "pusher": {
            "name": "testuser",
            "email": "test@example.com"
        },
        "head_commit": {
            "id": "1234567890abcdef1234567890abcdef12345678",
            "message": "Test commit for webhook testing",
            "author": {
                "name": "Test User",
                "email": "test@example.com"
            }
        },
        "commits": [
            {
                "id": "1234567890abcdef1234567890abcdef12345678",
                "message": "Test commit for webhook testing",
                "author": {
                    "name": "Test User",
                    "email": "test@example.com"
                }
            }
        ]
    }'
    
    echo -e "${YELLOW}Sending simulated push event...${NC}"
    
    headers=(-H "Content-Type: application/json" -H "X-GitHub-Event: push")
    
    # Add signature if webhook secret is configured
    if [[ -n "$WEBHOOK_SECRET" ]]; then
        signature=$(generate_signature "$push_payload" "$WEBHOOK_SECRET")
        headers+=(-H "X-Hub-Signature-256: sha256=$signature")
        echo "Using webhook signature: sha256=$signature"
    else
        echo "No webhook secret configured - sending without signature"
    fi
    
    response=$(curl -s -X POST \
        "${headers[@]}" \
        -d "$push_payload" \
        "$webhook_url")
    
    echo "Response: $response"
    
    # Check if response indicates success
    if echo "$response" | jq -e '.eventId' > /dev/null 2>&1; then
        event_id=$(echo "$response" | jq -r '.eventId')
        echo -e "${GREEN}✓ Push event processed successfully${NC}"
        echo -e "${BLUE}Event ID: $event_id${NC}"
        
        # Store event ID for later verification
        echo "$event_id" > /tmp/test_push_event_id
    else
        echo -e "${RED}✗ Push event processing failed or returned unexpected response${NC}"
    fi
    
    echo
}

# Test simulated issues event
test_issues_event() {
    echo -e "${BLUE}Testing Simulated Issues Event${NC}"
    echo "=============================="
    
    webhook_url="$API_BASE_URL/api/workflow/webhook"
    
    # Create simulated GitHub issues payload
    issues_payload='{
        "action": "opened",
        "issue": {
            "id": 987654321,
            "number": 42,
            "title": "Test issue for webhook testing",
            "body": "This is a test issue created for webhook testing purposes.",
            "state": "open",
            "user": {
                "login": "testuser",
                "id": 123456
            }
        },
        "repository": {
            "id": 123456789,
            "name": "test-repo",
            "full_name": "testuser/test-repo",
            "owner": {
                "login": "testuser"
            }
        },
        "sender": {
            "login": "testuser",
            "id": 123456
        }
    }'
    
    echo -e "${YELLOW}Sending simulated issues event...${NC}"
    
    headers=(-H "Content-Type: application/json" -H "X-GitHub-Event: issues")
    
    # Add signature if webhook secret is configured
    if [[ -n "$WEBHOOK_SECRET" ]]; then
        signature=$(generate_signature "$issues_payload" "$WEBHOOK_SECRET")
        headers+=(-H "X-Hub-Signature-256: sha256=$signature")
    fi
    
    response=$(curl -s -X POST \
        "${headers[@]}" \
        -d "$issues_payload" \
        "$webhook_url")
    
    echo "Response: $response"
    
    # Check if response indicates success
    if echo "$response" | jq -e '.eventId' > /dev/null 2>&1; then
        event_id=$(echo "$response" | jq -r '.eventId')
        echo -e "${GREEN}✓ Issues event processed successfully${NC}"
        echo -e "${BLUE}Event ID: $event_id${NC}"
        
        # Store event ID for later verification
        echo "$event_id" > /tmp/test_issues_event_id
    else
        echo -e "${RED}✗ Issues event processing failed or returned unexpected response${NC}"
    fi
    
    echo
}

# Test agent can receive the webhook events
test_agent_event_reception() {
    echo -e "${BLUE}Testing Agent Event Reception${NC}"
    echo "============================="
    
    timestamp=$(date +%s)
    test_agent="webhook-test-agent-$timestamp"
    
    echo -e "${YELLOW}Registering test agent for webhook events...${NC}"
    
    # Register agent for push and issues events
    payload="{\"agentId\":\"$test_agent\",\"eventTypes\":[\"push\",\"issues\"]}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    echo "Agent registration: $response"
    
    # Wait a moment for events to be processed
    sleep 2
    
    echo -e "${YELLOW}Checking if agent can see webhook events...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/agent-notify?agentId=$test_agent")
    
    echo "Agent events response: $response"
    
    # Check if agent received any events
    event_count=$(echo "$response" | jq -r '.events | length // 0' 2>/dev/null)
    
    if [[ "$event_count" -gt 0 ]]; then
        echo -e "${GREEN}✓ Agent received $event_count events from webhooks${NC}"
        
        # Show event details
        echo "$response" | jq -r '.events[0] | "First event type: \(.eventType // "unknown")"' 2>/dev/null
    else
        echo -e "${YELLOW}⚠ Agent didn't receive webhook events (may be due to timing or registration after events)${NC}"
    fi
    
    echo
}

# Test webhook security
test_webhook_security() {
    echo -e "${BLUE}Testing Webhook Security${NC}"
    echo "======================="
    
    webhook_url="$API_BASE_URL/api/workflow/webhook"
    
    echo -e "${YELLOW}Testing webhook without proper GitHub headers...${NC}"
    
    # Test with malformed payload
    response=$(curl -s -X POST \
        -H "Content-Type: application/json" \
        -d '{"invalid": "payload"}' \
        "$webhook_url")
    
    echo "Malformed payload response: $response"
    
    # Test with wrong signature (if secret is configured)
    if [[ -n "$WEBHOOK_SECRET" ]]; then
        echo -e "${YELLOW}Testing webhook with invalid signature...${NC}"
        
        response=$(curl -s -X POST \
            -H "Content-Type: application/json" \
            -H "X-GitHub-Event: push" \
            -H "X-Hub-Signature-256: sha256=invalidsignature" \
            -d '{"test": "payload"}' \
            "$webhook_url")
        
        echo "Invalid signature response: $response"
    fi
    
    echo
}

# Verify stored events
test_event_storage() {
    echo -e "${BLUE}Testing Event Storage Verification${NC}"
    echo "=================================="
    
    echo -e "${YELLOW}Checking for stored webhook events...${NC}"
    
    # Scan for GitHub webhook events
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/scan?pattern=github:webhook:*")
    
    event_count=$(echo "$response" | jq -r '.count // 0' 2>/dev/null)
    
    echo "Total GitHub webhook events stored: $event_count"
    
    if [[ "$event_count" -gt 0 ]]; then
        echo -e "${GREEN}✓ Webhook events are being stored in Redis${NC}"
        
        # Show some event keys
        echo "Recent event keys:"
        echo "$response" | jq -r '.keys[0:3][]? // "No keys found"' 2>/dev/null
    else
        echo -e "${YELLOW}⚠ No webhook events found in storage${NC}"
    fi
    
    echo
}

# Main execution
main() {
    print_header
    load_env
    configure_api
    
    echo -e "${YELLOW}Testing GitHub webhook integration...${NC}"
    echo -e "${BLUE}Webhook URL: $API_BASE_URL/api/workflow/webhook${NC}"
    if [[ -n "$WEBHOOK_SECRET" ]]; then
        echo -e "${GREEN}Webhook secret configured${NC}"
    else
        echo -e "${YELLOW}No webhook secret configured${NC}"
    fi
    echo
    
    test_webhook_endpoint
    test_push_event
    test_issues_event
    test_agent_event_reception
    test_webhook_security
    test_event_storage
    
    # Cleanup test files
    rm -f /tmp/test_push_event_id /tmp/test_issues_event_id
    
    echo -e "${GREEN}🎉 GitHub webhook tests completed!${NC}"
    echo -e "${BLUE}Next step: Configure your GitHub repository webhook to point to:${NC}"
    echo -e "${BLUE}$API_BASE_URL/api/workflow/webhook${NC}"
}

# Run if executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi 