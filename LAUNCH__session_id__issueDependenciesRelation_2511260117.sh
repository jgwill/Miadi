#!/bin/bash
. _env.sh
export SESSION_ID=70bf3219-3258-4668-b421-30d054dbce7d
export session_id__issueDependenciesRelation_2511260117
export session_id__issueDependenciesRelation_2511260117__MCP_CONFIG
export session_id__issueDependenciesRelation_2511260117__ADD_DIR
claude "I will be interested in doing something with webhook from github for events like : Issue dependencies
Issue dependencies - such as blocked by or blocking - added or removed. ; Stars
A star is created or deleted from a repository. ; Sub issues
Sub-issues added or removed, and parent issues added or removed.; there is an ETL that transforms some of the events to store them on REDIS ...


" \
	--mcp-config $session_id__issueDependenciesRelation_2511260117__MCP_CONFIG \
	--add-dir $session_id__issueDependenciesRelation_2511260117__ADD_DIR \
	--session-id $session_id__issueDependenciesRelation_2511260117 \
	--permission-mode plan

