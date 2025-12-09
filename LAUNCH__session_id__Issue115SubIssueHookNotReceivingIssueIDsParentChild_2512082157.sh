#!/bin/bash
. _env.sh
export SESSION_ID=82e66d99-97e8-4842-ba3f-9d89b37558a3
export session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157
export session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__MCP_CONFIG
export session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__ADD_DIR
claude "we will work on making jgwill/Miadi#115 issue fully working, a subissue bug should be added, when the @.github-hooks/sub_issues is successfully trigered when receiving a github webhook, the output will be: 📊 Parent Issue: #0 📎 Sub Issue: #0 when an event of a subissue is received by webhook but obviously, that should not be #0 for both of them.  I guess that something needs care in what happens when a subissue gets created an received and fired the .github-hooks/sub_issues
" \
  --mcp-config $session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__MCP_CONFIG \
  --add-dir $session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__ADD_DIR \
  --session-id $session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157 \
  --model sonnet \
  --ide

#--permission-mode plan
