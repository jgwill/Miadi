MCP_CONFIG="$srcroot/Miadi/feat-152-flowise-embed-3648e5d7-5fea-47ea-a81e-9ff3bb274b6c/mcp-config.json "
ADD_DIR="/src/miette/claude-plan-insights/ /src/scripts/ "
session_id="3648e5d7-5fea-47ea-a81e-9ff3bb274b6c"

INITIAL_RUN=1
if [ "$INITIAL_RUN" == "0" ];then

claude --session-id $session_id \
	"in @feat-152-flowise-embed-3648e5d7-5fea-47ea-a81e-9ff3bb274b6c which is dedicated to jgwill/Miadi#152 would be ways to host out flowise AgentFlowV2 to enable us to chat with them full page and have them Popup in other pages but that would be in phase 2 of the plan.  Because in @app/ we work in react, I guess that the snippet I gave you in React are the most relevant to approach this instead of the HTML plan ones.  You have to think of a way to register Flowise ChatFlow (or AgentFlowV2 which I think are all published under unified URL such as http://localhost:3222/chatbot/69618090-65f7-4547-a342-86c7428cd7ab no matter if that is a ChatFlow or AGentFlow). chatflowid: 69618090-65f7-4547-a342-86c7428cd7ab would be the first to register and its namespace is : IntelligentResearchIsCeremonyRAG260116.  Another one would be: researchIsCeremonyShawnWilson chatflowid: 25b531b5-2b2b-4ab0-9d61-49d0296d8ac2  ; I think we could have an API endpoint to call to register a new chatbot to embed and make it accessible thru a page such as /chatbot/<uuid> and if registered we can access it, your registration endpoint would need to take into account what we need but what I am thinking is that you could create a new 
Save your working files in feat-152-flowise-embed-3648e5d7-5fea-47ea-a81e-9ff3bb274b6c I dont want fucking messes outside except code implementation and documentation upgrade.
" \
	--add-dir $ADD_DIR \
	--mcp-config $MCP_CONFIG 
else 
 	claude --resume $session_id \
	--mcp-config $MCP_CONFIG \
         --add-dir $ADD_DIR \
	 $1 $2 $3 $4 $5 $6 $7 $8 $9 

fi

