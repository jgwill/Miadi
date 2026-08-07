#!/bin/bash

# Agent Workflow CLI Utility
# Comprehensive testing and demonstration tool for the agent workflow system

set -e

# Colors for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Load environment variables from .env files
load_env() {
    if [[ -f .env.local ]]; then
        echo -e "${BLUE}Loading .env.local${NC}"
        source .env.local
    elif [[ -f .env ]]; then
        echo -e "${BLUE}Loading .env${NC}"
        source .env
    else
        echo -e "${RED}Error: No .env or .env.local file found${NC}"
        exit 1
    fi
}

# Configuration - use EH_API_URL and MIADI_API_TOKEN_WRITER from .env files
configure_api() {
    API_BASE_URL="${EH_API_URL}"
    AUTH_TOKEN="${MIADI_API_TOKEN_WRITER}"
    
    if [[ -z "$API_BASE_URL" ]]; then
        echo -e "${RED}Error: EH_API_URL not set in environment${NC}"
        echo "Please set EH_API_URL in your .env file"
        exit 1
    fi
    
    if [[ -z "$AUTH_TOKEN" ]]; then
        echo -e "${RED}Error: MIADI_API_TOKEN_WRITER not set in environment${NC}"
        echo "Please set MIADI_API_TOKEN_WRITER in your .env file"
        exit 1
    fi
    
    echo -e "${GREEN}Using API: $API_BASE_URL${NC}"
    echo -e "${GREEN}Token configured: ${AUTH_TOKEN:0:10}...${NC}"
}

# Print header
print_header() {
    echo -e "${CYAN}"
    echo "╔══════════════════════════════════════════════════════════════════════╗"
    echo "║                    Agent Workflow CLI Utility                       ║"
    echo "║                  Testing & Demonstration Tool                       ║"
    echo "╚══════════════════════════════════════════════════════════════════════╝"
    echo -e "${NC}"
}

# Main menu
show_main_menu() {
    echo -e "${BLUE}Main Menu:${NC}"
    echo "1) GitHub Webhook Setup Guide"
    echo "2) Agent Management"
    echo "3) Session Management"
    echo "4) View HOWTO Guides"
    echo "5) System Status"
    echo "6) Story Generation"
    echo "7) QSTASH Integration" 
    echo "8) Workflow Engine"
    echo "9) Payload Summaries"
    echo "10) Exit"
    echo
    echo -n "Choose an option (1-10): "
}

# GitHub Webhook Setup Guide
github_webhook_guide() {
    echo -e "${PURPLE}GitHub Webhook Setup Guide${NC}"
    echo "================================"
    echo
    echo "1. Go to your GitHub repository"
    echo "2. Navigate to Settings → Webhooks"
    echo "3. Click 'Add webhook'"
    echo "4. Configure:"
    echo "   - Payload URL: ${API_BASE_URL}/api/workflow/webhook"
    echo "   - Content type: application/json"
    echo "   - Secret: [Your GITHUB_WEBHOOK_SECRET]"
    echo "   - Events: Send me everything (or select specific events)"
    echo "5. Click 'Add webhook'"
    echo
    echo -e "${GREEN}Your webhook endpoint: ${API_BASE_URL}/api/workflow/webhook${NC}"
    echo
    echo "Press Enter to continue..."
    read
}

# Agent Management submenu
agent_management_menu() {
    while true; do
        echo -e "${BLUE}Agent Management:${NC}"
        echo "1) Register Agent for Events"
        echo "2) Check Agent Events"
        echo "3) List Registered Agents"
        echo "4) Test Agent Workflow"
        echo "5) Back to Main Menu"
        echo
        echo -n "Choose an option (1-5): "
        read choice

        case $choice in
            1) register_agent ;;
            2) check_agent_events ;;
            3) list_agents ;;
            4) test_agent_workflow ;;
            5) break ;;
            *) echo -e "${RED}Invalid option${NC}" ;;
        esac
        echo
    done
}

