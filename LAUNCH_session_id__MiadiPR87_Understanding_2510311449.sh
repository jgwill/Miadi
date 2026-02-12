. _env.sh
session_id__MiadiPR87_Understanding_2510311449=a4fccfe3-b98c-4879-b080-e4ca33768b1d
session_id__MiadiPR87_Understanding_2510311449_model=haiku
session_id__jgwill_Miadi_issue_92_pr_87__STCMastery_Claude_Agent_SDK__URIR_7B4s3y_2510311456=54baf802-f386-47f7-9987-61332db675e0 #other instance fro /src
session_id__parent_jgwill_Miadi_STCMastery_Claude_Agent_SDK_and_PR87_2510311507=d1bbb6bb-2c5d-41b0-a0f9-587b657ded06

claude "
PR jgwill/Miadi#87 has a great description (that changes as copilot session evolves) and we had various comments today that we want to keep track locally to coordinate some next steps.
A parity issue for /src is jgwill/src#160 if you get that issue content you should have full context.  I guess  we would create a folder with these files but I dont know where they should be under which folder, it is an in progress work that we want to write about, we want to access it during this software iteration cycle that we are in... maybe in /src/IAIP you will find inspiration on which subfolders we shall put your work into...
use session_id $session_id__parent_jgwill_Miadi_STCMastery_Claude_Agent_SDK_and_PR87_2510311507 to create a new trace_id $session_id__MiadiPR87_Understanding_2510311449 and use this very own input message as the Input and set the Output to in progress with what you expect we will create.  As you progress, we will add observations in there for our work (I guess that this question about gathering content of jgwill/Miadi#87 and store it somewhere usefull, that is one place for it.

Another session will run from /src that will work on the STCMastery and upgrade of our Claude Agent SDK for you as you will observe in all comments of the PR #87, which is most of your task to go thru its current description, and do some meaningful tracing and observations with its comments.

Common stuff can be in /src/_sessiondata/$session_id__parent_jgwill_Miadi_STCMastery_Claude_Agent_SDK_and_PR87_2510311507

(this is the first time I will do that , having 2 instances that will trace into the same parent session_id within langfuse, that will be fun.)

That other instance will create us : 
* A guidance for the @anthropic-ai/claude-agent-sdk
* something meaningful related to miadisabelle/mia-agents#68 that will probably be in the form of a plugin for the claude agent sdk.

" \
	--mcp-config \
		/src/.mcp.coaiapy-dev.json \
		/src/.mcp.github.json \
	--session-id ${session_id__MiadiPR87_Understanding_2510311449} \
	--add-dir \
		/src/sdk-claude \
		/src/IAIP \
		/src/AIS \
		/src/_sessiondata \
		/src/palimpsest/mia-agents \
	--model ${session_id__MiadiPR87_Understanding_2510311449_model} \
	 --permission-mode plan \
                --allow-dangerously-skip-permissions


