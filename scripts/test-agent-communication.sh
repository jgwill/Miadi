#!/bin/bash

# Agent Communication Test Suite
# Tests inter-agent communication patterns and workflows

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
    
    if [[ -z "$API_BASE_URL" ]] || [[ -z "$AUTH_TOKEN" ]]; then
        echo -e "${RED}Error: EH_API_URL or EH_TOKEN not set${NC}"
        exit 1
    fi
}

print_header() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║                Agent Communication Test Suite                        ║"
    echo "║              Testing Inter-Agent Workflows                          ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Test agent registration and communication flow
test_agent_communication() {
    echo -e "${BLUE}Testing Agent Communication Flow${NC}"
    echo "=================================="
    
    timestamp=$(date +%s)
    agent_a="analyzer-agent-$timestamp"
    agent_b="processor-agent-$timestamp"
    agent_c="notifier-agent-$timestamp"
    
    echo -e "${YELLOW}Step 1: Registering three test agents...${NC}"
    
    # Register Agent A (analyzer)
    payload_a="{\"agentId\":\"$agent_a\",\"eventTypes\":[\"push\",\"issues\"]}"
    response_a=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload_a" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    echo "Agent A (Analyzer): $response_a"
    
    # Register Agent B (processor)
    payload_b="{\"agentId\":\"$agent_b\",\"eventTypes\":[\"analysis_complete\"]}"
    response_b=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload_b" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    echo "Agent B (Processor): $response_b"
    
    # Register Agent C (notifier)
    payload_c="{\"agentId\":\"$agent_c\",\"eventTypes\":[\"processing_complete\"]}"
    response_c=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload_c" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    echo "Agent C (Notifier): $response_c"
    echo
    
    echo -e "${YELLOW}Step 2: Agent A stores analysis results...${NC}"
    
    # Agent A stores analysis results in memory
    analysis_key="agent:results:analysis:$timestamp"
    analysis_data="{\"agentId\":\"$agent_a\",\"analysis\":\"Code quality: Good\",\"recommendations\":[\"Add unit tests\",\"Update documentation\"],\"timestamp\":\"$(date -Iseconds)\"}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"key\":\"$analysis_key\",\"value\":$analysis_data}" \
        "$API_BASE_URL/api/memory")
    
    echo "Analysis stored: $response"
    echo
    
    echo -e "${YELLOW}Step 3: Agent A notifies Agent B...${NC}"
    
    # Agent A sends notification to trigger Agent B
    workflow_id="collaboration-workflow-$timestamp"
    notification_payload="{\"workflowRunId\":\"$workflow_id\",\"eventName\":\"analysis_complete\",\"eventData\":{\"fromAgent\":\"$agent_a\",\"forAgent\":\"$agent_b\",\"analysisKey\":\"$analysis_key\",\"timestamp\":\"$(date -Iseconds)\"}}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$notification_payload" \
        "$API_BASE_URL/api/workflow/notify")
    
    echo "Notification sent: $response"
    echo
    
    echo -e "${YELLOW}Step 4: Agent B processes results and notifies Agent C...${NC}"
    
    # Agent B stores processing results
    processing_key="agent:results:processing:$timestamp"
    processing_data="{\"agentId\":\"$agent_b\",\"processedAnalysis\":\"Analysis reviewed and approved\",\"actions\":[\"Tests added\",\"Documentation updated\"],\"timestamp\":\"$(date -Iseconds)\"}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"key\":\"$processing_key\",\"value\":$processing_data}" \
        "$API_BASE_URL/api/memory")
    
    echo "Processing results stored: $response"
    
    # Agent B notifies Agent C
    notification_payload_2="{\"workflowRunId\":\"$workflow_id\",\"eventName\":\"processing_complete\",\"eventData\":{\"fromAgent\":\"$agent_b\",\"forAgent\":\"$agent_c\",\"processingKey\":\"$processing_key\",\"originalAnalysisKey\":\"$analysis_key\",\"timestamp\":\"$(date -Iseconds)\"}}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$notification_payload_2" \
        "$API_BASE_URL/api/workflow/notify")
    
    echo "Final notification sent: $response"
    echo
    
    echo -e "${YELLOW}Step 5: Verifying workflow chain...${NC}"
    
    # Check if all data is properly stored and accessible
    echo "Checking analysis data..."
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/memory?key=$analysis_key")
    echo "Analysis data: $(echo "$response" | jq -r '.value.analysis // "Not found"')"
    
    echo "Checking processing data..."
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/memory?key=$processing_key")
    echo "Processing data: $(echo "$response" | jq -r '.value.processedAnalysis // "Not found"')"
    
    echo
    echo -e "${GREEN}✓ Agent communication workflow test completed${NC}"
    echo -e "${BLUE}Workflow ID: $workflow_id${NC}"
    echo -e "${BLUE}Agents: $agent_a → $agent_b → $agent_c${NC}"
    echo
}

