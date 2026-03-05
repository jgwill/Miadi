  
# Namespace: MCUFuseAvaMiaMietteGeminiAsCLI 
session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912=c932e84e-040e-4583-a17c-e2d33d935eb0
alias cdMCUFuseAvaMiaMietteGeminiAsCLI="cd /src/_sessiondata/c932e84e-040e-4583-a17c-e2d33d935eb0 && ls -ltra && . session_bash_func_aliases.sh&>/dev/null" 
alias cdPlansMCUFuseAvaMiaMietteGeminiAsCLI='cd /src/_sessiondata/c932e84e-040e-4583-a17c-e2d33d935eb0/plans 2>/dev/null || echo "No plans directory found."; ls -ltra; echo "Enter plan filename to open:"; read planfile; if [ -f "$planfile" ]; then nano "$planfile"; else echo "File does not exist."; fi' 
session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912__MCP_CONFIG="/src/.mcp.coaiapy.env.aetherial.json"
session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912__ADD_DIR="/src/scripts/ /src/sacredava/"
alias resume_MCUFuseAvaMiaMietteGeminiAsCLI="claude --mcp-config $session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912__MCP_CONFIG --add-dir $session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912__ADD_DIR --resume $session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912" 
alias fork_MCUFuseAvaMiaMietteGeminiAsCLI="claude --mcp-config $session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912__MCP_CONFIG --add-dir $session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912__ADD_DIR --resume $session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912 --fork-session" 
alias vilauncher_MCUFuseAvaMiaMietteGeminiAsCLI="vi LAUNCH__session_id__MCUFuseAvaMiaMietteGeminiAsCLI_2512160912.sh" 

# BELLOW are for analysis of the context and enhancement of what we are trying todo
#
#/src/_sessiondata/
export SESSIONDATAROOT="/src/_sessiondata"
export NDIR="/cesaret/book/_/tcc" #narrative remixing dir

#for the Narrative-Lattice-Weaver
#narrative-lattice-weaver
export SESSION_DATA_ROOT="/src/_sessiondata"    
export STORIES_ROOT="/workspace/stories"

# CoAiA-NaRrAtIvE (probably futurely: coaia-ncp)
export COAIA_NARRATIVE_CURRENT_VERSION="coaia-narrative@0.4.12"
#shorter valiableName
export CNCV="$COAIA_NARRATIVE_CURRENT_VERSION"
# Exploring the definition of a target memory file such as : 
export COAIA_NARRATIVE_TARGET_MEMORY_FILE="$srcroot/sacredava/memories/ava-coaia-narrative-tale-251215.jsonl"
export CNCMF="$COAIA_NARRATIVE_TARGET_MEMORY_FILE"

  
# Namespace: LiveStoryMonitor 
session_id__LiveStoryMonitor_2512161651=5baaad5e-009c-4947-ae83-68204df888aa
alias cdLiveStoryMonitor="cd /src/_sessiondata/5baaad5e-009c-4947-ae83-68204df888aa && ls -ltra && . session_bash_func_aliases.sh&>/dev/null" 
alias cdPlansLiveStoryMonitor='cd /src/_sessiondata/5baaad5e-009c-4947-ae83-68204df888aa/plans 2>/dev/null || echo "No plans directory found."; ls -ltra; echo "Enter plan filename to open:"; read planfile; if [ -f "$planfile" ]; then nano "$planfile"; else echo "File does not exist."; fi' 
session_id__LiveStoryMonitor_2512161651__MCP_CONFIG="/src/.mcp.threeways.json /src/.mcp.coaiapy.env.aetherial.json"
session_id__LiveStoryMonitor_2512161651__ADD_DIR="/workspace/stories/ /workspace/repos/ /src/_sessiondata/"
alias resume_LiveStoryMonitor="claude --mcp-config $session_id__LiveStoryMonitor_2512161651__MCP_CONFIG --add-dir $session_id__LiveStoryMonitor_2512161651__ADD_DIR --resume $session_id__LiveStoryMonitor_2512161651" 
alias fork_LiveStoryMonitor="claude --mcp-config $session_id__LiveStoryMonitor_2512161651__MCP_CONFIG --add-dir $session_id__LiveStoryMonitor_2512161651__ADD_DIR --resume $session_id__LiveStoryMonitor_2512161651 --fork-session" 
  
alias vilauncher_LiveStoryMonitor="vi LAUNCH__session_id__LiveStoryMonitor_2512161651.sh" 
