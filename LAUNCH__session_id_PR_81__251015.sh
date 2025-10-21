echo "session_id_PR_81__251015=$(uuidgen)">>_env.sh
. _env.sh
mkdir -p i/$session_id_PR_81__251015
echo "# Session ID: $session_id_PR_81__251015" >> i/$session_id_PR_81__251015/README.md
echo "## Pre Session ID: $pre_session_id_PR_81__251015" >> i/$session_id_PR_81__251015/README.md
echo "### Files "
for f in $(cd i/$pre_session_id_PR_81__251015 && ls *);do 
	echo "#### [$f](../$pre_session_id_PR_81__251015/$f]" >> i/$session_id_PR_81__251015/README.md
	echo "---" >> i/$session_id_PR_81__251015/README.md
done 


MCP_CONFIGS="/src/.mcp.dev.miadi.json /src/.mcp.github.miadisabelle.json"
ADD_DIRS="/src/story-architect-foundational-package /src/storytelling /src/mianar-narrative-studio-250627b2/"

claude "
use the MCP github to get the PR #81 information, we will review it and see how the '/src/story-architect-foundational-package' and '/src/storytelling' packages work together in this app. You will have the Configured MCP 'miadi' with tools such as :
* miadi-list-sessions, miadi-start-session, miadi-end-session
* miadi-store-memory
* miadi-collect-memory, miadi-gather-memory-values
* miadi-resolve-capabilities
* miadi-switch-mode, miadi-switch-persona, miadi-detect-cues
* miadi-search-cluster
* miadi-scan-keys
* ...
which are directly related to this repo jgwill/Miadi

I am expecting that you will not be capable to use all MCP tools and we would fill some reports and also in the folder ./mcp_server/* are the sources from which that Configured MCP 'miadi' runs from, that would be ok to fix simple issues if you find any and run 'cd mcp_server && npm run build' which should immediatly makes you able to use the MCP tools with changes (or maybe we will need to reboot, you tell us then).

In @app/docs you probably have old docs that might give you an idea of intentions back in the day, they will need to be upgraded.

## Relation to '/src/story-architect-foundational-package'

* this whole Performance (probably ./app/api/narrative-performance and ./app/narrative-performance never really worked. I think that the memory keys that were saved during dialogs or other events that publish memory keys would have a space in some form of studio that we can access thru desktop and mobile web ui pages.  In a way, we would borrow what is done in /src/story-architect-foundational-package
* knowing that not all /src/story-architect-foundational-package/rispecs are done, we would try to see which one are the core specs that we would borrow in this Miadi threeway app, so we would write the rispecs in /src/story-architect-foundational-package/rispecs then we would import it into here.

You can create a folder in ./i/$session_id_PR_81__251015 (the id $session_id_PR_81__251015 is your session_id for this session and in that directory, we shall have the whole reports of what you are doing at each steps you take.  

# Expected results

* in /src/story-architect-foundational-package/rispecs  you have create the missing RISE Specs that revers
e engineer the platform components of '/src/story-architect-foundational-package/'
* in '/src/mianar-narrative-studio-250627b2/rispecs' you have create the RISE Specs that reverse engineer the platform components of '/src/mianar-narrative-studio-250627b2'
* in /src/Miadi-46/rispecs you have create the RISE Specs that reverse engineer this platform components / services / api / pages so we have a full parity of the react app, the cli scripts, data, hooks, (folders ./app , ./data , ./components , ./lib , ./hooks , ./scripts , ./mcp_server ) and we could be ready to combine what we will borrow for making this app's Storytelling modules to work fine.
* your folder ./i/$session_id_PR_81__251015 will be the whole story of what you have achived, not as technically boring passive description but as a story of what you have done that other LLM looking at your session will be inspired and know what you did.
* In this app, we shall be capable to enter a Web UI module that you will have made from MiaNar borrowed from the rispecs created in '/src/mianar-narrative-studio-250627b2/rispecs' which is mostly what is in the app /Narrative pannel page (we can create narrative, generate titles, use LLM to work with the story, export etc.).  When we will export in the Miadi Narrative Studio, we will have the option to save that into a memory key and also to load our story from the memory key along with, of course, the capability to listen by audio what we created.  What you wil have done in '/src/story-architect-foundational-package/rispecs' should also be part of the studio, you will have to think of how to combine both to make something coherent that works and is the most simple possible (not some crap thought).

----
Few days later
----

* What is above was drafted few days ago, another instance has done what we call a SOUTH practices with this kind of EAST practices that is represented by the content above, in a file named 'STRATEGIC_GUIDANCE_FOR_NEXT_INSTANCE.md' you should find a pre-ingestion or something that is meant to be supportive of what you will do. it might be found in @i/08bcb8bf-7f89-4f0a-9581-815b57d10512/STRATEGIC_GUIDANCE_FOR_NEXT_INSTANCE.md with other files such as : RISE_FRAMEWORK_QUICK_REFERENCE.md , HANDOFF_SUMMARY.md , META_PROMPT_GENERATION_GUIDE.md, README.md which might have some biases injected by the whole Western culture.  The Session ID: 08bcb8bf-7f89-4f0a-9581-815b57d10512 of that instance that prepared your context (obviously it is the same as where are the files which make sense).
* An additional end-results that you could do is probably a full generative prompt that we will give to another instance to recreate the full application (platform) intent so it would completly be regenerated from scratch (it would imply that you would have completly create all the parts of the app in rispecs so that another instance could use some meta-prompt (that file that referenced each of the other file) to recreate the whole app from scratch).

------
Few extra notes
------



"\
	--permission-mode plan \
	--add-dir $ADD_DIRS \
	--mcp-config  $MCP_CONFIGS \
	--session-id $session_id_PR_81__251015



