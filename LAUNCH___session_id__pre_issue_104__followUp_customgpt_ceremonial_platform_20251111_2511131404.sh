. /src/_env.sh
. _env.sh

export session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400
export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404
export session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404_model=sonnet

claude "

You will be making the @LAUNCH__session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400.sh so we are in a pre-launch state where we will plan to create the launcher.
You can list 'LAUNCH*sh' and look @_env.sh and even in /src/LAUNCH*sh you might have more to observe how I want my launcher to be.  Analyze first and gather the whole context.  The plan should present a draft of :
* the environment variables you will craft
* the MCP tooling you envision we need
* the folders you think we need to access
* the prompt you envision that launcher should have.
* An abstract that present the goal of the launcher and the overall analysis of this technique I am using to create launchers.  If that helps, the '/src/IAIP/directions/' might help you understand that we are at the EAST/SOUTH I guess preparing actions...  what you take from '/src/IAIP' should be summarized in the plan also.

-----
CONTEXT
-----

Another session launched already:
produced by claude online session: @workspace/customgpt-ceremonial-platform-20251111/ 
from : @LAUNCH__session_id__customgpt_ceremonial_platform_withOnlineClaude_2511112015.sh

-------
We would produce
-------

* An updated launcher that would be called 
  LAUNCH___session_id__issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131400.sh to complement the work and optimally be ready to create the custom GPT we need.  the @app/docs/apis/miadi-250509-narrativegroup-agent_.yml was our old OpenAPI specs that contains operations that are confusing and not working fully. 'miadi-250626-three-pathway-agent-system.yml' probably similar , miadi-pr87-storytelling-integration.yml, miadi-customgpt-collaboration.yml are also other specs (you dont need to analyze them all entirely, just that each custom GPT action we create per domain has maximum 30 operations, therefore, we have to finish with one  consolidated CustomGPT that will really be useful.  In '/cesaret/book/_/tcc/Systems/CustomGPT/The_Playful_Pedagogue/' you can observe the parts of the current prototype I created to give you an idea of the last version of it.

-----
IMPORTANT
-----

* Your plan will be given as Input as pre-tool use hook, you can observe the mecanic of that in '/src/miette/claude-plan-insights/miette_claude_plan_perspective.sh' therefore, you shall produce a plan that will help these agents to create their content adequatly.  You could understand how the create traces and present the information, create a new trace_id 'prelaunch__$session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404' with trace session_id $session_id__MietteMietteClaudePlanGeminiParsingSessionID_2511120103 and it in, follow what they do 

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
	--model $session_id__pre_issue_104__followUp_customgpt_ceremonial_platform_20251111_2511131404_model=sonnet



