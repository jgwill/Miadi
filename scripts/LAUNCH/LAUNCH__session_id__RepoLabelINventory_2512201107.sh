#!/bin/bash
. _env.sh
export SESSION_ID=76792563-963c-4d00-ab09-124eac8b47cb
export session_id__RepoLabelINventory_2512201107
export session_id__RepoLabelINventory_2512201107__MCP_CONFIG
export session_id__RepoLabelINventory_2512201107__ADD_DIR
claude "we will receive webhook of repo having new label created and we want to keep track of these additional labels created by repo.  create a subfolder $SESSION_ID/ in which you will draft the data structure as database specialist and software architecture.  git log . shall give you an idea of what hapenned and in @.github-hooks/ are various handler that gets fired and we would have a new handler for when 1. a new label is created on a repo (name + description) 2. when a label is being applied to an issue, we will want to inventory that.  tail ../logs-webhook-output.log ../logs.miadi.log to expect 2 samples of that (I will run the sample label creation (expect a label named: actionnable description: implies that in context of webhook, the Miadi handler will trigger automated non-interactive agents" --mcp-config $session_id__RepoLabelINventory_2512201107__MCP_CONFIG --add-dir $session_id__RepoLabelINventory_2512201107__ADD_DIR --session-id $session_id__RepoLabelINventory_2512201107 --model opus

#--permission-mode plan
