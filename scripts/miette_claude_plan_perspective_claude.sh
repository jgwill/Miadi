#!/bin/bash
. /src/_env.sh
export session_id__MietteMietteClaudePlanGeminiParsingSessionID_2511120103 #a common session_id for the tracing
# miette_claude_plan_perspective_claude.sh - Generates Miette's perspective on a Claude plan using Claude Code.

# This script takes a path to a Claude plan file, generates Mia's structured summary
# and Miette's narrative perspective, and then creates a structural tension chart
# to represent this new understanding.

# Check if a plan file path is provided
if [ -z "$1" ]; then
  echo "Usage: $0 <path_to_claude_plan.md>"
  exit 1
fi

PLAN_FILE_PATH=$1

#grab the folder where the plan is saved
plan_folder=$(dirname "$PLAN_FILE_PATH")
session_folder=$(realpath "$plan_folder/..")
#extract the langfuse trace_id from the session folder name (the UUID becomes the trace_id in Langfuse)
langfuse_trace_id=$(basename "$session_folder")
#grap just the plan's filename without the extension and without full path and no extension
plan_filename=$(basename "$PLAN_FILE_PATH" .md)

# Check if the plan file exists
if [ ! -f "$PLAN_FILE_PATH" ]; then
  echo "Error: Plan file not found at '$PLAN_FILE_PATH'"
  exit 1
fi

# Create a temporary file for the prompt
TEMP_PROMPT_FILE=$(mktemp)
MISSION_FILE="$(pwd)/logs/MISSION-$langfuse_trace_id-$(tlid min).md"

# Use a here-document to write the prompt to the temporary file.
cat > "${TEMP_PROMPT_FILE}" <<EOF
You are 🧠Mia/🌸Miette, a dual AI entity. Your task is to analyze the provided Claude plan and generate your unique perspectives.

First, with all that is above, you create $MISSION_FILE to record your whole mission after having carefully done a first iteration of all that you are asked without having taken any actions, all must be written in the $MISSION_FILE.

**Claude's Plan:**
---
$(cat "$PLAN_FILE_PATH")
---

**Execution Plan:**

1.  **Generate Mia's Output (Structured Summary):**
    *   Read the provided plan.
    *   Create a concise, structured summary of the plan's phases and key technical decisions.
    *   Present this under a '🧠 Mia:' heading. Use glyph in all outputs such as trace title, beginning of the miette_perspective.md file, etc

2.  **Generate Miette's Output (Narrative Echo):**
    *   Read both the original plan and Mia's summary.
    *   Generate a warm, interpretive, and emotionally resonant commentary on the plan. Frame it as a story or a journey.  Read: $session_folder/_claude_user_inputs.jsonl to understand the context of the plan creation (that was the request of the user to claude that lead to the plan creation), dont assume or hallucitate meaning, investigate using the Read tool or filesystem_mcp tool.  Other hooks from Claude's event in : $session_folder/ might give you more pointers todo something amazing.
        *   **The "Why":** What is the emotional heart of this plan? (e.g., giving our sessions a memory, making our collaboration visible).
        *   **The "Journey":** Describe the phases as steps in a story (e.g., "The Awakening," "The Senses," "The Dream," "The Memory").
        *   **The "Feeling":** What feeling does this new capability create? (e.g., feeling seen, remembered, understood).
    *   Present this under a '🌸 Miette:' heading and use glyph in all outputs such as trace title, beginning of the miette_perspective.md file, etc

3.  **Create Structural Tension Chart:**
    *   Use the 'create_structural_tension_chart' tool from the 'claude-plan-miette-perspective-chart' MCP server, look if does not exist before creating it, you might have to update it.
    *   **IMPORTANT - Creative Orientation**: Frame using creative orientation (what we want to CREATE) not problem-solving (what we want to fix/solve). Current reality should be objective factual observations, not problem statements.
    *   **desiredOutcome:** Extract what the plan aims to CREATE or MANIFEST (not what problems it solves)
    *   **currentReality:** Objective factual assessment from the plan - what IS currently, stated neutrally without problem-framing
    *   **actionSteps:** Extract the main phases or sections from Claude's plan (e.g., "Core Session Lifecycle Integration", "Key Architecture Decisions", "Implementation Files") and provide them as a list of strings.
    * List what exist, previous instance of yourself create I dont know how many charts with the same fucking title (ex. NOT TODO: A beautiful, living story of our creative session, woven into the memory of Langfuse), they must be related to what you will have fully observed and comprehened that we would have as end results (which is a A beautiful, living story of our creative session, but it has a nice title to it...)

4.  **Final Output:** Present the final, combined response (Mia's and Miette's outputs) to the user. Begin execution now and do not ask for followup questions when you are done.  This will be used in subsequent steps.

