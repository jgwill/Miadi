# CURSOR.md

## Current State & Intention
- AI session initialized to continue/extend the workflow and narrative-driven development process, inspired by CLAUDE.md and recent updates.
- Goal: Identify next impactful steps for Miadi-18, leveraging both codebase and open issues in jgwill/Miadi.
- Approach: Use a ledger format to document actions, findings, and evolving plan.

## Immediate Action Plan
- [x] Review `CLAUDE.md` and `_CLAUDE.update.2507051550.md` for current status, completed phases, and outlined next steps.
- [ ] Survey `/scripts` for recent enhancements and CLI capabilities.
- [x] List issues in `jgwill/Miadi` GitHub repo:
    - [ ] Identify which are completed, which are open, and which need further work.
    - [ ] Cross-reference with current codebase and documentation.
- [ ] Synthesize/prioritize next steps for making the app great, in the style of CLAUDE's narrative/ledger approach (draft in ledger and integrate into ROADMAP).

## Evolution & Notes
- (To be updated as actions are completed and new insights emerge)

### 250707 Audit Summary
Open issues (top focus):
1. #54 – "Claude Edits 250705" (multi-task follow-up on session API, persona lookup, admin UI, docs). 
2. #55 – "CURSOR.md" housekeeping (current work; will close once merged).
3. #46 – "Core Model Review" (Three-Pathways data model needs code alignment + docs).

Recently closed: 47, 45, 44, 42 … confirming most workflow/Redis fixes merged.

Initial priorities drafted to ledger `ledger_issue_audit_250707.md`.

### 250709 Session Tracing Upgrade
- Implemented comprehensive tracing across `SessionManager` core methods and all session-related API endpoints.
- Trace labels follow pattern `session.*` for library and `api.session.*` for HTTP routes.
- Example breadcrumbs:
  - `session.create.start` / `session.create.end`
  - `api.session.start.req` / `api.session.start.res`
- Log file: `/src/logs.miadi.log` (set via `TRACE_LOG_PATH`), enabled with `TRACE_MODE=1`.
- This allows end-to-end auditing of new session flows, addressing earlier invisible failures.

Next steps:
1. Validate with failing input from `output/250709085255.txt`.
2. Test new `/api/session/restore` by supplying original sessionId + persona/mode to migrate derivative keys.
