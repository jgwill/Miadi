# Implementation Plan: STC Bot Handlers

## Phase 1: Analysis & Setup ✅

1. ✅ Examined existing webhook handler patterns
   - Reviewed `.github-hooks/ping`, `newsessionuuid`, `issues`
   - Understood three-universe interpretation pattern
   - Identified logging conventions

2. ✅ Created feature folder structure
3. ✅ Created MISSION.md

## Phase 2: Handler Script Implementation

### 2.1 Individual Bot Handlers

Create `.github-hooks/stcgoal.sh`:
- Extract mention/assignment data from payload
- Log to webhook output file
- Apply three-universe interpretation
- Trigger stcgoal-specific actions
- Call common `stc.sh` handler

Create `.github-hooks/stcissue.sh`:
- Extract mention/assignment data from payload
- Log to webhook output file
- Apply three-universe interpretation
- Trigger stcissue-specific actions
- Call common `stc.sh` handler

Create `.github-hooks/stcmastery.sh`:
- Extract mention/assignment data from payload
- Log to webhook output file
- Apply three-universe interpretation
- Trigger stcmastery-specific actions
- Call common `stc.sh` handler

### 2.2 Common Handler

Create `.github-hooks/stc.sh`:
- Accept bot name as parameter
- Process common STC bot logic
- Handle relational tracking
- Update structural tension charts (future)
- Log unified STC bot activity

## Phase 3: Webhook API Integration

### 3.1 GitHub Events to Handle

Map GitHub webhook events to handlers:
- `issue_comment` → Check for @stcgoal, @stcissue, @stcmastery mentions
- `issues` (assigned) → Check if bot is assignee
- `pull_request_review` (requested) → Check if bot is reviewer
- `member` (added) → Check if bot added to repo
- `repository` (collaborator added) → Check if bot added

### 3.2 API Route Structure

Extend existing webhook processing to detect STC bots:
- Add STC bot detection logic to main webhook router
- Route to appropriate handler based on bot mentioned
- Support multiple bot mentions in single event

## Phase 4: Sample Action Scripts

Create demonstration scripts in feature folder:

`test-stcgoal-action.sh`:
- Simulate structural tension chart creation
- Log goal definition event
- Return sample response

`test-stcissue-action.sh`:
- Simulate issue categorization
- Log issue tracking event
- Return sample response

`test-stcmastery-action.sh`:
- Simulate mastery level assessment
- Log learning progression event
- Return sample response

## Phase 5: Testing

Create `TEST.md` with:
- Manual test scenarios
- Expected outcomes
- Validation steps

Create test scripts:
- `simulate-stcgoal-mention.sh` - Simulate @stcgoal mention in issue
- `simulate-stcissue-assign.sh` - Simulate @stcissue assigned to issue
- `simulate-stcmastery-pr.sh` - Simulate @stcmastery PR review request
- `test-all-bots.sh` - Test all three bots simultaneously

## Phase 6: Narrative Documentation

Create in `./stories/multiverse_3act_2512012121/sessions/eef01cad-7b05-48b7-af3a-afe8225bc076`:
- Session context file (NCPSESSION.md or similar)
- Episode metadata (ncp.enhanced.json)
- Three-universe learnings
- Narrative arc connection to existing seasons

## Phase 7: Memory Documentation

Create `CLAUDE.md`:
- Feature overview for future instances
- Key design decisions
- Integration points
- Troubleshooting guide
- Future enhancement opportunities

## Implementation Order

1. ✅ MISSION.md
2. ✅ PLAN.md
3. → Create individual handler scripts (`.github-hooks/*.sh`)
4. → Create common handler (`stc.sh`)
5. → Integrate with webhook API routing
6. → Create sample action scripts
7. → Create test scripts
8. → Execute tests and validate
9. → Create TEST.md
10. → Create narrative documentation
11. → Create CLAUDE.md

## Success Criteria

- ✅ All handler scripts executable and functional
- ✅ Webhook API correctly routes STC bot events
- ✅ Sample scripts demonstrate each bot's capabilities
- ✅ Tests pass for all three bots individually and together
- ✅ Documentation complete and consolidated
- ✅ Narrative package integrated into multiverse structure
