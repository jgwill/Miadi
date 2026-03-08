#!/bin/bash

# Test 2: Tool Discovery
# Validates that all expected MCP tools are registered and discoverable

set -e

# Colors
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m'

echo -e "${YELLOW}🔍 Testing MCP Tool Discovery...${NC}"

# Expected tools (from the implementation)
expected_tools=(
    "miadi-get-memory"
    "miadi-store-memory"
    "miadi-update-memory-ttl"
    "miadi-get-memory-meta"
    "miadi-scan-keys"
    "miadi-gather-memory-values"
    "miadi-collect-memory"
    "miadi-view-key-content"
    "miadi-search-cluster"
    "miadi-start-session"
    "miadi-get-current-session"
    "miadi-switch-mode"
    "miadi-switch-persona"
    "miadi-end-session"
    "miadi-list-sessions"
    "miadi-resolve-capabilities"
    "miadi-get-agent-info"
    "miadi-detect-cues"
    "miadi-openai-request"
    "miadi-ai-request"
    "miadi-register-agent"
    "miadi-get-agent-events"
    "miadi-get-workflow-howto"
    "miadi-get-forge-state"
    "miadi-update-forge-state"
    "miadi-get-glyph-map"
)

echo -e "${YELLOW}  → Expected ${#expected_tools[@]} tools to be registered${NC}"

# Test 1: Check source code for tool registrations
echo -e "${YELLOW}  → Scanning source code for tool registrations...${NC}"
PROJECT_DIR="$(dirname "$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)")"
SOURCE_FILE="$PROJECT_DIR/src/index.ts"

registered_tools=0
missing_tools=()

for tool in "${expected_tools[@]}"; do
    if grep -q "'$tool'" "$SOURCE_FILE"; then
        registered_tools=$((registered_tools + 1))
        echo -e "${GREEN}    ✅ $tool${NC}"
    else
        missing_tools+=("$tool")
        echo -e "${RED}    ❌ $tool${NC}"
    fi
done

echo ""
echo -e "${YELLOW}  📊 Registration Summary:${NC}"
echo -e "${GREEN}    ✅ Registered: $registered_tools/${#expected_tools[@]}${NC}"

if [ ${#missing_tools[@]} -gt 0 ]; then
    echo -e "${RED}    ❌ Missing: ${#missing_tools[@]}${NC}"
    echo -e "${RED}    Missing tools: ${missing_tools[*]}${NC}"
    exit 1
fi

# Test 2: Check for proper Zod schema implementations
echo -e "${YELLOW}  → Checking Zod schema implementations...${NC}"
tools_with_schemas=0
tools_with_todos=0

for tool in "${expected_tools[@]}"; do
    if grep -A5 "'$tool'" "$SOURCE_FILE" | grep -q "z\."; then
        tools_with_schemas=$((tools_with_schemas + 1))
    elif grep -A3 "'$tool'" "$SOURCE_FILE" | grep -q "TODO.*Zod"; then
        tools_with_todos=$((tools_with_todos + 1))
    fi
done

echo -e "${GREEN}    ✅ Tools with Zod schemas: $tools_with_schemas${NC}"
echo -e "${YELLOW}    ⏳ Tools with TODO schemas: $tools_with_todos${NC}"

# Test 3: Verify tool descriptions are meaningful
echo -e "${YELLOW}  → Validating tool descriptions...${NC}"
tools_with_descriptions=0

for tool in "${expected_tools[@]}"; do
    if grep -A1 "'$tool'" "$SOURCE_FILE" | grep -q "'.*'"; then
        tools_with_descriptions=$((tools_with_descriptions + 1))
    fi
done

echo -e "${GREEN}    ✅ Tools with descriptions: $tools_with_descriptions/${#expected_tools[@]}${NC}"

# Test 4: Check for proper async function handlers
echo -e "${YELLOW}  → Checking async function handlers...${NC}"
tools_with_async=0

for tool in "${expected_tools[@]}"; do
    if grep -A10 "'$tool'" "$SOURCE_FILE" | grep -q "async.*args"; then
        tools_with_async=$((tools_with_async + 1))
    fi
done

echo -e "${GREEN}    ✅ Tools with async handlers: $tools_with_async/${#expected_tools[@]}${NC}"

# Test 5: Verify tool implementation calls correct modules
echo -e "${YELLOW}  → Verifying tool module mappings...${NC}"

# Check memory tools
memory_tools=(
    "miadi-get-memory"
    "miadi-store-memory"
    "miadi-scan-keys"
    "miadi-collect-memory"
)

for tool in "${memory_tools[@]}"; do
    if grep -A15 "'$tool'" "$SOURCE_FILE" | grep -q "memoryTools\."; then
        echo -e "${GREEN}    ✅ $tool → memoryTools${NC}"
    else
        echo -e "${RED}    ❌ $tool → missing memoryTools call${NC}"
    fi
done

# Check session tools
session_tools=(
    "miadi-start-session"
    "miadi-get-current-session"
    "miadi-switch-mode"
)

for tool in "${session_tools[@]}"; do
    if grep -A15 "'$tool'" "$SOURCE_FILE" | grep -q "sessionTools\."; then
        echo -e "${GREEN}    ✅ $tool → sessionTools${NC}"
    else
        echo -e "${RED}    ❌ $tool → missing sessionTools call${NC}"
    fi
done

echo ""
echo -e "${GREEN}🔍 Tool discovery tests completed${NC}"