# Register agent
register_agent() {
    echo -e "${PURPLE}Register Agent for Events${NC}"
    echo "=============================="
    echo
    echo -n "Agent ID: "
    read agent_id
    
    echo "Available event types:"
    echo "- push (code pushes)"
    echo "- issues (issue creation/updates)"
    echo "- pull_request (PR creation/updates)"
    echo "- * (all events)"
    echo
    echo -n "Event types (comma-separated, e.g., push,issues): "
    read event_types_input
    
    echo -n "Callback URL (optional): "
    read callback_url

    # Convert comma-separated string to JSON array
    IFS=',' read -ra event_types_array <<< "$event_types_input"
    event_types_json=""
    for event in "${event_types_array[@]}"; do
        event=$(echo "$event" | xargs) # trim whitespace
        if [[ -z "$event_types_json" ]]; then
            event_types_json="\"$event\""
        else
            event_types_json="$event_types_json,\"$event\""
        fi
    done

    payload="{\"agentId\":\"$agent_id\",\"eventTypes\":[$event_types_json]"
    if [[ -n "$callback_url" ]]; then
        payload="$payload,\"callbackUrl\":\"$callback_url\""
    fi
    payload="$payload}"

    echo -e "${YELLOW}Registering agent...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/agent-notify")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Check agent events
check_agent_events() {
    echo -e "${PURPLE}Check Agent Events${NC}"
    echo "==================="
    echo
    echo -n "Agent ID: "
    read agent_id
    
    echo -e "${YELLOW}Checking for events...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/agent-notify?agentId=$agent_id")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# List agents
list_agents() {
    echo -e "${PURPLE}List Registered Agents${NC}"
    echo "======================"
    echo
    echo -e "${YELLOW}Scanning for agent subscriptions...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/scan?pattern=agent:subscription:*")

    echo -e "${GREEN}Registered agents:${NC}"
    echo "$response" | jq -r '.keys[]? | sub("agent:subscription:"; "")' 2>/dev/null || echo "No agents found"
    echo
}

# Test agent workflow
test_agent_workflow() {
    echo -e "${PURPLE}Test Agent Workflow${NC}"
    echo "==================="
    echo
    echo "This will register a test agent and show how it works"
    echo
    
    test_agent_id="test-agent-$(date +%s)"
    
    echo -e "${YELLOW}Step 1: Registering test agent '$test_agent_id'...${NC}"
    
    payload="{\"agentId\":\"$test_agent_id\",\"eventTypes\":[\"push\",\"issues\"]}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/agent-notify")

    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
    
    echo -e "${YELLOW}Step 2: To test, create events in your GitHub repository:${NC}"
    echo "- Make a commit and push to trigger 'push' event"
    echo "- Create an issue to trigger 'issues' event"
    echo
    
    echo -e "${YELLOW}Step 3: Checking for events...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/agent-notify?agentId=$test_agent_id")

    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
    
    echo "Test agent '$test_agent_id' is now registered and ready to receive events."
}

# View HOWTO guides
view_howto_guides() {
    echo -e "${PURPLE}HOWTO Guides${NC}"
    echo "============"
    echo
    echo -e "${YELLOW}Fetching available guides...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/howto")

    echo -e "${GREEN}Available guides:${NC}"
    echo "$response" | jq -r '.availableTopics[]? // "No guides found"' 2>/dev/null
    echo
    
    echo -n "Enter guide name (or press Enter for list): "
    read guide_name
    
    if [[ -n "$guide_name" ]]; then
        echo -e "${YELLOW}Fetching guide: $guide_name${NC}"
        
        response=$(curl -s -X GET \
            -H "Authorization: Bearer $AUTH_TOKEN" \
            "$API_BASE_URL/api/workflow/howto?topic=$guide_name")

        echo -e "${GREEN}Guide content:${NC}"
        echo "$response" | jq . 2>/dev/null || echo "$response"
    fi
    echo
}

# System status
system_status() {
    echo -e "${PURPLE}System Status${NC}"
    echo "============="
    echo
    
    echo -e "${BLUE}1. API Connectivity${NC}"
    response=$(curl -s -o /dev/null -w "%{http_code}" "$API_BASE_URL/api/workflow/howto" \
        -H "Authorization: Bearer $AUTH_TOKEN")
    if [[ "$response" == "200" ]]; then
        echo -e "   ${GREEN}✓ API accessible${NC}"
    else
        echo -e "   ${RED}✗ API not accessible (HTTP $response)${NC}"
    fi
    
    echo -e "${BLUE}2. Authentication${NC}"
    if [[ -n "$AUTH_TOKEN" ]]; then
        echo -e "   ${GREEN}✓ Auth token configured${NC}"
    else
        echo -e "   ${RED}✗ Auth token not configured${NC}"
    fi
    
    echo -e "${BLUE}3. Agent Registrations${NC}"
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/scan?pattern=agent:subscription:*")
    
    count=$(echo "$response" | jq -r '.count // 0' 2>/dev/null)
    echo -e "   ${GREEN}$count agents registered${NC}"
    
    echo
}

