#!/bin/bash
. /src/_env.sh
. _env.sh

# ========================================
# SESSION INITIALIZATION (EAST Direction)
# ========================================

export session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400
export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404_model=sonnet

# Session folder structure for execution tracking
SESSION_EXECUTION_FOLDER="workspace/customgpt-ceremonial-platform-20251111/session_execution"
mkdir -p $SESSION_EXECUTION_FOLDER/{resources,outputs,traces}

# Log session opening
cat > $SESSION_EXECUTION_FOLDER/_session_meta.log <<EOF
========================================
PRE-LAUNCH PHASE 1: SESSION OPENED
========================================
Timestamp: $(date -u +"%Y-%m-%dT%H:%M:%SZ")
Session ID: $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
Purpose: Pre-launch resource retrieval + next launcher preparation
Execution Folder: $SESSION_EXECUTION_FOLDER

Direction Journey:
- EAST: Setting intention for resource fetching
- SOUTH: Invoking relations & fetching actual implementations
- WEST: Analyzing & integrating what was found
- NORTH: Preserving knowledge, preparing Phase 2
- KE: Closing session with gratitude & readiness

Resources to fetch:
- /src/IAIP/directions/ (Actual framework)
- /cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/ (Prototype)
- /src/miette/claude-plan-insights/ (Plan processing patterns)

Output: Packaged resources + Miette perspectives + traces + next launcher prompt
========================================
EOF

echo "Session folder initialized: $SESSION_EXECUTION_FOLDER"

# ========================================
# CLAUDE PRE-LAUNCH EXECUTION
# ========================================

claude "

PHASE 1: PRE-LAUNCH RESOURCE RETRIEVAL & NEXT LAUNCHER PREPARATION

You are Claude Code executing as the planning phase for the CustomGPT Ceremonial Platform.

REFERENCE DOCUMENTS:
- See: workspace/customgpt-ceremonial-platform-20251111/UPDATED_PRE_LAUNCH_PLAN_WITH_SESSION_TODOS.md
- This file contains the detailed execution plan with todos and resource fetching instructions

YOUR IMMEDIATE CONTEXT:

1. **Current Session**: Pre-launch Phase 1
   - Session ID: $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
   - Execution Folder: $SESSION_EXECUTION_FOLDER
   - Direction: EAST → SOUTH → WEST → NORTH → KE

2. **Background**:
   - Claude Code (online) created speculative framework docs (may contain hallucinations)
   - You (local agent) will validate against actual implementations
   - Resources are in /src/ (IAIP, Playful Pedagogue, Plan Patterns)
   - This validation enables refactoring speculative docs into accurate specs

3. **Your Role**:
   - Fetch & package actual frameworks from /src/
   - Generate Miette perspective on what you found
   - Create traces documenting Phase 1
   - Prepare prompt for Phase 2 (LAUNCH__session_id__issue_104)
   - Report back with findings & readiness

TASK EXECUTION:

Follow the detailed plan in UPDATED_PRE_LAUNCH_PLAN_WITH_SESSION_TODOS.md

Key steps:
1. Fetch /src/IAIP/directions/ → package in $SESSION_EXECUTION_FOLDER/resources/IAIP_directions/
2. Fetch /cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/ → package in $SESSION_EXECUTION_FOLDER/resources/The_Playful_Pedagogue_Prototype/
3. Fetch /src/miette/claude-plan-insights/ → package in $SESSION_EXECUTION_FOLDER/resources/Plan_Patterns/
4. Create INDEX.md for each resource group
5. Generate Mia's structured analysis of resources
6. Generate Miette's narrative perspective
7. Create traces in coaiapy documenting Phase 1
8. Git commit with clear message
9. Generate prompt for Phase 2 launcher
10. Log session completion

UNDERSTANDING THE CONTEXT:

The miette_claude_plan_perspective.sh system (in /src/miette/claude-plan-insights/) is your reference:
- Plans → Analyzed → Mia's perspective + Miette's narrative
- Structural tension charts created
- Traces with observations documented
- Memory preserved in coaiapy

This pre-launch uses the SAME PATTERN to make your resource discovery visible.

TRACING & OBSERVABILITY:

Use MCP coaiapy_aetherial to create traces:
- Trace name: 'Pre-Launch Phase 1: Resource Retrieval'
- Input: 'Request to validate Claude's framework against actual implementations'
- Output: '[Resources fetched + Mia analysis + Miette perspective + Phase 2 readiness]'
- Metadata: session_id, resources_fetched, todos_completed, trace_type='resource_validation'

HANDOFF TO PHASE 2:

Generate file: $SESSION_EXECUTION_FOLDER/outputs/NEXT_LAUNCHER_PROMPT.md
This becomes the prompt for LAUNCH__session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400.sh

CLOSURE:

When complete, create: $SESSION_EXECUTION_FOLDER/outputs/PHASE_1_COMPLETION_SUMMARY.md
Include:
- What was fetched & where
- Key findings from IAIP/Playful Pedagogue/Plan Patterns
- Miette's perspective on resources
- Assessment of readiness for Phase 2
- Gratitude for the journey

Begin execution now. Make this visible.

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
echo "========================================" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
echo "PRE-LAUNCH PHASE 1: SESSION CLOSED" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
echo "Timestamp: $(date -u +"%Y-%m-%dT%H:%M:%SZ")" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
echo "Status: Resources packaged, perspectives generated, Phase 2 ready" >> $SESSION_EXECUTION_FOLDER/_session_meta.log
echo "=======================================" >> $SESSION_EXECUTION_FOLDER/_session_meta.log

echo ""
echo "✅ Pre-launch Phase 1 complete"
echo "📦 Resources available in: $SESSION_EXECUTION_FOLDER"
echo "🚀 Ready for Phase 2 execution"



