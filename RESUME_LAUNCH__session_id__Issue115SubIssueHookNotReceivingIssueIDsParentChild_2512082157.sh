#!/bin/bash
. _env.sh
export SESSION_ID=82e66d99-97e8-4842-ba3f-9d89b37558a3
export session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157
export session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__MCP_CONFIG
export session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__ADD_DIR
claude  \
  --mcp-config $session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__MCP_CONFIG \
  --add-dir $session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157__ADD_DIR \
  --resume $session_id__Issue115SubIssueHookNotReceivingIssueIDsParentChild_2512082157 \
  --model sonnet \
  --ide

#--permission-mode plan
