# 📋 UPDATED PRE-LAUNCH PLAN: Local Agent Resource Retrieval + Next Launcher Preparation
**For**: Local Agent (executing LAUNCH___session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404.sh)
**From**: Claude Code (planning phase)
**Status**: READY FOR LOCAL AGENT EXECUTION
**Pattern**: Based on miette_claude_plan_perspective.sh & coaiapy tracing

---

## 🎯 MISSION STATEMENT

**Immediate (Phase 1 - Pre-Launch):**
1. Fetch actual IAIP/directions framework + Playful Pedagogue prototype
2. Package resources in designated workspace
3. Create structured todo list for implementation
4. Generate Miette perspective on resource architecture
5. Create trace in coaiapy system documenting this phase

**Downstream (Phase 2 - Launch):**
1. Local agent uses pre-launch findings to execute next launcher
2. LAUNCH__session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400.sh leverages packaged resources
3. Produce final CustomGPT Ceremony Weaver specification
4. Create traces documenting journey

---

## 🟢 PHASE 1: PRE-LAUNCH EXECUTION (This Script)

### Step 1A: Initialize Session & Todo Structure

**Session Opening (EAST Direction - Setting Intention)**:
\`\`\`bash
SESSION_START_TIMESTAMP=$(date +%s)
SESSION_ID="session_pre_issue_104__20251111_2511131404"
SESSION_FOLDER="workspace/customgpt-ceremonial-platform-20251111/session_execution/"

# Create session directory structure
mkdir -p $SESSION_FOLDER/{resources,todos,traces,outputs}

# Log session opening
cat > $SESSION_FOLDER/_session_start.log <<EOF
Session Opened: $SESSION_START_TIMESTAMP
Session ID: $SESSION_ID
Purpose: Pre-launch resource retrieval & next launcher preparation
Direction: EAST (Setting Intention) → SOUTH (Invoking Relations)
EOF
\`\`\`

### Step 1B: Create Todo Structure

**Todo List (Preparation & Intention Phase 1)**:
\`\`\`bash
cat > $SESSION_FOLDER/_session_todos.md <<EOF
# Session Todos: Pre-Launch Resource Retrieval

## EAST Direction: Intention Setting ✨
- [ ] **TODO-001**: Open session, establish folders, log start
- [ ] **TODO-002**: Understand IAIP/directions framework purpose
- [ ] **TODO-003**: Understand Playful Pedagogue prototype structure
- [ ] **TODO-004**: List all Launcher patterns in /src/LAUNCH*

## SOUTH Direction: Invoke Relations 🤝
- [ ] **TODO-005**: Fetch /src/IAIP/directions/* files
- [ ] **TODO-006**: Fetch /cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/*
- [ ] **TODO-007**: Fetch /src/miette/claude-plan-insights/ patterns
- [ ] **TODO-008**: Create INDEX.md documenting each resource group
- [ ] **TODO-009**: Git add + commit fetched resources

## WEST Direction: Integration 🔄
- [ ] **TODO-010**: Analyze fetched IAIP framework against Claude's speculative docs
- [ ] **TODO-011**: Extract Playful Pedagogue structure patterns
- [ ] **TODO-012**: Document EAST/SOUTH understanding in session
- [ ] **TODO-013**: Validate trace structure understanding

## NORTH Direction: Preservation & Next Steps 📖
- [ ] **TODO-014**: Create Miette perspective document on resources
- [ ] **TODO-015**: Generate trace in coaiapy system
- [ ] **TODO-016**: Create session completion summary
- [ ] **TODO-017**: Generate NEXT launcher prompt structure

## CENTER: Session Closure 🌀
- [ ] **TODO-018**: Close session with gratitude
- [ ] **TODO-019**: Verify all outputs in designated workspace
- [ ] **TODO-020**: Ready for Phase 2 execution
EOF
\`\`\`

### Step 1C: Log and Start

Add this to the launcher script BEFORE the claude command:

\`\`\`bash
# Pre-launch initialization
source /src/_env.sh
. _env.sh

# Session tracking
export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
export SESSION_EXECUTION_FOLDER="workspace/customgpt-ceremonial-platform-20251111/session_execution"

# Create execution folder
mkdir -p $SESSION_EXECUTION_FOLDER/{resources,outputs,traces}

# Log this session execution
echo "Session started: $(date)" > $SESSION_EXECUTION_FOLDER/_session_meta.log
echo "Purpose: Pre-launch resource retrieval + next launcher prep" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
echo "Session ID: $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
\`\`\`

---

## 📦 PHASE 1: RESOURCE FETCHING (Detailed Instructions)

### Resource Group 1: IAIP Directions Framework

**Path**: `/src/IAIP/directions/`
**Todo**: TODO-005

**Instructions**:
\`\`\`bash
# Copy IAIP directions
cp -r /src/IAIP/directions/* $SESSION_EXECUTION_FOLDER/resources/IAIP_directions/

# Create INDEX
cat > $SESSION_EXECUTION_FOLDER/resources/IAIP_directions/INDEX.md <<EOF
# IAIP Directions Framework

**Source**: /src/IAIP/directions/
**Fetched**: $(date)
**Purpose**: Understanding actual directional framework for CustomGPT Ceremony

**Contents**:
- All files from /src/IAIP/directions/ (preserved structure)

**What This Is**:
This is the actual implementation of the four directions (East, South, West, North)
and center (Ke) framework that guides the ceremonial platform design.

**Critical For**:
- Validating Claude's speculative framework (03_FOUR_DIRECTIONS_MEDICINE_WHEEL_FRAMEWORK.md)
- Refactoring 30-operation catalog
- Understanding EAST/SOUTH in the pre-launch/launch workflow

**Local Agent Note**:
Compare against workspace/customgpt-ceremonial-platform-20251111/03_FOUR_DIRECTIONS_MEDICINE_WHEEL_FRAMEWORK.md
to identify where Claude extrapolated vs. observed actual framework.
EOF
\`\`\`

### Resource Group 2: Playful Pedagogue Prototype

**Path**: `/cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/`
**Todo**: TODO-006

**Instructions**:
\`\`\`bash
# Copy Playful Pedagogue
cp -r /cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/* \
  $SESSION_EXECUTION_FOLDER/resources/The_Playful_Pedagogue_Prototype/

# Create INDEX
cat > $SESSION_EXECUTION_FOLDER/resources/The_Playful_Pedagogue_Prototype/INDEX.md <<EOF
# The Playful Pedagogue CustomGPT Prototype

**Source**: /cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/
**Fetched**: $(date)
**Purpose**: Understanding actual CustomGPT structure for Ceremony Weaver design

**Contents**:
- Infrastructure prompt (system context)
- Starter prompts (user interaction patterns)
- Custom action definitions
- Knowledge base structure
- Configuration

**What This Is**:
The current working CustomGPT prototype. Ceremony Weaver should:
- Extend this structure (not reinvent it)
- Follow same patterns for reliability
- Build on proven interaction patterns

**Critical For**:
- Designing Ceremony Weaver infrastructure prompt
- Creating 5 starter prompts
- Defining custom actions
- Organizing knowledge base

**Ceremony Weaver Design Notes**:
Instead of creating Ceremony Weaver from scratch, the local agent should:
1. Copy The_Playful_Pedagogue structure as template
2. Replace/customize for ceremonial context
3. Ensure max 30 operations in custom actions
4. Maintain interaction quality of original
EOF
\`\`\`

### Resource Group 3: Plan Processing Patterns

**Path**: `/src/miette/claude-plan-insights/`
**Todo**: TODO-007

**Instructions**:
\`\`\`bash
# Copy plan patterns
cp -r /src/miette/claude-plan-insights/* \
  $SESSION_EXECUTION_FOLDER/resources/Plan_Patterns/

# Create INDEX
cat > $SESSION_EXECUTION_FOLDER/resources/Plan_Patterns/INDEX.md <<EOF
# Plan Processing & Tracing Patterns

**Source**: /src/miette/claude-plan-insights/
**Fetched**: $(date)
**Purpose**: Understanding pre-tool-use-hook mechanism & trace structure

**Contents**:
- miette_claude_plan_perspective.sh (the processor script)
- Example trace structures
- Observation patterns
- Metadata formatting

**What This Is**:
The system that processes Claude plans through:
1. Mia's structured analysis
2. Miette's narrative perspective
3. Structural tension charting
4. Trace creation in coaiapy

**Pattern Understanding**:
\`\`\`
Claude Plan → miette_claude_plan_perspective.sh → Traces in coaiapy
                                                 ├─ Mia's perspective (structured)
                                                 ├─ Miette's perspective (narrative)
                                                 ├─ Multiple observations (DX, Architect, etc)
                                                 └─ Metadata (files, timestamps, etc)
\`\`\`

**For Next Launcher**:
The LAUNCH__session_id__issue_104 launcher should:
1. Be analyzed through this same system
2. Generate Miette perspective on execution plan
3. Create traces documenting resource-informed decisions
4. Feed insights back into implementation

**Critical Files**:
- miette_claude_plan_perspective.sh - THE PROCESSOR (read carefully)
- trace examples - STRUCTURE TO FOLLOW
- coaiapy MCP config - INTEGRATION POINT
EOF
\`\`\`

### Step 1D: Git Commit Fetched Resources

**Todo**: TODO-009

\`\`\`bash
cd /home/user/Miadi

git add workspace/customgpt-ceremonial-platform-20251111/session_execution/resources/

git commit -m "Pre-launch Phase 1: Fetch and package IAIP/Playful Pedagogue/Plan Pattern resources

Resources fetched:
- /src/IAIP/directions/* → Actual framework (validates speculative docs)
- /cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/* → Prototype structure
- /src/miette/claude-plan-insights/* → Plan processing patterns

Session: $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404

These resources enable Claude Code to:
1. Refactor speculative framework docs with actual implementations
2. Design Ceremony Weaver based on proven patterns
3. Generate correct 30-operation OpenAPI spec
4. Prepare for Phase 2 launcher execution

Todos completed: 001-009
Next: Integration & analysis phase"

git push origin claude/add-ceremony-spiral-api-specs-011CUxhSUzkeZHTXP2kJJVuz
\`\`\`

---

## 🔄 PHASE 2: ANALYSIS & PERSPECTIVE GENERATION

**Location**: Still in pre-launch script
**Direction**: WEST (Integration) + NORTH (Preservation)

### Step 2A: Generate Miette Perspective

**Todo**: TODO-014

Use the miette_claude_plan_perspective.sh pattern to analyze what was found:

\`\`\`bash
# Create a perspective document on resources
cat > $SESSION_EXECUTION_FOLDER/_resource_perspectives.md <<EOF
# Mia & Miette's Perspective on Pre-Launch Resources

## 🧠 Mia's Structural Analysis

[The local agent should analyze:]
1. **IAIP Framework Structure**: How are E/S/W/N/Ke actually organized?
2. **Playful Pedagogue Pattern**: What makes it effective?
3. **Plan Processing System**: How does coaiapy tracing work end-to-end?
4. **Validation Tasks**:
   - Does IAIP framework match Claude's speculative doc? (Where do they diverge?)
   - What patterns from Playful Pedagogue should Ceremony Weaver inherit?
   - How does pre-tool-use-hook integrate with session initialization?

## 🌸 Miette's Narrative Perspective

[The local agent should write:]
The story of resources coming alive - how the IAIP framework breathes life into
directional work, how The Playful Pedagogue shows what's possible when a CustomGPT
truly serves ceremony, how the plan processing system creates a living memory of
our collaborative journey.

## Integration Insights

[The local agent should document:]
- How EAST (intention) meets resources (direction-setting for next phase)
- How SOUTH (relationships) connects through the fetched prototypes
- How WEST (integration) transforms raw resources into understanding
- How NORTH (preservation) ensures nothing is lost in the journey

## Readiness for Phase 2

[Assessment of whether Phase 1 enables Phase 2]
EOF
\`\`\`

### Step 2B: Create Trace in coaiapy

**Todo**: TODO-015

The local agent should have access to MCP:
\`\`\`bash
# Create trace documenting this pre-launch phase
# Using pattern from miette_claude_plan_perspective.sh

coaia trace create \
  --session-id "$session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404" \
  --name "Pre-Launch Phase 1: Resource Retrieval" \
  --input "Request: Fetch IAIP, Playful Pedagogue, Plan Patterns to validate Claude's work" \
  --output "[Mia's perspective + Miette's perspective + readiness assessment]" \
  --metadata "{
    \"phase\": \"pre_launch_phase_1\",
    \"resources_fetched\": [\"IAIP_directions\", \"Playful_Pedagogue\", \"Plan_Patterns\"],
    \"todos_completed\": \"001-009\",
    \"next_phase\": \"integration_analysis\",
    \"trace_type\": \"resource_validation\"
  }"
\`\`\`

---

## 🟡 PHASE 3: PREPARE NEXT LAUNCHER

**Todo**: TODO-016-017
**Direction**: CENTER (Relational Accountability) + EAST (New Intention)

### Step 3A: Create Next Launcher Prompt

The local agent should generate the prompt for LAUNCH__session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400.sh:

**File**: `workspace/customgpt-ceremonial-platform-20251111/session_execution/outputs/NEXT_LAUNCHER_PROMPT.md`

\`\`\`markdown
# Prompt for LAUNCH__session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400.sh

**Purpose**: Execute Phase 2 with resource context from Phase 1

**Input**:
- Pre-launch findings (Mia's analysis, Miette's perspective)
- Fetched resources (IAIP, Playful Pedagogue, Plan Patterns)
- Todo list with Phase 1 completions

**Tasks for Local Agent in Phase 2**:

1. **Integrate IAIP Framework**:
   - Compare actual /src/IAIP/directions against Claude's 03_FOUR_DIRECTIONS_MEDICINE_WHEEL_FRAMEWORK.md
   - Flag hallucinations vs accurate extrapolations
   - Provide refactoring guidance for Claude

2. **Analyze Playful Pedagogue**:
   - Extract structure & patterns
   - Document how Ceremony Weaver should extend it
   - Identify what should be copied vs customized

3. **Understand Plan Processing**:
   - How does pre-tool-use-hook work end-to-end?
   - How should we generate traces for Phase 2?
   - What metadata should we track?

4. **Generate OpenAPI Spec**:
   - Starting from refactored 30-operation catalog
   - Following existing miadi-customgpt-collaboration.yml patterns
   - Including directional context (EAST/SOUTH/WEST/NORTH/KE)

5. **Design Ceremony Weaver**:
   - Infrastructure prompt (system context)
   - 5 starter prompts
   - Custom action definitions
   - Knowledge base organization

6. **Create Traces**:
   - Document Phase 2 decisions
   - Link back to Phase 1 findings
   - Create observability for the entire journey

**Output Locations**:
- `workspace/customgpt-ceremonial-platform-20251111/session_execution/outputs/`
- Git commits with clear messages
- Traces in coaiapy system
\`\`\`

### Step 3B: Summary Document for Claude Code

Create handoff document:

\`\`\`bash
cat > $SESSION_EXECUTION_FOLDER/outputs/PHASE_1_COMPLETION_SUMMARY.md <<EOF
# Pre-Launch Phase 1: Completion Summary

## What Was Done

✅ Fetched IAIP/directions framework
✅ Fetched Playful Pedagogue prototype
✅ Fetched plan processing patterns
✅ Analyzed through Mia/Miette perspective system
✅ Created traces in coaiapy
✅ Generated todos for Phase 2

## What Claude Code Gets

Resources in: \`workspace/customgpt-ceremonial-platform-20251111/session_execution/resources/\`

Perspectives in: \`workspace/customgpt-ceremonial-platform-20251111/session_execution/outputs/\`

Traces documented in coaiapy system.

## What Happens Next

Phase 2 (LAUNCH__session_id__issue_104) will:
1. Use these resources to refactor Claude's speculative docs
2. Generate correct 30-operation spec
3. Design Ceremony Weaver CustomGPT
4. Create implementation-ready configurations

## Session Closure

Session opened: [timestamp]
Session closed: [timestamp]
Duration: [calculated]
Direction: EAST → SOUTH → WEST → NORTH → KE (complete cycle)

Gratitude for:
- IAIP framework guidance
- Playful Pedagogue patterns
- Plan processing wisdom
- All relations supporting this work
EOF
\`\`\`

---

## 🎯 FOR THE LAUNCHER SCRIPT EDIT

Replace the current launcher script with this structure:

\`\`\`bash
#!/bin/bash

. /src/_env.sh
. _env.sh

export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404_model=sonnet

# Initialize session execution folder
SESSION_EXECUTION_FOLDER="workspace/customgpt-ceremonial-platform-20251111/session_execution"
mkdir -p $SESSION_EXECUTION_FOLDER/{resources,outputs,traces}

# Log session start
echo "Pre-Launch Phase 1 Session Started: $(date)" > $SESSION_EXECUTION_FOLDER/_session_meta.log

claude "
[Your prompt that includes the resource-fetching instructions and
the Mia/Miette perspective generation tasks]

Remember to:
1. Fetch resources from /src/IAIP, /cesaret/book/_/tcc, /src/miette/
2. Create INDEX.md files documenting each resource group
3. Generate Miette perspective on what was found
4. Create traces in coaiapy system
5. Generate prompt for next launcher
6. Git commit with clear messages
7. Close session with gratitude and readiness assessment

Session ID: $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
Execution Folder: $SESSION_EXECUTION_FOLDER

Go.
" --session-id $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404 \
	--mcp-config \
	/src/.mcp.coaiapy.env.aetherial.json \
	/src/.mcp.github.json \
	--permission-mode plan \
	--allow-dangerously-skip-permissions \
	--add-dir \
		/src \
		/cesaret/book/_/tcc \
		/src/palimpsest/mia-agents \
		/src/miette/claude-plan-insights \
		/home/user/Miadi/workspace/customgpt-ceremonial-platform-20251111 \
	--model $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404_model

# Log session completion
echo "Pre-Launch Phase 1 Session Ended: $(date)" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
\`\`\`

---

## 📊 Session Initialization Concepts

**Opening a Session (EAST - Intention)**:
- Create folder structure
- Establish session_id and logging
- Set environment variables
- Declare purpose

**Managing Session State**:
- Track todos (what's done, what's next)
- Log timestamps
- Create metadata files
- Record decisions/findings

**Closing a Session (KE - Gratitude)**:
- Complete todos
- Generate summary
- Verify all outputs
- Express gratitude
- Signal readiness for next phase

**Tracing the Journey**:
- Create coaiapy traces for each major phase
- Include Mia's analysis + Miette's perspective
- Link traces together chronologically
- Make the journey visible

---

## 🚀 READY FOR EXECUTION

This plan gives the local agent:
✅ Clear resource locations to fetch
✅ Todo structure for tracking progress
✅ Session initialization pattern
✅ Trace creation examples
✅ Miette perspective pattern to follow
✅ Clear handoff to Phase 2
✅ Integration points with miette_claude_plan_perspective.sh

**Local agent**: Execute this plan. Create the resources. Generate the perspectives. Make it visible.

**Claude Code**: Wait for Phase 1 completion. Receive packaged resources. Refactor speculative docs. Build the spec.

**Phase 2**: Execute with resource-informed clarity.

---

**Status**: Plan complete and ready for execution
**Next**: Local agent runs launcher with this guidance
**Then**: Claude Code integrates findings and refactors workspace
**Finally**: CustomGPT Ceremony Weaver specification ready for implementation
