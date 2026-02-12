# STC Bot Handlers - Feature Implementation

**Issue**: jgwill/Miadi#158  
**Session**: eef01cad-7b05-48b7-af3a-afe8225bc076  
**Date**: 2026-01-21  
**Status**: ✅ Complete  

---

## What Was Built

Three specialized webhook handlers that respond to GitHub bot mentions:

- **@stcgoal** - Structural Tension Chart goal tracking
- **@stcissue** - Issue management and categorization  
- **@stcmastery** - Mastery level assessment and learning progression

Plus a common handler that processes unified STC bot logic.

---

## Files Created

### Core Implementation
- `.github-hooks/stcgoal` - @stcgoal bot handler
- `.github-hooks/stcissue` - @stcissue bot handler
- `.github-hooks/stcmastery` - @stcmastery bot handler
- `.github-hooks/stc` - Common unified handler
- `lib/stc-bot-detector.ts` - Bot mention detection
- `app/api/workflow/webhook/route.ts` - Integration (modified)

### Documentation
- `MISSION.md` - Requirements verbatim
- `PLAN.md` - Implementation roadmap
- `TEST.md` - Test scenarios
- `CLAUDE.md` - Memory for future instances
- `README.md` - This file

### Test Infrastructure  
- `simulate-stcgoal-mention.sh` - Test @stcgoal
- `simulate-stcissue-assign.sh` - Test @stcissue
- `simulate-stcmastery-pr.sh` - Test @stcmastery
- `test-all-bots.sh` - Integration tests
- `test-payload-*.json` - Sample payloads

### Narrative
- `stories/.../sessions/eef01.../NCPSESSION.md` - Episode narrative

---

## How It Works

1. **Webhook Received**: GitHub sends event to `/api/workflow/webhook`
2. **Bot Detection**: `STCBotDetector` scans payload for @stcgoal, @stcissue, @stcmastery
3. **Handler Execution**: Detected bot triggers specific handler (e.g., `.github-hooks/stcgoal`)
4. **Three-Universe Processing**: Handler interprets event through Engineer/Ceremony/Story lenses
5. **Common Processing**: Specific handler calls `.github-hooks/stc` for unified logic
6. **Logging**: Activity logged to `/src/logs-webhook-output.log` and `/a/src/logs.miadi.log`

---

## Testing

Run all tests:
\`\`\`bash
bash test-all-bots.sh
\`\`\`

Individual tests:
\`\`\`bash
bash simulate-stcgoal-mention.sh
bash simulate-stcissue-assign.sh  
bash simulate-stcmastery-pr.sh
\`\`\`

Verify execution:
\`\`\`bash
tail -30 /src/logs-webhook-output.log | grep STC
\`\`\`

---

## Key Learnings

1. **No .sh Extensions**: Webhook handlers in `.github-hooks/` must have NO file extensions
2. **Async Execution**: Handlers run async to prevent blocking webhook response
3. **Three-Universe Pattern**: All handlers interpret events through Engineer/Ceremony/Story
4. **Detection First**: Bot detection happens before handler execution
5. **Common Logic**: Shared processing goes in the `stc` common handler

---

## Next Steps (Future Work)

- [ ] Implement actual goal tracking in `stcgoal` handler
- [ ] Add AI-powered issue categorization in `stcissue` handler  
- [ ] Build mastery assessment in `stcmastery` handler
- [ ] Store STC data in Redis for agent retrieval
- [ ] Link to Live Story Monitor
- [ ] Create visualization for structural tension charts

---

## Documentation Structure

\`\`\`
feat-158-stcgoal-stcissue-stcmastery-handler-.../
├── README.md               ← You are here
├── MISSION.md              ← Requirements
├── PLAN.md                 ← Roadmap
├── TEST.md                 ← Test docs
├── CLAUDE.md               ← Future instance memory
├── simulate-*.sh           ← Test scripts
└── test-payload-*.json     ← Sample data
\`\`\`

---

*Implementation follows the Miadi platform's three-universe pattern: technical precision (Engineer), relational integrity (Ceremony), and narrative coherence (Story Engine).*