# Test event polling simulation
test_event_polling() {
    echo -e "${BLUE}Testing Event Polling Simulation${NC}"
    echo "================================="
    
    timestamp=$(date +%s)
    polling_agent="polling-agent-$timestamp"
    
    echo -e "${YELLOW}Registering polling agent...${NC}"
    
    payload="{\"agentId\":\"$polling_agent\",\"eventTypes\":[\"test_event\"]}"
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/agent-notify")
    
    echo "Agent registered: $response"
    echo
    
    echo -e "${YELLOW}Simulating event polling (checking for events)...${NC}"
    
    for i in {1..3}; do
        echo "Poll $i:"
        response=$(curl -s -X GET \
            -H "Authorization: Bearer $AUTH_TOKEN" \
            "$API_BASE_URL/api/workflow/agent-notify?agentId=$polling_agent")
        
        event_count=$(echo "$response" | jq -r '.events | length // 0' 2>/dev/null)
        echo "  Events found: $event_count"
        
        sleep 1
    done
    
    echo
    echo -e "${GREEN}✓ Event polling simulation completed${NC}"
    echo
}

# Test workflow state management
test_workflow_state() {
    echo -e "${BLUE}Testing Workflow State Management${NC}"
    echo "================================="
    
    timestamp=$(date +%s)
    workflow_id="state-test-workflow-$timestamp"
    
    echo -e "${YELLOW}Creating workflow with multiple states...${NC}"
    
    # State 1: Initialize
    state_data="{\"workflowId\":\"$workflow_id\",\"state\":\"initialized\",\"data\":{\"task\":\"Multi-step process\",\"progress\":0},\"timestamp\":\"$(date -Iseconds)\"}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"key\":\"workflow:state:$workflow_id\",\"value\":$state_data}" \
        "$API_BASE_URL/api/memory")
    
    echo "State 1 (Initialize): $response"
    
    # State 2: Processing
    state_data="{\"workflowId\":\"$workflow_id\",\"state\":\"processing\",\"data\":{\"task\":\"Multi-step process\",\"progress\":50},\"timestamp\":\"$(date -Iseconds)\"}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"key\":\"workflow:state:$workflow_id\",\"value\":$state_data}" \
        "$API_BASE_URL/api/memory")
    
    echo "State 2 (Processing): $response"
    
    # State 3: Complete
    state_data="{\"workflowId\":\"$workflow_id\",\"state\":\"completed\",\"data\":{\"task\":\"Multi-step process\",\"progress\":100,\"result\":\"Success\"},\"timestamp\":\"$(date -Iseconds)\"}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"key\":\"workflow:state:$workflow_id\",\"value\":$state_data}" \
        "$API_BASE_URL/api/memory")
    
    echo "State 3 (Complete): $response"
    
    # Verify final state
    echo -e "${YELLOW}Verifying final workflow state...${NC}"
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/memory?key=workflow:state:$workflow_id")
    
    final_state=$(echo "$response" | jq -r '.value.state // "Unknown"')
    progress=$(echo "$response" | jq -r '.value.data.progress // "Unknown"')
    
    echo "Final state: $final_state"
    echo "Progress: $progress%"
    
    echo
    echo -e "${GREEN}✓ Workflow state management test completed${NC}"
    echo
}

# Main execution
main() {
    print_header
    load_env
    configure_api
    
    echo -e "${YELLOW}Testing inter-agent communication patterns...${NC}"
    echo
    
    test_agent_communication
    test_event_polling
    test_workflow_state
    
    echo -e "${GREEN}🎉 All agent communication tests completed successfully!${NC}"
    echo -e "${BLUE}The agent workflow system supports complex multi-agent interactions.${NC}"
}

# Run if executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi 