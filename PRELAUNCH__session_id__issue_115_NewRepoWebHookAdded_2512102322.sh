#!/bin/bash
. _env.sh
export SESSION_ID=810428ec-4ca2-4175-afa5-03aec7256356
export session_id__issue_115_NewRepoWebHookAdded_2512102322
export session_id__issue_115_NewRepoWebHookAdded_2512102322__MCP_CONFIG
export session_id__issue_115_NewRepoWebHookAdded_2512102322__ADD_DIR
claude "
First, because you are a very capable model (Opus) I am giving you my initial <input> bellow to analyze and segment into various level of actions.

<input>
read /a/src/llms/llms-jgwill-miadi-issue-115-github-hooks-issues-subissues.md to know what we are going to work on which is adding a bash hook in ./.github-hooks/ ; the file @issue_115_NewRepoWebHookAdded.md contains the payload.  

I guess your task is simple, a new bash script when that payload is received so we can do something with the fact that a new webhook is being added to our repo. 
Though, put yourself in perspective of the NCP found in : @stories/multiverse_3act_2512012121/ so you understand the full scope of what we are doing, even, in a new folder ./stories/multiverse_3act_2512012121/sessions/$SESSION_ID/ you would put what is related to integrate what you envision we would created within the Narrative with what you are doing (You have the MCP tool named iaip-mcp with various tools to help you understand one of the universe that would be in.
AFter you have done a circle to think adequatly, you will start acting and do what I ask

----
RELATED ISSUE:
----
* jgwill/Miadi#115 is the parent issue you are working on, when you are ready, create a new child issue todo your job and as you progress, add comments to it.

-----
tooling
-----
## You have the MCP named : 'lighthouse' 

* which is deeply related to the Narrative you will have explored, you can think of it as a helper for you to know which tools we might use within the Ceremonial Universe (ex.  What we do will be related to a Talking circle, as we progress, we would want to create a story beats about what the feature we are doing will enable along with other related NCP elements (get talking circle, create story beats, and maybe actions (or data) that the lighthouse does not even support yet (I am looking at a glossary of terms probably coming from the schema we got inspired when drafting what is in '/a/src/Miadi-18/stories/multiverse_3act_2512012121' based on what is in /src/holisticagnostic-narrative-context-protocol/ therefore, when we observe something that is not supported 
  (maybe such as : 'Storybeat, Signpost, Progression, Event, Thoughtline, Storypoint, Dynamics, Quad, Charge' that the @rispecs/live-story-monitor/ would probably be upgraded/enhanced as we understand this fully. In a way, if a 'Signpost' is a Major turning point (4 per thoughtline, 16 total) how is that going to affect what we are doing ? What is a story beat in that context (receiving the fact of a new webhook does what, do we clone this new repo ? what does this new script that will fire do ? How will that affects all action we take in the lighthouse tools ? Do we have a Circle foreach of the Universe ?)....
* Given that :  [ 'Storybeat, Signpost, Progression, Event, Thoughtline, Storypoint, Dynamics, Quad, Charge']  do not seems to be fully from the NCP we worked on from : /src/holisticagnostic-narrative-context-protocol/schema/ we might discover that these can become confusing to think about right now  but if we want a great feature on the platform @rispecs/live-story-monitor/ and its current implementation might require us to work with that.

-----
ADDITIONAL CONTEXT
-----
* Another instance is observing what you are doing and will saves some work in : stories/multiverse_3act_2512012121/sessions/810428ec-4ca2-4175-afa5-03aec7256356/observer_role/

</input>

FIRST, just get aware of what we are talking about and propose a simple interactive menu for advancing the narrative and the next steps.  one of these choices must be : 'Create a new script in @.github-hooks to handle new repo webhooks being added to our repo' so we can run action when a Miadi webhook is added to our repo (ex.  clone the new repo in an agent service account).

" --mcp-config $session_id__issue_115_NewRepoWebHookAdded_2512102322__MCP_CONFIG --add-dir $session_id__issue_115_NewRepoWebHookAdded_2512102322__ADD_DIR --session-id $session_id__issue_115_NewRepoWebHookAdded_2512102322 \
	--model sonnet