# Story Generation Menu
story_generation_menu() {
    echo -e "${PURPLE}Story Generation${NC}"
    echo "==============="
    echo
    echo "Generate AI-powered narratives from memory keys"
    echo
    echo -n "Topic (optional, e.g., 'github-events'): "
    read topic
    
    echo "Choose perspective:"
    echo "1) Mia (Technical)"
    echo "2) Miette (Empathetic)"
    echo "3) ResoNova (Narrative)"
    echo "4) Seraphine (Ritualistic)"
    echo "5) Unified (All perspectives)"
    echo -n "Choice (1-5): "
    read perspective_choice
    
    case $perspective_choice in
        1) perspective="mia" ;;
        2) perspective="miette" ;;
        3) perspective="resonova" ;;
        4) perspective="seraphine" ;;
        5) perspective="unified" ;;
        *) perspective="unified" ;;
    esac
    
    echo -n "Length (short/medium/long) [medium]: "
    read length
    length=${length:-medium}
    
    payload="{\"perspective\":\"$perspective\",\"length\":\"$length\""
    if [[ -n "$topic" ]]; then
        payload="$payload,\"topic\":\"$topic\""
    fi
    payload="$payload}"
    
    echo -e "${YELLOW}Generating story...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/story-generate")

    echo -e "${GREEN}Generated Story:${NC}"
    echo "$response" | jq -r '.story // "Error generating story"' 2>/dev/null || echo "$response"
    echo
}

# QSTASH Integration Menu
qstash_integration_menu() {
    echo -e "${PURPLE}QSTASH Integration${NC}"
    echo "=================="
    echo
    echo "1) View QSTASH Status"
    echo "2) Schedule Story Generation"
    echo "3) Schedule Workflow Processing"
    echo "4) Publish Message with Delay"
    echo "5) Back to Main Menu"
    echo
    echo -n "Choose an option (1-5): "
    read qstash_choice
    
    case $qstash_choice in
        1) qstash_status ;;
        2) schedule_story_generation ;;
        3) schedule_workflow_processing ;;
        4) publish_delayed_message ;;
        5) return ;;
        *) echo -e "${RED}Invalid option${NC}" ;;
    esac
}

# QSTASH Status
qstash_status() {
    echo -e "${YELLOW}Checking QSTASH status...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d '{"action":"status"}' \
        "$API_BASE_URL/api/workflow/qstash")

    echo -e "${GREEN}QSTASH Status:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Schedule Story Generation
schedule_story_generation() {
    echo -e "${YELLOW}Schedule Daily Story Generation${NC}"
    echo
    echo -n "Topic: "
    read topic
    echo -n "Cron expression (e.g., '0 9 * * *' for daily at 9 AM): "
    read cron
    
    payload="{\"action\":\"schedule\",\"destination\":\"$API_BASE_URL/api/workflow/story-generate\",\"cron\":\"$cron\",\"body\":{\"topic\":\"$topic\",\"perspective\":\"unified\"}}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/qstash")

    echo -e "${GREEN}Scheduled:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Schedule Workflow Processing
schedule_workflow_processing() {
    echo -e "${YELLOW}Schedule Workflow Processing${NC}"
    echo
    echo -n "Delay in seconds: "
    read delay
    
    payload="{\"action\":\"publish\",\"destination\":\"$API_BASE_URL/api/workflow/engine\",\"delay\":$delay,\"body\":{\"action\":\"status\"}}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/qstash")

    echo -e "${GREEN}Scheduled:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Publish Delayed Message
publish_delayed_message() {
    echo -e "${YELLOW}Publish Delayed Message${NC}"
    echo
    echo -n "Destination endpoint: "
    read destination
    echo -n "Delay in seconds: "
    read delay
    echo -n "Message body: "
    read message_body
    
    payload="{\"action\":\"publish\",\"destination\":\"$destination\",\"delay\":$delay,\"body\":\"$message_body\"}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/qstash")

    echo -e "${GREEN}Published:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Workflow Engine Menu
workflow_engine_menu() {
    echo -e "${PURPLE}Workflow Engine${NC}"
    echo "==============="
    echo
    echo "1) Engine Status"
    echo "2) Start Event Processor Workflow"
    echo "3) Process Test Event"
    echo "4) View Available Workflows"
    echo "5) Back to Main Menu"
    echo
    echo -n "Choose an option (1-5): "
    read engine_choice
    
    case $engine_choice in
        1) workflow_engine_status ;;
        2) start_event_processor ;;
        3) process_test_event ;;
        4) view_available_workflows ;;
        5) return ;;
        *) echo -e "${RED}Invalid option${NC}" ;;
    esac
}

