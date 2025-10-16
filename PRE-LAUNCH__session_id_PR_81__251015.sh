echo "pre_session_id_PR_81__251015=$(uuidgen)">>_env.sh
. _env.sh
MCP_CONFIGS="/src/.mcp.dev.miadi.json /src/.mcp.github.miadisabelle.json"
ADD_DIRS="/src/story-architect-foundational-package /src/storytelling /src/mianar-narrative-studio-250627b2/"

claude "analyze what I will do in @LAUNCH__session_id_PR_81__251015.sh which is related to issue #83 and I want a full issue description for that related issue that we will create before I launch that LAUNCH__session_id_PR_81__251015.sh " --add-dir $ADD_DIRS  --mcp-config  $MCP_CONFIGS --session-id $pre_session_id_PR_81__251015


