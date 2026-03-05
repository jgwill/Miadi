# Mission: STC Bot Users Webhook Handler Implementation

## Objective

Implement webhook handlers and scripts for three specialized bot users:
- **@stcgoal** - Structural Tension Chart Goal tracking bot
- **@stcissue** - Issue management and tracking bot
- **@stcmastery** - Mastery and learning progression bot

## Requirements

### 1. Bot Handler Scripts
Create individual handlers in `.github-hooks/`:
- `stcgoal.sh` - Handler for @stcgoal bot interactions
- `stcissue.sh` - Handler for @stcissue bot interactions
- `stcmastery.sh` - Handler for @stcmastery bot interactions
- `stc.sh` - Common handler triggered by ANY of the three bots

### 2. GitHub Events to Handle
The handlers must respond to the following GitHub events:
- **Mentions** in issues and comments
- **Bot added to repository** (member/collaborator events)
- **Issue assigned** to bot
- **PR review assigned** to bot
- Any other GitHub user mention events (similar to @copilot triggers)

### 3. Webhook API Endpoints
Create corresponding API endpoints to receive and route webhook events to the appropriate handlers.

### 4. Implementation Pattern
Follow the existing pattern observed in:
- `.github-hooks/ping` - Repository webhook registration
- `.github-hooks/newsessionuuid` - Session creation events
- `.github-hooks/issues` - Issue events
- Use three-universe interpretation (Engineer, Ceremony, Story)
- Log to `/src/logs-webhook-output.log` and `/a/src/logs.miadi.log`

### 5. Sample Scripts
Each handler should trigger sample action scripts that demonstrate:
- What the bot is designed to do
- How it processes the event
- What output/response it generates

### 6. Narrative Documentation
Create narrative-driven storytelling package in:
`./stories/multiverse_3act_2512012121/sessions/eef01cad-7b05-48b7-af3a-afe8225bc076`

Following the structure observed in other session folders.

## Constraints

- **NO EXCEPTION**: All working files, tests, and documentation for this feature go in:
  `./feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637`
- Keep implementation clean - minimal documentation pollution
- Update existing documentation only when necessary
- Store memory for future instances in `CLAUDE.md`

## Deliverables

1. ✅ MISSION.md (this file)
2. ⬜ PLAN.md
3. ⬜ Implementation:
   - `.github-hooks/stcgoal.sh`
   - `.github-hooks/stcissue.sh`
   - `.github-hooks/stcmastery.sh`
   - `.github-hooks/stc.sh`
   - Webhook API endpoints
4. ⬜ TEST.md with test scenarios
5. ⬜ Test scripts in feature folder
6. ⬜ CLAUDE.md memory file
7. ⬜ Narrative package in sessions folder

## GitHub Issue Reference

Issue: jgwill/Miadi#158
Session UUID: eef01cad-7b05-48b7-af3a-afe8225bc076
Timestamp: 2026-01-21T11:47:08.761Z