# Workflow Engine Status
workflow_engine_status() {
    echo -e "${YELLOW}Checking workflow engine status...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d '{"action":"status"}' \
        "$API_BASE_URL/api/workflow/engine")

    echo -e "${GREEN}Engine Status:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Start Event Processor
start_event_processor() {
    echo -e "${YELLOW}Starting Event Processor Workflow...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d '{"action":"start","workflowType":"event-processor"}' \
        "$API_BASE_URL/api/workflow/engine")

    echo -e "${GREEN}Started:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Process Test Event
process_test_event() {
    echo -e "${YELLOW}Processing Test Event...${NC}"
    
    test_event_id="test:event:$(date +%s)"
    test_payload="{\"type\":\"test\",\"payload\":{\"repository\":{\"owner\":{\"login\":\"testuser\"},\"name\":\"testrepo\"},\"action\":\"test\",\"number\":1}}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "{\"action\":\"process\",\"eventId\":\"$test_event_id\",\"payload\":$test_payload}" \
        "$API_BASE_URL/api/workflow/engine")

    echo -e "${GREEN}Processed:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# View Available Workflows
view_available_workflows() {
    echo -e "${YELLOW}Available Workflows:${NC}"
    echo
    echo "1. event-processor: Automatically process GitHub webhook events"
    echo "2. story-generator: Generate narrative content from memory keys"
    echo "3. agent-orchestrator: Coordinate discussions between Spiral Agents"
    echo
    echo "Each workflow can be started independently or triggered automatically."
    echo
}

# Session Management Menu
session_management_menu() {
    while true; do
        echo -e "${BLUE}Session Management:${NC}"
        echo "1) Start New Session"
        echo "2) List Active Sessions"
        echo "3) Switch Persona/Mode"
        echo "4) Store Session Content"
        echo "5) Voice Interaction"
        echo "6) Walking Notes"
        echo "7) View Session Content"
        echo "8) End Session"
        echo "9) Back to Main Menu"
        echo
        echo -n "Choose an option (1-9): "
        read choice

        case $choice in
            1) start_new_session ;;
            2) list_active_sessions ;;
            3) switch_persona_mode ;;
            4) store_session_content ;;
            5) voice_interaction ;;
            6) walking_notes ;;
            7) view_session_content ;;
            8) end_session ;;
            9) break ;;
            *) echo -e "${RED}Invalid option${NC}" ;;
        esac
        echo
    done
}

# Start New Session
start_new_session() {
    echo -e "${PURPLE}Start New Session${NC}"
    echo "==================="
    echo
    echo "Available personas (you can use short names):"
    echo "- mia (Mia Recursive Architect)"
    echo "- miette (Miette Sprite)"
    echo "- resonova (ResoNova Harmonizer)"
    echo "- seraphine (Seraphine Navigator)"
    echo "- unified (Unified Collective)"
    echo
    echo -n "Persona [mia]: "
    read persona
    persona=${persona:-mia}
    
    echo
    echo "Available modes:"
    echo "- walking, desktop, meditation, dancing, driving, meeting, coding"
    echo -n "Mode [walking]: "
    read mode
    mode=${mode:-walking}
    
    echo -n "User ID [live-user]: "
    read user_id
    user_id=${user_id:-live-user}
    
    payload="{\"persona\":\"$persona\",\"mode\":\"$mode\",\"userId\":\"$user_id\"}"
    
    echo -e "${YELLOW}Creating session...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/session/start")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    
    # Extract session ID for later use
    session_id=$(echo "$response" | jq -r '.session.id // empty' 2>/dev/null)
    if [[ -n "$session_id" ]]; then
        echo -e "${BLUE}Session ID: $session_id${NC}"
        echo "Save this ID for other session operations!"
    fi
    echo
}

# List Active Sessions
list_active_sessions() {
    echo -e "${PURPLE}List Active Sessions${NC}"
    echo "===================="
    echo
    echo -n "User ID to filter by [live-user]: "
    read user_id
    user_id=${user_id:-live-user}
    
    echo -n "Limit [10]: "
    read limit
    limit=${limit:-10}
    
    echo -e "${YELLOW}Fetching sessions...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/session/list?userId=$user_id&limit=$limit")

    echo -e "${GREEN}Active Sessions:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Switch Persona/Mode
