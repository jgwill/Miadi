#!/bin/bash

# Spiral Memory CLI Utility
# Interactive tool for navigating and managing spiral memories
# Connects to the Miadi API server

set -euo pipefail

# Configuration
API_URL="${MIADI_API_URL:-http://localhost:3333}"
PARTICIPANT="${MIADI_PARTICIPANT:-user}"

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
BLUE='\033[0;34m'
PURPLE='\033[0;35m'
CYAN='\033[0;36m'
NC='\033[0m' # No Color

# Helper functions
print_header() {
    echo -e "${PURPLE}╔════════════════════════════════════════╗${NC}"
    echo -e "${PURPLE}║     🌀 Spiral Memory Navigator      ║${NC}"
    echo -e "${PURPLE}╚════════════════════════════════════════╝${NC}"
    echo ""
}

print_menu() {
    echo -e "${CYAN}Main Menu:${NC}"
    echo -e "  ${GREEN}1${NC}) Store memory"
    echo -e "  ${GREEN}2${NC}) Retrieve memory"
    echo -e "  ${GREEN}3${NC}) Spiral descent (recursive navigation)"
    echo -e "  ${GREEN}4${NC}) Recent memories"
    echo -e "  ${GREEN}5${NC}) Pattern search"
    echo -e "  ${GREEN}6${NC}) Statistics"
    echo -e "  ${GREEN}7${NC}) List all keys"
    echo -e "  ${GREEN}8${NC}) Queue for review (seven-generation)"
    echo -e "  ${GREEN}9${NC}) Help"
    echo -e "  ${GREEN}0${NC}) Exit"
    echo ""
}

# API call helper
api_call() {
    local method=$1
    local endpoint=$2
    local data=${3:-}
    
    if [ -n "$data" ]; then
        curl -s -X "$method" \
            -H "Content-Type: application/json" \
            -d "$data" \
            "${API_URL}${endpoint}"
    else
        curl -s -X "$method" "${API_URL}${endpoint}"
    fi
}

