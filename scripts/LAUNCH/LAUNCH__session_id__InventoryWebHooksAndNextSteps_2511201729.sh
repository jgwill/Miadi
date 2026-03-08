#!/bin/bash
. _env.sh
export SESSION_ID=2893dbfb-3436-44b3-903d-ded38cbcdea1
export session_id__InventoryWebHooksAndNextSteps_2511201729
export session_id__InventoryWebHooksAndNextSteps_2511201729__MCP_CONFIG
export session_id__InventoryWebHooksAndNextSteps_2511201729__ADD_DIR
#new pattern where we can add related issues
export session_id__InventoryWebHooksAndNextSteps_2511201729__related_issues

claude "what happens when webhook : Discussions
Discussion created, edited, closed, reopened, pinned, unpinned, locked, unlocked, transferred, answered, unanswered, labeled, unlabeled, had its category changed, or was deleted. or and : Discussion comments
Discussion comment created, edited, or deleted.; when : Forks
Repository forked.; Issue comments
Issue comment created, edited, or deleted. ; when: Issue dependencies
Issue dependencies - such as blocked by or blocking - added or removed. ;Issues
Issue opened, edited, deleted, transferred, pinned, unpinned, closed, reopened, assigned, unassigned, labeled, unlabeled, milestoned, demilestoned, locked, unlocked, typed, or untyped.;￼Labels
Label created, edited or deleted.;Milestones
Milestone created, closed, opened, edited, or deleted.;Packages
GitHub Packages published or updated in a repository.;￼Pull requests
Pull request assigned, auto merge disabled, auto merge enabled, closed, converted to draft, demilestoned, dequeued, edited, enqueued, labeled, locked, milestoned, opened, ready for review, reopened, review request removed, review requested, synchronized, unassigned, unlabeled, or unlocked.;￼Pull request reviews
Pull request review submitted, edited, or dismissed.;Pull request review comments
Pull request diff comment created, edited, or deleted.;Pull request review threads
A pull request review thread was resolved or unresolved.; when: Pushes
Git push to a repository.;Releases
Release created, edited, published, unpublished, or deleted. ; Stars
A star is created or deleted from a repository.



;when: Sub issues
Sub-issues added or removed, and parent issues added or removed. which is an important structural-tension charting relationship; Wiki
Wiki page updated.;Watches
User stars a repository. ;  All of these Github Webhook events trigger something, maybe we have to think in terms of how the coaia-spiral with the MCP named: STC-Miadi-EDA-Webhooks could be helping structure what we receive , describe what we currently do (I know that we currently do some ETC and store keys inside the MCP named: threeways (that with some commands of the @mcp_server you are capable to scan and retrieve).  There is also an initial event when we add a webhook initially, which is kind of an initial registration of a new repository that will be part of this story.) ; please note that many of the ....

RELATED context:

## ISSUES

$session_id__InventoryWebHooksAndNextSteps_2511201729__related_issues

"\
	--mcp-config $session_id__InventoryWebHooksAndNextSteps_2511201729__MCP_CONFIG \
	--add-dir $session_id__InventoryWebHooksAndNextSteps_2511201729__ADD_DIR \
	--session-id $session_id__InventoryWebHooksAndNextSteps_2511201729 \
	--permission-mode plan
