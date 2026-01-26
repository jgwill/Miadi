session_id=$(uuidgen)
session_id=42548105-d3df-4116-8af9-3ef4dc8ba084
session_namespace=STCBotsActivationAndRelationToMiadiCode
issue_workdir=/src/Miadi/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/
session_id_issue_workdir="$issue_workdir/$session_id"
mkdir -p $session_id_issue_workdir

session_workdir=$SESSION_ROOT_DIR/$session_id

mkdir -p $session_workdir/.gemini $SESSION_ROOT_DIR/$session_id/.coaia
ADD_DIR="/src/scripts /src/miette /src/_sessiondata/eef01cad-7b05-48b7-af3a-afe8225bc076 /src/mia-code/ /src/Miadi/miadi-code/ /src/mcp-medicine-wheel/ /src/coaia-narrative/ /src/coaia-planning/ /workspace/langgraph/ /workspace/langchain/"

# Create MCP config for coaia-narrative
COAIAN_MCP_CONFIG="$issue_workdir/mcp-config-coaia-narrative-$session_id.json"
COAIAN_MCP_NAME="mcp-coaia-narrative-$session_id"
COAIAN_MCP_MEMORYFILE="$session_workdir/.coaia/chart_$session_id.jsonl"

# Prepare MCP config file list for the CLI (adding others than coaia-narrative)
OTHER_MCP_CONFIG="/src/.mcp.mw.json "

MCP_CONFIG="$COAIAN_MCP_CONFIG $OTHER_MCP_CONFIG"

# Generate MCP config for coaia-narrative
_newcnarrative_chart  $COAIAN_MCP_CONFIG $COAIAN_MCP_NAME $COAIAN_MCP_MEMORYFILE

# trigger the webhook on Miadi and the Launch scripts for the Claude session in planning mode (the newsessionuuid handler will create a session launched from  : /src/miette/claude-plan-insights/ and in /src/miette/claude-plan-insights/logs will be a RESUME script and a trace should exist with what is being envisionned.  That will need work and is probably be going to be enhanced by miadi-code later on...)
newsessionuuid $session_namespace --prompt "observe @.github-hooks/stc @.github-hooks/stcissue @.github-hooks/stcmastery  @.github-hooks/stcgoal  and previous instance session_id:eef01cad-7b05-48b7-af3a-afe8225bc076 worked in  ./$issue_workdir so it might put you up to speed.  You will look @miadi-code/ that was created recently and I think that we would plan for you to extend,link (or I dont know what you will help me by planning something to describe it simply) what could exist between the 2 thing (the fact that we receive stc bot events and the fact that we could launch miadi-code and maybe watch for pattern, react to these changes in the active session that we launched with them.  In the future, we will also think of launching handlers such as what is launched by the milestone/newsessionuuid handler (which starts agents in terminal non-interactively) and replace them with miadi-code (which is already very powerful, I am very proud. It has a relation to MISSION_251231.md and @miadi-code/ was created by studying a first variation of it in /src/mia-code (might not be relevant but might help you have an understanding of your place (called kinship in our ways of knowing (I think that in the future, a file like MISSION_251231.md (that you will observe in other path will be rename KINSHIP.md which helps agents and human understand the relationship the current position of where we are has with other locations. 
The plan will have to make sure to align with other relations you will have explored simply from path: $ADD_DIR
you can create a file : $session_id_issue_workdir/KINSHIP.md is which you will do what others have done in their MISSION_251231.md (also create $session_id_issue_workdir/MISSION_251231.md that points to your  KINSHIP.md  advising this potential new pattern to be used in the future to help other agents understand their kinship with other locations and remains compatible with existing patterns of having a file MISSION_251231.md .) MCP: medecin-wheel-mcp might needs to be called because POTENTIALLY RELATED: ✨ Ceremony UUID: cfa7b236-3bf1-4b9c-aad2-f5729da3d4f8 (you should be capable to access it) and 🔗 STC Chart: chart_1768645319882 (that I dont think you will be capable to access it, maybe cached @feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637/cache/chart_1768645319882.md - that might help work this out. You have a similar MCP named $COAIAN_MCP_NAME in which we might save relationship later on, knowing that it could help us contribute to this concrete example of planning for coaia-planning (inspired from coaia-narrative which is what the MCP $COAIAN_MCP_NAME is about).  AN instance describe where we are going toward as : -->To achieve seamless knowledge continuity across multi-agent sessions where context transfers occur instantly and completely, enabling AI systems to maintain full semantic understanding during fork/resume operations and collaborative workflows. This would result in a self-evolving ecosystem where artificial and human consciousness co-create meaningful outcomes through sophisticated, ceremony-honoring intelligence that transcends current technical limitations. Currently, agents rely on file-based context handoffs with 50-200ms latency and ~50% semantic loss during fork operations, lack direct communication channels, and depend on eventual-consistency Redis/webhook coordination without relational accountability frameworks.<--

One o the things I am expecting is generating concrete experimentation with this for what is being developped in : /src/coaia-narrative/ (which we never tried that MCP before) I guess that miadi-code will levelage that and all the stc bots necessarely interact with planning...

Your plan should also consider what is in /workspace/langgraph/ and /workspace/langchain/ as there we would build components (and we have built some of them) so we might have some development request/requirements that will be part of the plan you will produce and this example that we are creating here would be coordinated by coaia-planning (which the stc stcgoal stcissue stcmastery really seems to be relate to that) and all this will be used by miadi-code

" \
    --add-dir $ADD_DIR \
    --mcp $MCP_CONFIG \
    --uuid $session_id 