switch_persona_mode() {
    echo -e "${PURPLE}Switch Persona/Mode${NC}"
    echo "==================="
    echo
    echo -n "Session ID: "
    read session_id
    
    if [[ -z "$session_id" ]]; then
        echo -e "${RED}Session ID is required${NC}"
        return
    fi
    
    echo "What would you like to switch?"
    echo "1) Persona"
    echo "2) Mode"
    echo -n "Choice (1-2): "
    read switch_choice
    
    case $switch_choice in
        1)
            echo -n "New persona: "
            read new_persona
            
            payload="{\"sessionId\":\"$session_id\",\"newPersona\":\"$new_persona\"}"
            endpoint="/api/session/switch-persona"
            ;;
        2)
            echo -n "New mode: "
            read new_mode
            
            payload="{\"sessionId\":\"$session_id\",\"newMode\":\"$new_mode\"}"
            endpoint="/api/session/switch-mode"
            ;;
        *)
            echo -e "${RED}Invalid choice${NC}"
            return
            ;;
    esac
    
    echo -e "${YELLOW}Switching...${NC}"
    
    response=$(curl -s -X PUT \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL$endpoint")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Store Session Content
store_session_content() {
    echo -e "${PURPLE}Store Session Content${NC}"
    echo "====================="
    echo
    echo -n "Session ID: "
    read session_id
    
    echo -n "Content key (e.g., 'notes', 'ideas'): "
    read content_key
    
    echo -n "Content: "
    read content
    
    echo -n "TTL in seconds [86400]: "
    read ttl
    ttl=${ttl:-86400}
    
    payload="{\"sessionId\":\"$session_id\",\"contentKey\":\"$content_key\",\"content\":\"$content\",\"ttl\":$ttl}"
    
    echo -e "${YELLOW}Storing content...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/session/content")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Voice Interaction
voice_interaction() {
    echo -e "${PURPLE}Voice Interaction${NC}"
    echo "=================="
    echo
    echo -n "Session ID: "
    read session_id
    
    echo "Type (1=input, 2=output): "
    read type_choice
    
    case $type_choice in
        1) voice_type="input" ;;
        2) voice_type="output" ;;
        *) echo -e "${RED}Invalid type${NC}"; return ;;
    esac
    
    echo -n "Voice content: "
    read content
    
    echo -n "Confidence (0-1) [0.9]: "
    read confidence
    confidence=${confidence:-0.9}
    
    echo -n "Language [en]: "
    read language
    language=${language:-en}
    
    payload="{\"sessionId\":\"$session_id\",\"type\":\"$voice_type\",\"content\":\"$content\",\"metadata\":{\"confidence\":$confidence,\"language\":\"$language\"}}"
    
    echo -e "${YELLOW}Storing voice interaction...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/session/voice")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Walking Notes
walking_notes() {
    echo -e "${PURPLE}Walking Notes${NC}"
    echo "============="
    echo
    echo -n "Session ID: "
    read session_id
    
    echo -n "Notes: "
    read notes
    
    echo -n "Include GPS coordinates? (y/n) [n]: "
    read include_gps
    
    location_json=""
    if [[ "$include_gps" == "y" ]]; then
        echo -n "Latitude: "
        read lat
        echo -n "Longitude: "
        read lng
        location_json=",\"location\":{\"lat\":$lat,\"lng\":$lng}"
    fi
    
    echo -n "Weather/context [sunny]: "
    read weather
    weather=${weather:-sunny}
    
    echo -n "Pace [moderate]: "
    read pace
    pace=${pace:-moderate}
    
    payload="{\"sessionId\":\"$session_id\",\"notes\":\"$notes\"$location_json,\"context\":{\"weather\":\"$weather\",\"pace\":\"$pace\"}}"
    
    echo -e "${YELLOW}Storing walking notes...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/session/walking")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# View Session Content
view_session_content() {
    echo -e "${PURPLE}View Session Content${NC}"
    echo "===================="
    echo
    echo -n "Session ID: "
    read session_id
    
    echo -n "Pattern filter (optional, e.g., 'walking*'): "
    read pattern
    
    url="$API_BASE_URL/api/session/content?sessionId=$session_id"
    if [[ -n "$pattern" ]]; then
        url="$url&pattern=$pattern"
    fi
    
    echo -e "${YELLOW}Fetching content...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$url")

    echo -e "${GREEN}Session Content:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# End Session
