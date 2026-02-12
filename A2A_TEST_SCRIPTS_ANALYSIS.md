# 📋 Test Script Analysis & A2A Integration Plan

**Date**: January 16, 2026  
**Analysis of**: `test-agent-communication.sh`, `test-workflow-core.sh`, `workflow-cli.sh`  
**Context**: How do these relate to A2A? Are they deprecated? What needs upgrading?

---

## 🔍 Executive Summary

| Script | Status | A2A Relevance | Action |
|--------|--------|---------------|--------|
| **test-agent-communication.sh** | ⚠️ Prototype (never fully worked) | **FOUNDATIONAL** - This is what A2A is meant to fix | Major refactor required |
| **test-workflow-core.sh** | ✅ Functional | Complementary testing | Minor updates needed |
| **workflow-cli.sh** | ✅ Functional | Complementary tool | Integration point |

**Verdict**: None are deprecated. All are **foundational patterns that A2A upgrades and operationalizes**.

---

## 📂 Script 1: `test-agent-communication.sh`

### Current State (Lines 1-170)

\`\`\`bash
# Tests inter-agent communication patterns

# Key functions:
test_agent_communication()        # Register 3 agents, simulate workflow
test_event_polling()              # Agents polling for messages
test_workflow_state()             # State management across agents
\`\`\`

### What It Tries to Do

\`\`\`
Agent A (analyzer)
  → Stores analysis results in memory
  → Notifies Agent B via workflow notification
    ↓
Agent B (processor)  
  → Retrieves analysis
  → Processes it
  → Notifies Agent C via workflow notification
    ↓
Agent C (notifier)
  → Executes final step
\`\`\`

### Problems (Why It Never Fully Worked)

1. **No shared trace**: Each agent operates independently
   - No way to correlate A's work to B's work to C's work
   - Humans can't see the flow
   - AI agents can't prove causality

2. **Polling-based, not event-driven**:
   \`\`\`bash
   # Current pattern:
   Agent B: "Are there messages for me?"  (polling loop)
   Agent B: "Still waiting..."
   Agent B: "Got one!"
   \`\`\`
   - Inefficient (Agent B wastes resources)
   - No guaranteed ordering
   - Agent doesn't know when to stop polling

3. **No structured logging**:
   - Sends `workflow/notify` events
   - But no way to query "Show me all messages Agent B received"
   - No way to filter by traceId

4. **Memory keys are flat**:
   \`\`\`bash
   # Current: 
   agent:results:analysis:$timestamp     # Lost after TTL expires
   
   # Needed:
   ncp:message:{traceId}:{messageId}     # Queryable, persistent
   traceId:correlate:{agent_a}:{agent_b} # Links messages to trace
   \`\`\`

### How A2A Fixes This

✅ **Structured messages** with traceId  
✅ **Redis queue** (LPUSH/LPOP) instead of polling  
✅ **Shared trace** visible to all agents  
✅ **Metadata** (from, to, type, payload)  

### Required Upgrades

#### 1. Replace memory-based communication with A2A broker

**Before**:
\`\`\`bash
# Store result in memory
curl -X POST "$API_BASE_URL/api/memory" \
  -d "{\"key\":\"agent:results:analysis:$timestamp\",\"value\":\"...\"}"

# Agent B polls memory
curl -X GET "$API_BASE_URL/api/memory?key=agent:results:analysis:$timestamp"
\`\`\`

**After** (with A2A):
\`\`\`bash
# Import A2A broker
source ./lib/a2a-message-broker.sh

# Send message
sendMessage "agent-alpha" "agent-beta" "analysis_complete" \
  "{\"result\": \"...\", \"traceId\": \"$TRACE_ID\"}"

# Agent B receives (no polling needed)
getMessages "agent-beta"
\`\`\`

#### 2. Add trace correlation

**Before**:
\`\`\`bash
# No tracing at all
\`\`\`

**After** (with A2A):
\`\`\`bash
source ./lib/a2a-tracer.sh

TRACE_ID="workflow-$(uuidgen)"
initializeTrace "$TRACE_ID" "system"

logAgentStart "$TRACE_ID" "agent-alpha" "analysis" "Analyze code"
# ... agent runs ...
logAgentComplete "$TRACE_ID" "agent-alpha" "$result"

logMessageSend "$TRACE_ID" "agent-alpha" "agent-beta" "analysis_complete" "$result"
# ... Agent B receives ...
logMessageReceive "$TRACE_ID" "agent-beta" "$message_id" "analysis_complete"

logTraceComplete "$TRACE_ID" "success" "$summary"
\`\`\`

#### 3. Refactor test function

\`\`\`bash
# Replace test_agent_communication() with A2A-native version

test_a2a_agent_communication() {
  local TRACE_ID="a2a-test-$(date +%s)"
  
  # Initialize trace (visible to all)
  initializeTrace "$TRACE_ID" "test-system"
  
  # Agent A: Execute task
  logAgentStart "$TRACE_ID" "$AGENT_A" "analysis" "Analyze data"
  local resultA=$(analyze_data)
  logAgentComplete "$TRACE_ID" "$AGENT_A" "$resultA"
  
  # Agent A sends to Agent B
  sendMessage "$AGENT_A" "$AGENT_B" "analysis_complete" \
    "{\"data\": \"$resultA\", \"traceId\": \"$TRACE_ID\"}"
  logMessageSend "$TRACE_ID" "$AGENT_A" "$AGENT_B" "analysis_complete" "$resultA"
  
  # Agent B retrieves
  local messages=$(getMessages "$AGENT_B")
  logMessageReceive "$TRACE_ID" "$AGENT_B" "$(echo $messages | jq -r '.[0].id')" "analysis_complete"
  
  # Agent B processes
  local resultB=$(process_message "$messages")
  
  # Complete trace
  logTraceComplete "$TRACE_ID" "success" "{\"processed\": true}"
  
  echo "✅ A2A flow complete. Trace ID: $TRACE_ID"
  echo "   View logs: grep '$TRACE_ID' /src/logs.miadi.log | jq"
}
\`\`\`

---

## 📂 Script 2: `test-workflow-core.sh`

### Current State (Lines 1-330)

\`\`\`bash
# Tests 10 core workflow features:
# 1. API Connectivity
# 2. HOWTO Endpoint
# 3. Agent Registration
# 4. Agent Event Checking
# 5. Agent Listing
# 6. Workflow Notifications
# 7. Workflow Listing
# 8. Memory API Integration
# 9. Authentication Security
# 10. Error Handling
\`\`\`

### Status: ✅ Still Relevant

This script tests the **infrastructure layer** that A2A depends on:
- ✅ API connectivity
- ✅ Memory API (Redis backend)
- ✅ Authentication
- ✅ Agent registration

**These don't need to change** because A2A adds a layer on top of them.

### Minor Updates Needed

#### 1. Add A2A Tests

After Test 10, add:

\`\`\`bash
test_a2a_message_passing() {
  echo -e "${BLUE}Test 11: A2A Message Passing${NC}"
  
  TEST_TRACE_ID="a2a-test-$(date +%s)"
  TEST_AGENT_FROM="test-agent-1-$TEST_TRACE_ID"
  TEST_AGENT_TO="test-agent-2-$TEST_TRACE_ID"
  
  # Send message
  response=$(curl -s -X POST \
    -H "Authorization: Bearer $AUTH_TOKEN" \
    -H "Content-Type: application/json" \
    -d "{
      \"from\": \"$TEST_AGENT_FROM\",
      \"to\": \"$TEST_AGENT_TO\",
      \"type\": \"test_message\",
      \"payload\": {\"test\": true},
      \"traceId\": \"$TEST_TRACE_ID\"
    }" \
    "$API_BASE_URL/api/a2a/message")
  
  if echo "$response" | jq -e '.id' > /dev/null 2>&1; then
    pass_test "A2A message sent successfully"
  else
    fail_test "A2A message send failed: $response"
  fi
}

test_a2a_trace_correlation() {
  echo -e "${BLUE}Test 12: A2A Trace Correlation${NC}"
  
  TEST_TRACE_ID="trace-$(uuidgen)"
  
  # Check if trace was logged
  response=$(curl -s -X GET \
    -H "Authorization: Bearer $AUTH_TOKEN" \
    "$API_BASE_URL/api/a2a/trace?traceId=$TEST_TRACE_ID")
  
  if echo "$response" | jq -e '.entries | length' > /dev/null 2>&1; then
    pass_test "A2A trace correlation working"
  else
    fail_test "A2A trace not found"
  fi
}
\`\`\`

#### 2. Update Test Results Summary

\`\`\`bash
# Add to print_results():
echo -e "${BLUE}A2A System:${NC}"
echo -e "  Test 11: A2A Message Passing"
echo -e "  Test 12: A2A Trace Correlation"
\`\`\`

---

## 📂 Script 3: `workflow-cli.sh`

### Current State (Lines 1-380)

\`\`\`bash
# Interactive CLI with menus:
# 1. GitHub Webhook Setup Guide
# 2. Agent Management
# 3. View HOWTO Guides
# 4. System Status
# 5. Exit
\`\`\`

### Status: ✅ Still Relevant

This is a **user-facing tool** for interactive agent management. A2A doesn't conflict—it enhances it.

### Integration Points

#### 1. Add A2A Demo Command

In `agent_management_menu()`, add new option:

\`\`\`bash
5) test_a2a_workflow ;;
\`\`\`

\`\`\`bash
test_a2a_workflow() {
    echo -e "${PURPLE}Test A2A Agent Workflow${NC}"
    echo "========================"
    echo
    echo "This demonstrates agents communicating through A2A message broker."
    echo
    
    TRACE_ID="demo-$(date +%s)"
    AGENT_A="analyzer-demo-$TRACE_ID"
    AGENT_B="processor-demo-$TRACE_ID"
    
    echo -e "${YELLOW}Step 1: Agent A analyzes data and sends result...${NC}"
    curl -s -X POST \
      -H "Authorization: Bearer $AUTH_TOKEN" \
      -H "Content-Type: application/json" \
      -d "{
        \"from\": \"$AGENT_A\",
        \"to\": \"$AGENT_B\",
        \"type\": \"analysis_result\",
        \"payload\": {\"analysis\": \"Code quality looks good\"},
        \"traceId\": \"$TRACE_ID\"
      }" \
      "$API_BASE_URL/api/a2a/message" | jq .
    
    echo
    echo -e "${YELLOW}Step 2: Agent B retrieves message...${NC}"
    curl -s -X GET \
      -H "Authorization: Bearer $AUTH_TOKEN" \
      "$API_BASE_URL/api/a2a/messages?agentId=$AGENT_B" | jq .
    
    echo
    echo -e "${YELLOW}Step 3: View complete trace...${NC}"
    curl -s -X GET \
      -H "Authorization: Bearer $AUTH_TOKEN" \
      "$API_BASE_URL/api/a2a/trace?traceId=$TRACE_ID" | jq .
    
    echo
    echo -e "${GREEN}✅ A2A workflow complete!${NC}"
    echo "Trace ID: $TRACE_ID"
}
\`\`\`

#### 2. Add A2A Status to System Status

\`\`\`bash
system_status() {
    # ... existing checks ...
    
    echo -e "${BLUE}4. A2A Message Broker${NC}"
    response=$(curl -s -o /dev/null -w "%{http_code}" \
      -H "Authorization: Bearer $AUTH_TOKEN" \
      "$API_BASE_URL/api/a2a/health")
    
    if [[ "$response" == "200" ]]; then
        echo -e "   ${GREEN}✓ A2A broker operational${NC}"
    else
        echo -e "   ${YELLOW}⚠ A2A broker status: HTTP $response${NC}"
    fi
}
\`\`\`

---

## 🚀 Integration Roadmap

### Week 1: Upgrade test-agent-communication.sh
- [ ] Refactor to use A2A broker instead of memory polling
- [ ] Add trace correlation
- [ ] Test newsessionuuid → parent→child A2A handoff
- [ ] Verify shared traceId through entire flow

### Week 2: Enhance test-workflow-core.sh
- [ ] Add Test 11: A2A Message Passing
- [ ] Add Test 12: A2A Trace Correlation
- [ ] Update test results to include A2A
- [ ] Verify all tests pass with A2A running

### Week 3: Integrate workflow-cli.sh
- [ ] Add A2A demo command
- [ ] Add A2A status to system check
- [ ] Test interactive workflow through CLI
- [ ] Document new CLI options

### Week 4: Documentation & Examples
- [ ] Create A2A agent examples (analyzer, processor, weaver)
- [ ] Document message payload structure
- [ ] Create debugging guide (how to inspect messages/traces)
- [ ] Add to kids docs as "Agent Communication 201"

---

## 📊 Comparison: Before vs. After A2A

### Before A2A (test-agent-communication.sh Original)

\`\`\`
Agent A                          Agent B                          Agent C
  │                               │                               │
  ├─ Store in memory              │                               │
  │  agent:results:analysis:123   │                               │
  │                               │                               │
  ├─ Send "analysis_complete"     │                               │
  │  workflow event               │                               │
  │                               │                               │
  │                        ┌──────┤ Poll: "Any messages?"         │
  │                        │      │ (sleep 2; retry)              │
  │                        │      │                               │
  │                        │      ├─ Get from memory              │
  │                        │      │  agent:results:analysis:123   │
  │                        │      │                               │
  │                        │      ├─ Store processed result       │
  │                        │      │  agent:results:processing:124 │
  │                        │      │                               │
  │                        │      ├─ Send "processing_complete"   │
  │                        │      │  workflow event               │
  │                        │      │                        ┌──────┤
  │                        │      │                        │      │
  │                        │      │                        │      ├─ Poll and wait
  │                        │      │                        │      │
  │                        │      │                        │      ├─ Eventually get it
  │                        │      │                        │      │
  ❌ No trace showing flow
  ❌ No visibility into what Agent A did for Agent B
  ❌ No way to prove A→B→C causality
  ❌ Agent B wastes resources polling
\`\`\`

### After A2A (Upgraded)

\`\`\`
shared trace: trace-abc-123

Agent A                          Agent B                          Agent C
  │                               │                               │
  ├─ logAgentStart()              │                               │
  │  Send message via A2A         │                               │
  │  {"from":"A","to":"B"}        │                               │
  │  logMessageSend()             │                               │
  │                        ┌──────┤ getMessages() (immediate)    │
  │                        │      │ logMessageReceive()          │
  │                        │      │                              │
  │                        │      ├─ logAgentStart()            │
  │                        │      │  Send message via A2A       │
  │                        │      │  {"from":"B","to":"C"}      │
  │                        │      │  logMessageSend()           │
  │                        │      │                       ┌──────┤
  │                        │      │                       │      │
  │                        │      │                       │      ├─ getMessages() (immediate)
  │                        │      │                       │      │ logMessageReceive()
  │                        │      │                       │      │
  │                        │      │                       │      ├─ Process complete
  │                        │      │                       │      │ logAgentComplete()
  │                        │      │                       │      │
  ├─ logAgentComplete()
  │ logTraceComplete()
  │
  
  ✅ Single trace shows entire A→B→C flow
  ✅ Each message has structured metadata
  ✅ Humans see readable trace in logs
  ✅ AI agents can parse traceId + messageId
  ✅ No polling needed (event-driven)
  ✅ Causality is clear and provable
\`\`\`

---

## 📝 Verdict

| Script | Keep? | Refactor? | A2A Ready? |
|--------|-------|-----------|-----------|
| **test-agent-communication.sh** | ✅ YES | 🔧 **MAJOR** | 🚧 After refactor |
| **test-workflow-core.sh** | ✅ YES | ✏️ Minor | ✅ With additions |
| **workflow-cli.sh** | ✅ YES | ✏️ Minor | ✅ With integration |

**Timeline**: All three can be A2A-ready within 2-3 weeks.

---

## 🔗 Related Issues
- #20 - Agent Workflow System (parent)
- #22 - test-agent-communication.sh (this script)
- #23 - workflow-cli.sh (this script)
- #25 - test-workflow-core.sh (this script)
- #115 - newsessionuuid (benefits from A2A)
- #148 - Narrative Bridge (produces messages for A2A)
