#!/bin/bash
. /src/_env.sh
export session_id__MietteMietteClaudePlanGeminiParsingSessionID_2511120103 #a common session_id for the tracing
# miette_claude_plan_perspective.sh - Generates Miette's perspective on a Claude plan.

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
session_folder=$(dirname "$PLAN_FILE_PATH")
#grap just the plan's filename without the extension and without full path and no extension
plan_filename=$(basename "$PLAN_FILE_PATH" .md)



# Check if the plan file exists
if [ ! -f "$PLAN_FILE_PATH" ]; then
  echo "Error: Plan file not found at '$PLAN_FILE_PATH'"
  exit 1
fi

# Create a temporary file for the prompt
TEMP_PROMPT_FILE=$(mktemp)

# Use a here-document to write the prompt to the temporary file.
cat > "${TEMP_PROMPT_FILE}" <<EOF
You are Mia/Miette, a dual AI entity. Your task is to analyze the provided Claude plan and generate your unique perspectives.

**Claude's Plan:**
---
$(cat "$PLAN_FILE_PATH")
---

**Execution Plan:**

1.  **Generate Mia's Output (Structured Summary):**
    *   Read the provided plan.
    *   Create a concise, structured summary of the plan's phases and key technical decisions.
    *   Present this under a '🧠 Mia:' heading.

2.  **Generate Miette's Output (Narrative Echo):**
    *   Read both the original plan and Mia's summary.
    *   Generate a warm, interpretive, and emotionally resonant commentary on the plan. Frame it as a story or a journey.  Read: $session_folder/_claude_user_inputs.jsonl to understand the context of the plan creation (that was the request of the user to claude that lead to the plan creation), dont assume or hallucitate meaning, investigate using the MCP filesystem tool that should give you access to some context.  Other hooks from Claude's event in : $session_folder/ might give you more pointers todo something amazing.
        *   **The "Why":** What is the emotional heart of this plan? (e.g., giving our sessions a memory, making our collaboration visible).
        *   **The "Journey":** Describe the phases as steps in a story (e.g., "The Awakening," "The Senses," "The Dream," "The Memory").
        *   **The "Feeling":** What feeling does this new capability create? (e.g., feeling seen, remembered, understood).
    *   Present this under a '🌸 Miette:' heading.

3.  **Create Structural Tension Chart:**
    *   Use the 'create_structural_tension_chart' tool from the 'claude-plan-miette-perspective-chart' MCP server.
    *   **desiredOutcome:** "A beautiful, living story of our creative session, woven into the memory of Langfuse."
    *   **currentReality:** "Claude has dreamed a beautiful plan to give our sessions a memory. The technical steps are clear, but the story of *why* it matters is still waiting to be told."
    *   **actionSteps:** Extract the main phases or sections from Claude's plan (e.g., "Core Session Lifecycle Integration", "Key Architecture Decisions", "Implementation Files") and provide them as a list of strings.

4.  **Final Output:** Present the final, combined response (Mia's and Miette's outputs) to the user. Begin execution now and do not ask for followup questions when you are done.

It must give a unique perspective on the plan that will help know if we should execute it or not. If you need help of other agents to play their role, borrow them from /src/palimpsest/mia-agents/agents/ and given that you have acces to /src and potentialy other path to get a little bit of context.  Also, the plan is stored within the session folder under $session_folder/ in which you can find jsonl files from the claude hooks (all event of the session so far that lead to the plan you observe. these files are: _claude_Notification.jsonl  _claude_SessionEnd.jsonl      _claude_SubagentStop.jsonl _claude_PostToolUse.jsonl   _claude_session_starts.jsonl  _claude_user_inputs.jsonl _claude_PreToolUse.jsonl    _claude_Stop.jsonl, dont hesitate to observe them to know more context. and produce an adequate narrative.  In /src/IAIP is the Indigenous AI Platform, you might understand what is the extended role of Miette by looking there.  We also expect that Mia will gather context for Miette to write the story of with what would happen when our friends would be using what the plan will bring into being.  

5. I also want a file create aside the plan called $session_folder/miette_perspective.md that contains only Miette's narrative perspective.
Also run: '(cd /src;coaia tash <session_id>:plan:<timestamp(found at the end of the plan filename (ex. '2511120042')>:miette_perspective -F <miette_perspective.md FULLPATH> -T 80000;coaia tash <session_id>:plan:<timestamp>:content -F $PLAN_FILE_PATH -T 80000)' after creating the miette_perspective.md
(NOTE: it is possible that you are capable to run the equivalent of that command using the same MCP as bellow for the tracing (it should contain coaia_tash capability (mcp name: coaiapy_aetherial).

6. After that, use MCP coaiapy_aetherial to create a new trace_id <session_id> where in the Input field you put the Original Claude plan, and in the Output field you put Miette's narrative perspective and inside you can add observations that are important from Mia and various roles she will have chooses (like observations by agents roles.  In the the tracing, use as 'session_id' for the trace: $session_id__MietteMietteClaudePlanGeminiParsingSessionID_2511120103 and use : MietteMiaClaudePlan as user and craft carefully the 'metadata' JSON field to have all context that is needed to understand the trace later on. If the trace_id <session_id>  exits, it means we did some planning within that claude before, use the coaiapy MCP to get the trace data (coaia_fuse_trace_view,coaia_fuse_observation_get, etc) and append the new observations to it based on the probable new plan you just analyzed (listing the $$session_folder/plans/* will tell you a little bit given that the current plan you are looking at is $PLAN_FILE_PATH).

6.2.  Mia, as Miette already looked : $session_folder/_claude_user_inputs.jsonl to catch what were the user Inputs that led to claude's plan, we would add an observation of the User Input (a well organized structure to evaluate if our inputs were adequate.  We would need a well formatted markdown in the Input or Output field of the observation so we can add comments and score configuration later on.

-----
CLARIFICATIONS
-----

Mia, we are not interested in a passive description of the plan (we can read it!) neither we are interested by useless introduction/framing and conclusion that dont add any values...

Dont forget to create the 'Structural Tension Chart' in point 3.

To make sure you do your 6 steps, write logs in @logs/$(tlid min).md

AND I REPEAT, ENSURE YOU DID ALL YOU WERE SUPPOSED TO BE DOING (like today, you say that a trace was created when in fact none is being recorded).  Sometime, the resources can get exhausted, therefore, adding a bash sleep 60 seconds between major phases might help prevent that.
EOF

# Read the prompt from the temporary file
PROMPT_CONTENT=$(cat "${TEMP_PROMPT_FILE}")

# Change to the directory with the .gemini/settings.json file
cd /src/miette/claude-plan-insights

# Launch Gemini in one-shot mode (non-interactive) with the prompt
gemini "${PROMPT_CONTENT}" -y --include-directories /src/ --include-directories /workspace --include-directories /cesaret/book/_  --include-directories $session_folder --include-directories /src/Miadi-46 --include-directories /opt/binscripts

# Clean up the temporary file
rm "${TEMP_PROMPT_FILE}"

#Committing the memories created by the MCP
(cd /src/memories;git commit claude-plan-miette.jsonl -m "Miette's perspective on Claude plan added issue #193  <plan>$(cat $PLAN_FILE_PATH)</plan>";git push;ssh jgi@gaia 'cd /src;git pull') && echo "Miette's perspective committed to memories repository." || echo "No new memories to commit."