# 1. Store memory
store_memory() {
    echo -e "${CYAN}=== Store Memory ===${NC}"
    echo ""
    
    read -p "Namespace (e.g., Story, Diary, Agent): " namespace
    read -p "Topic/Key: " topic
    read -p "Content (JSON string or text): " content
    read -p "Agent (default: ava): " agent
    agent=${agent:-ava}
    
    # Try to parse as JSON, otherwise wrap in quotes
    if echo "$content" | jq . >/dev/null 2>&1; then
        value="$content"
    else
        value="\"$content\""
    fi
    
    data=$(cat <<EOF
{
  "namespace": "$namespace",
  "topic": "$topic",
  "value": $value,
  "metadata": {
    "participant": "$PARTICIPANT",
    "agent": "$agent"
  }
}
EOF
)
    
    echo -e "${YELLOW}Storing...${NC}"
    result=$(api_call POST "/api/memory/spiral" "$data")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        key=$(echo "$result" | jq -r '.key')
        echo -e "${GREEN}✓ Stored successfully${NC}"
        echo -e "  Key: ${BLUE}$key${NC}"
    else
        echo -e "${RED}✗ Failed to store${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 2. Retrieve memory
retrieve_memory() {
    echo -e "${CYAN}=== Retrieve Memory ===${NC}"
    echo ""
    
    read -p "Key to retrieve: " key
    
    echo -e "${YELLOW}Retrieving...${NC}"
    result=$(api_call GET "/api/memory/spiral?key=$key")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        echo -e "${GREEN}✓ Retrieved successfully${NC}"
        echo "$result" | jq '.memory'
    else
        echo -e "${RED}✗ Not found${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 3. Spiral descent
spiral_descent() {
    echo -e "${CYAN}=== Spiral Descent ===${NC}"
    echo ""
    
    read -p "Root key: " key
    read -p "Max depth (default: 3): " depth
    depth=${depth:-3}
    read -p "Flatten? (y/n, default: n): " flatten
    flatten_param=""
    if [ "$flatten" = "y" ]; then
        flatten_param="&flatten=true"
    fi
    
    echo -e "${YELLOW}Descending...${NC}"
    result=$(api_call GET "/api/memory/spiral?descend=$key&maxDepth=$depth$flatten_param")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        count=$(echo "$result" | jq '.count')
        echo -e "${GREEN}✓ Found $count related memories${NC}"
        echo "$result" | jq '.memories'
    else
        echo -e "${RED}✗ Failed${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 4. Recent memories
recent_memories() {
    echo -e "${CYAN}=== Recent Memories ===${NC}"
    echo ""
    
    read -p "Namespace (e.g., Story, Diary): " namespace
    read -p "Limit (default: 10): " limit
    limit=${limit:-10}
    
    echo -e "${YELLOW}Retrieving...${NC}"
    result=$(api_call GET "/api/memory/spiral?recent=$namespace&limit=$limit")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        count=$(echo "$result" | jq '.count')
        echo -e "${GREEN}✓ Found $count recent memories${NC}"
        echo "$result" | jq '.memories[] | {key: .key, timestamp: .metadata.timestamp}'
    else
        echo -e "${RED}✗ Failed${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 5. Pattern search
pattern_search() {
    echo -e "${CYAN}=== Pattern Search ===${NC}"
    echo ""
    
    echo "Examples:"
    echo "  Story.*            - All stories"
    echo "  Story.auth*        - Stories about authentication"
    echo "  Diary.user.migwech.* - All closing reflections"
    echo ""
    
    read -p "Pattern: " pattern
    
    echo -e "${YELLOW}Searching...${NC}"
    result=$(api_call GET "/api/memory/spiral?pattern=$(printf %s "$pattern" | jq -sRr @uri)")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        count=$(echo "$result" | jq '.count')
        echo -e "${GREEN}✓ Found $count matching keys${NC}"
        echo "$result" | jq -r '.memories[].key'
    else
        echo -e "${RED}✗ Failed${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 6. Statistics
get_statistics() {
    echo -e "${CYAN}=== Memory Statistics ===${NC}"
    echo ""
    
    read -p "Namespace (e.g., Story, Diary, or * for all): " namespace
    
    echo -e "${YELLOW}Calculating...${NC}"
    result=$(api_call GET "/api/memory/spiral?stats=$namespace")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        echo -e "${GREEN}✓ Statistics retrieved${NC}"
        echo "$result" | jq '.stats'
    else
        echo -e "${RED}✗ Failed${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 7. List all keys
list_keys() {
    echo -e "${CYAN}=== List All Keys ===${NC}"
    echo ""
    
    read -p "Pattern filter (or * for all): " pattern
    pattern=${pattern:-*}
    
    echo -e "${YELLOW}Listing...${NC}"
    result=$(api_call GET "/api/memory/spiral?pattern=$(printf %s "$pattern" | jq -sRr @uri)")
    
    if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
        count=$(echo "$result" | jq '.count')
        echo -e "${GREEN}✓ Found $count keys${NC}"
        echo "$result" | jq -r '.memories[].key' | sort
    else
        echo -e "${RED}✗ Failed${NC}"
        echo "$result" | jq .
    fi
    echo ""
}

# 8. Queue for review
queue_review() {
    echo -e "${CYAN}=== Queue for Seven-Generation Review ===${NC}"
    echo ""
    echo -e "${YELLOW}Note: This does NOT delete immediately.${NC}"
    echo -e "${YELLOW}Memory is queued for future review.${NC}"
    echo ""
    
    read -p "Key to queue: " key
    read -p "Are you sure? (yes/no): " confirm
    
    if [ "$confirm" = "yes" ]; then
        echo -e "${YELLOW}Queueing...${NC}"
        result=$(api_call DELETE "/api/memory/spiral?key=$key")
        
        if echo "$result" | jq -e '.success' >/dev/null 2>&1; then
            echo -e "${GREEN}✓ Queued for review${NC}"
            echo "$result" | jq .
        else
            echo -e "${RED}✗ Failed${NC}"
            echo "$result" | jq .
        fi
    else
        echo "Cancelled."
    fi
    echo ""
}

# 9. Help
show_help() {
    echo -e "${CYAN}=== Help ===${NC}"
    echo ""
    echo "This tool helps you navigate and manage spiral memories."
    echo ""
    echo "Spiral Memory Pattern:"
    echo "  {namespace}.{topic}.{timestamp}"
    echo ""
    echo "Namespaces:"
    echo "  - Story      - Generated stories"
    echo "  - Diary      - Ceremonial diary entries"
    echo "  - Workspace  - Project workspace data"
    echo "  - Agent      - Agent-specific memories"
    echo "  - Session    - Session data"
    echo ""
    echo "Ceremonial Phases:"
    echo "  - miigwechiwendam  - Sacred Space"
    echo "  - nindokendaan     - Research"
    echo "  - ningwaab         - Integration"
    echo "  - nindoodam        - Expression"
    echo "  - migwech          - Closing"
    echo ""
    echo "Configuration:"
    echo "  Set MIADI_API_URL to point to your server"
    echo "  Set MIADI_PARTICIPANT to change participant ID"
    echo ""
    echo "Current config:"
    echo "  API URL: $API_URL"
    echo "  Participant: $PARTICIPANT"
    echo ""
}

# Main loop
main() {
    # Check dependencies
    if ! command -v jq &> /dev/null; then
        echo -e "${RED}Error: jq is required but not installed.${NC}"
        echo "Install with: sudo apt-get install jq"
        exit 1
    fi
    
    if ! command -v curl &> /dev/null; then
        echo -e "${RED}Error: curl is required but not installed.${NC}"
        exit 1
    fi
    
    # Check API connection
    if ! curl -s --connect-timeout 2 "$API_URL/api/health" &>/dev/null; then
        echo -e "${YELLOW}Warning: Cannot connect to API at $API_URL${NC}"
        echo "Set MIADI_API_URL environment variable to correct server URL"
        echo ""
    fi
    
    print_header
    
    while true; do
        print_menu
        read -p "Choose option: " choice
        echo ""
        
        case $choice in
            1) store_memory ;;
            2) retrieve_memory ;;
            3) spiral_descent ;;
            4) recent_memories ;;
            5) pattern_search ;;
            6) get_statistics ;;
            7) list_keys ;;
            8) queue_review ;;
            9) show_help ;;
            0) 
                echo -e "${GREEN}Goodbye!${NC}"
                exit 0
                ;;
            *)
                echo -e "${RED}Invalid option${NC}"
                echo ""
                ;;
        esac
        
        read -p "Press Enter to continue..."
        clear
        print_header
    done
}

# Run main if executed directly
if [ "${BASH_SOURCE[0]}" = "${0}" ]; then
    main "$@"
fi