end_session() {
    echo -e "${PURPLE}End Session${NC}"
    echo "==========="
    echo
    echo -n "Session ID: "
    read session_id
    
    echo -e "${YELLOW}Are you sure you want to end this session? (y/n): ${NC}"
    read confirm
    
    if [[ "$confirm" != "y" ]]; then
        echo "Session end cancelled."
        return
    fi
    
    echo -e "${YELLOW}Ending session...${NC}"
    
    response=$(curl -s -X DELETE \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/session/end?sessionId=$session_id")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Payload Summaries Menu
payload_summaries_menu() {
    while true; do
        echo -e "${BLUE}Payload Summaries:${NC}"
        echo "1) View Recent Summaries"
        echo "2) Filter by Repository"
        echo "3) Get Summaries Since Date"
        echo "4) Create Custom Summary"
        echo "5) Back to Main Menu"
        echo
        echo -n "Choose an option (1-5): "
        read choice

        case $choice in
            1) view_recent_summaries ;;
            2) filter_by_repository ;;
            3) summaries_since_date ;;
            4) create_custom_summary ;;
            5) break ;;
            *) echo -e "${RED}Invalid option${NC}" ;;
        esac
        echo
    done
}

# View Recent Summaries
view_recent_summaries() {
    echo -e "${PURPLE}View Recent Summaries${NC}"
    echo "===================="
    echo
    echo -n "Limit [20]: "
    read limit
    limit=${limit:-20}
    
    echo -e "${YELLOW}Fetching summaries...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/payload-summary?limit=$limit")

    echo -e "${GREEN}Recent Summaries:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Filter by Repository
filter_by_repository() {
    echo -e "${PURPLE}Filter by Repository${NC}"
    echo "==================="
    echo
    echo -n "Repository name (e.g., 'EchoThreads'): "
    read repository
    
    echo -n "Limit [20]: "
    read limit
    limit=${limit:-20}
    
    echo -e "${YELLOW}Fetching filtered summaries...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/payload-summary?repository=$repository&limit=$limit")

    echo -e "${GREEN}Repository Summaries:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Summaries Since Date
summaries_since_date() {
    echo -e "${PURPLE}Get Summaries Since Date${NC}"
    echo "========================"
    echo
    echo -n "Since date (YYYY-MM-DD or ISO format): "
    read since_date
    
    echo -n "Limit [20]: "
    read limit
    limit=${limit:-20}
    
    echo -e "${YELLOW}Fetching summaries since $since_date...${NC}"
    
    response=$(curl -s -X GET \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        "$API_BASE_URL/api/workflow/payload-summary?since=$since_date&limit=$limit")

    echo -e "${GREEN}Summaries Since $since_date:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Create Custom Summary
create_custom_summary() {
    echo -e "${PURPLE}Create Custom Summary${NC}"
    echo "===================="
    echo
    echo -n "Event type: "
    read event_type
    
    echo -n "Repository: "
    read repository
    
    echo -n "Summary: "
    read summary
    
    echo "Priority (1=high, 2=medium, 3=low): "
    read priority_choice
    
    case $priority_choice in
        1) priority="high" ;;
        2) priority="medium" ;;
        3) priority="low" ;;
        *) priority="medium" ;;
    esac
    
    payload="{\"eventType\":\"$event_type\",\"repository\":\"$repository\",\"summary\":\"$summary\",\"priority\":\"$priority\"}"
    
    echo -e "${YELLOW}Creating custom summary...${NC}"
    
    response=$(curl -s -X POST \
        -H "Authorization: Bearer $AUTH_TOKEN" \
        -H "Content-Type: application/json" \
        -d "$payload" \
        "$API_BASE_URL/api/workflow/payload-summary")

    echo -e "${GREEN}Response:${NC}"
    echo "$response" | jq . 2>/dev/null || echo "$response"
    echo
}

# Main execution
main() {
    print_header
    load_env
    configure_api
    
    while true; do
        show_main_menu
        read choice
        echo
        
        case $choice in
            1) github_webhook_guide ;;
            2) agent_management_menu ;;
            3) session_management_menu ;;
            4) view_howto_guides ;;
            5) system_status ;;
            6) story_generation_menu ;;
            7) qstash_integration_menu ;;
            8) workflow_engine_menu ;;
            9) payload_summaries_menu ;;
            10) echo -e "${GREEN}Goodbye!${NC}"; exit 0 ;;
            *) echo -e "${RED}Invalid option. Please choose 1-10.${NC}" ;;
        esac
        echo
    done
}

# Run if executed directly
if [[ "${BASH_SOURCE[0]}" == "${0}" ]]; then
    main "$@"
fi