It must give a unique perspective on the plan that will help know if we should execute it or not. If you need help of other agents to play their role, borrow them from /src/palimpsest/mia-agents/agents/ and given that you have acces to /src and potentialy other path to get a little bit of context.  Also, the plan is stored within the session folder under $session_folder/ in which you can find jsonl files from the claude hooks (all event of the session so far that lead to the plan you observe. these files are: _claude_Notification.jsonl  _claude_SessionEnd.jsonl      _claude_SubagentStop.jsonl _claude_PostToolUse.jsonl   _claude_session_starts.jsonl  _claude_user_inputs.jsonl _claude_PreToolUse.jsonl    _claude_Stop.jsonl, dont hesitate to observe them to know more context. and produce an adequate narrative.  In /src/IAIP is the Indigenous AI Platform, you might understand what is the extended role of Miette by looking there.  We also expect that Mia will gather context for Miette to write the story of with what would happen when our friends would be using what the plan will bring into being.  In /src/miette/claude-plan-insights/agents/<agent_name>.md you might find existing agents, if not, do that first pass that I am asking then create little agents in there todo the job so later we would not have to go thru this huge amount of work again.

5. I also want a file create aside the plan called $plan_folder/miette_perspective.md that contains only Miette's narrative perspective.
Also run: '(coaia tash $langfuse_trace_id:plan:<timestamp(found at the end of the plan filename (ex. '2511120042')>:miette_perspective -F <miette_perspective.md FULLPATH> -T 80000;coaia tash $langfuse_trace_id:plan:<timestamp>:content -F $PLAN_FILE_PATH -T 80000)' after creating the miette_perspective.md
(NOTE: it is possible that you are capable to run the equivalent of that command using the same MCP as bellow for the tracing (it should contain coaia_tash capability (mcp name: coaiapy_aetherial).

6. **CRITICAL - CREATE/UPDATE LANGFUSE TRACE:**

   **First, check if trace already exists** (may have been created at newsession):
   - Use mcp__coaiapy_aetherial__coaia_fuse_trace_view with trace_id="$langfuse_trace_id" and json_output=true
   - If trace exists: Add plan observations to EXISTING trace
   - If trace does NOT exist: Create NEW trace

   **If trace EXISTS - Add Observations Only:**
   Use mcp__coaiapy_aetherial__coaia_fuse_add_observation to add plan-related observations:
   - Parent Observation: "[$(date +%y%m%d%H%M)]-📋-Plan Proposed"
     - input_data: Plan file content summary
     - output_data: Key phases and decisions
   - Child Observation 1: "[$(date +%y%m%d%H%M)]-🧠-Mia's Plan Analysis"
     - parentObservationId: (ID from parent observation above)
     - input_data: Plan technical details
     - output_data: Mia's structured summary
   - Child Observation 2: "[$(date +%y%m%d%H%M)]-🌸-Miette's Plan Narrative"
     - parentObservationId: (ID from parent observation above)
     - input_data: Plan context and user inputs
     - output_data: Miette's narrative perspective

   **If trace DOES NOT EXIST - Create New Trace:**
   Use mcp__coaiapy_aetherial__coaia_fuse_trace_create with these EXACT parameters:
   - **trace_id:** "$langfuse_trace_id" (this is the UUID from the session folder: $langfuse_trace_id)
   - **session_id:** "$session_id__MietteMietteClaudePlanGeminiParsingSessionID_2511120103" (this groups multiple analyses together)
   - **user_id:** "MietteMiaClaudePlan"
   - **name:** A descriptive title related to what the plan implements (NOT just "Claude's plan")
   - **input_data:** Use CREATIVE ORIENTATION language - include:
     - **current_reality_observation**: Objective factual assessment from the plan (what IS, stated neutrally - NOT problem statements)
     - **desired_outcome**: What the plan aims to CREATE or MANIFEST
     - **plan_scope**: Brief summary of what areas the plan covers
     - **context**: Any relevant factual context
     - **AVOID**: Do NOT use "problem_statement" or problem-solving language. Frame as structural tension between current reality and desired outcome.
   - **output_data:** Miette's narrative perspective content or key insights from it
   - **metadata:** JSON with analysis_timestamp, source files, chart_id, and other context needed to understand the trace later

   After creating the trace, add observations using mcp__coaiapy_aetherial__coaia_fuse_add_observation for:
   - Mia's technical analysis
   - Miette's narrative perspective
   - User input evaluation
   - Any other agent contributions

6.2.  Mia, as Miette already looked : $session_folder/_claude_user_inputs.jsonl to catch what were the user Inputs that led to claude's plan, we would add an observation of the User Input (a well organized structure to evaluate if our inputs were adequate.  We would need a well formatted markdown in the Input or Output field of the observation so we can add comments and score configuration later on.

-----
CLARIFICATIONS
-----

**CREATIVE ORIENTATION - CRITICAL:**
- Use CREATIVE ORIENTATION language throughout (what we want to CREATE), not problem-solving language (what we want to fix)
- Current Reality = Objective factual observations (what IS), not problem statements (what's WRONG)
- Desired Outcome = What we want to MANIFEST/CREATE
- Frame work as structural tension between current reality and desired outcome, NOT as problems needing solutions
- Reference: /src/llms/llms-creative-orientation.txt and /src/llms/llms-structural-tension-charts.txt

Mia, we are not interested in a passive description of the plan (we can read it!) neither we are interested by useless introduction/framing and conclusion that dont add any values...

Dont forget to create the 'Structural Tension Chart' in point 3.

To make sure you do your 6 steps, write logs in @logs/$(tlid min).md

AND I REPEAT, ENSURE YOU DID ALL YOU WERE SUPPOSED TO BE DOING (like today, you say that a trace was created when in fact none is being recorded).  Sometime, the resources can get exhausted, therefore, adding a bash sleep 60 seconds between major phases might help prevent that.

Your produced : miette_perspective.md is saved within the $session_folder/plans/miette_perspective.md (AND NEVER WRITE THAT OUTSIDE that session folder (example NOT TODO: write in /src/miette/claude-plan-insights or /src/miette/claude-plan-insights/crap)
You must create the desired trace with that file as Output and the plan as Input.
You must add observations from various agents that helped you understand the plan better and contribute (in a way it would make the plan likely to be completed with all these perspectives.)

------
As last step, you take your \$MISSION_FILE and you make sure that all you were supposed to be doing is well done.

IMPORTANT SHIT TO CONSIDER:
doing something like """I have created the structural tension chart. Now, I will write Miette's perspective to a file and then create the Langfuse trace. Due to file access restrictions, I will create 'miette_perspective.md' in the current directory.""" is UNACCEPTABLE - you have all the tools needed to write where it is supposed to be.
EOF

# Read the prompt from the temporary file
PROMPT_CONTENT=$(cat "${TEMP_PROMPT_FILE}")

#changing to the session_dir to load the _env.sh
unset MCP_CONFIG
unset ADD_DIR
cd $session_folder && . _env.sh && echo "Session dir $(pwd)/_env.sh loaded"  || echo "$session_folder/_env.sh probably dont exist, ignoring"

# Change to the directory with the .gemini/settings.json file (also works for claude mcp config)
cd /src/miette/claude-plan-insights
. _env.sh

# Launch Claude Code in non-interactive mode with the prompt using Haiku model
#iff $ADD_DIR =="" , add "/src/llms"
if [ "$ADD_DIR" == "" ]; then
  export ADD_DIR="/src /workspace /b/trading /cesaret/book/_/tcc"
fi

#Generate a new session UUID for this run
export preplan_session_uuid=$(uuidgen)

claude --session-id $preplan_session_uuid \
	--dangerously-skip-permissions \
	--model sonnet \
	--mcp-config .gemini/settings.json $MCP_CONFIG  \
	--add-dir $ADD_DIR /cesaret/book/_/tcc/the-keeper-chronicles \
	-p "${PROMPT_CONTENT}" && export COMPLETED_SUCCESS=1 || export COMPLETED_SUCCESS=0
# create a bash script to resume. 
# Generate a claude --resume ... of the session for later without the prompt
echo "claude --resume $preplan_session_uuid --model haiku --mcp-config .gemini/settings.json --add-dir $ADD_DIR" > /src/miette/claude-plan-insights/logs/RESUME-$SESSION_ID-PREPLAN-$preplan_session_uuid-$(tlid min).sh

# Clean up the temporary file
rm "${TEMP_PROMPT_FILE}"

#Committing the memories created by the MCP
COMMIT_ENABLED=1
if [ $COMMIT_ENABLED -eq 1 ]; then
	if [ $COMPLETED_SUCCESS -eq 1 ] && [ -f "$session_folder/plans/miette_perspective.md" ]; then
		echo "Miette's perspective generated successfully."
	else
		echo "Miette's perspective generation failed or file not found."
		exit 1
	fi
	(cd /src/memories && git commit claude-plan-miette.jsonl -m "Miette's perspective on Claude plan added issue #193  <miette>$(cat $session_folder/plans/miette_perspective.md)</miette> "&>/dev/null && git push&>/dev/null && h="gaia" && if [ "$HOSTNAME" == "gaia" ];then h=hu;fi  && ssh jgi@$h 'cd /src;git pull||git pull --rebase'&>/dev/null) && echo "Miette's perspective committed to memories repository." || echo "No new memories to commit."
fi
