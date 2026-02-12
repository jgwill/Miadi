# Feature Memory: STC Bot Webhook Handlers

## Overview

This feature implements webhook handlers for three specialized GitHub bot users that work together to track structural tension, issues, and mastery progression in software development projects.

## The Three STC Bots

### @stcgoal - Structural Tension Chart Goal Tracker
**Purpose**: Tracks project goals and structural tension between current reality and vision
**Triggers**: 
- Mentioned in issues, comments, PRs
- Assigned to issues
**Handler**: `.github-hooks/stcgoal`

### @stcissue - Issue Management Bot
**Purpose**: Manages, categorizes, and tracks issues throughout their lifecycle
**Triggers**:
- Mentioned in issues, comments
- Assigned to issues
**Handler**: `.github-hooks/stcissue`

### @stcmastery - Mastery & Learning Progression Bot
**Purpose**: Assesses code quality, tracks learning milestones, suggests skill development
**Triggers**:
- Mentioned in comments, PRs
- Requested as PR reviewer
**Handler**: `.github-hooks/stcmastery`

### Common Handler
**Purpose**: Unified processing for all STC bots
**Location**: `.github-hooks/stc`
**Invoked by**: Each specific bot handler calls the common handler

---

## Architecture

### Detection Layer
**File**: `lib/stc-bot-detector.ts`
**Responsibility**: Scans webhook payloads for STC bot mentions/assignments

**Key Methods**:
- `detectMentions(eventType, payload)` - Returns array of detected bot mentions
- `getHookEnv(mention, payload)` - Generates environment variables for handlers

**Detection Logic**:
- Scans issue/PR titles and bodies for `@stcgoal`, `@stcissue`, `@stcmastery`
- Checks assignees for bot usernames
- Checks PR reviewers for bot usernames
- Checks member events for bot additions

### Integration Point
**File**: `app/api/workflow/webhook/route.ts`
**Integration**: After webhook validation and ETL processing, before standard hook execution

**Flow**:
1. Webhook received and validated
2. ETL transforms payload to agent-friendly format
3. **STC bot detection runs** → detects bot mentions
4. For each detected bot → execute specific handler
5. Standard event hooks execute (issues, push, etc.)

### Handler Scripts
**Location**: `.github-hooks/`
**Naming**: No file extensions (matches existing convention: `ping`, `issues`, `newsessionuuid`)

**Execution Pattern**:
\`\`\`bash
# Specific bot handler receives payload via stdin
cat payload.json | .github-hooks/stcgoal

# Handler logs three-universe interpretation
# Handler calls common handler
cat payload.json | .github-hooks/stc "stcgoal"
\`\`\`

---

## Three-Universe Interpretation

Each handler interprets events through three lenses:

**🔧 Engineer's World**: Technical/functional perspective
- Example: "Goal tracking system activated"

**🟣 Ceremony World**: Relational/intentional perspective
- Example: "Structural tension acknowledged"

**🌸 Story Engine World**: Narrative/character perspective
- Example: "Character's objective established in narrative arc"

This pattern is consistent with the Miadi platform's narrative-ceremony-engineering triad.

---

## Webhook Events Handled

| Event Type | Action | Bot Detection |
|------------|--------|---------------|
| `issue_comment` | created | Check comment body for mentions |
| `issues` | opened, assigned | Check body for mentions, assignees list |
| `pull_request` | opened, review_requested | Check body for mentions, reviewer list |
| `member` | added | Check if added member is STC bot |

---

## Testing

### Test Scripts
All located in feature folder with `.sh` extension:
- `simulate-stcgoal-mention.sh` - Test @stcgoal mention
- `simulate-stcissue-assign.sh` - Test @stcissue assignment
- `simulate-stcmastery-pr.sh` - Test @stcmastery PR review
- `test-all-bots.sh` - Integration test for all bots

### Validation
Check logs after running tests:
\`\`\`bash
# Human-readable webhook activity
tail -30 /src/logs-webhook-output.log | grep "STC"

# Structured JSON logs
tail -10 /a/src/logs.miadi.log | grep "stc"
\`\`\`

---

## Implementation Notes

### Why No `.sh` Extensions?
The `.github-hooks/` directory follows Git hooks convention - executable files without extensions. This allows the hook execution system to find them by event type name.

**Incorrect**: `.github-hooks/stcgoal.sh`
**Correct**: `.github-hooks/stcgoal`

### Why Separate Common Handler?
The `stc` handler:
1. Processes unified logic shared by all three bots
2. Tracks cross-bot relationships (goals ← issues ← mastery)
3. Updates collective STC metrics
4. Prevents code duplication

### Async Execution
Handlers execute asynchronously (non-blocking) to prevent webhook timeout. The main webhook response returns immediately after storing the event.

---

## Future Enhancements

### Current State: Detection & Logging
Handlers currently detect mentions and log activity.

### Planned Features:
1. **Structural Tension Charts**: Visualize goals vs current reality
2. **Issue Categorization**: AI-powered issue classification
3. **Mastery Assessment**: Code quality scoring with learning recommendations
4. **Cross-Bot Intelligence**: Link goals → issues → skill development
5. **Redis Storage**: Persist STC data for agent retrieval
6. **Narrative Integration**: Connect to Live Story Monitor and multiverse sessions

---

## Troubleshooting

### Bot Not Triggering
1. Check handler exists: `ls -la .github-hooks/stcgoal`
2. Check handler is executable: `chmod +x .github-hooks/stcgoal`
3. Check logs for errors: `tail -50 /src/logs-webhook-output.log`
4. Verify webhook reached server: Check for event in logs

### Detection Not Working
1. Ensure bot name is lowercase in detection logic
2. Verify mention uses `@` prefix: `@stcgoal` not `stcgoal`
3. Check STCBotDetector logic in `lib/stc-bot-detector.ts`

### Common Handler Not Called
1. Check if `stc` handler exists and is executable
2. Verify specific handler calls common handler: `grep "stc.sh\|/stc" .github-hooks/stcgoal`

---

## Code Locations

### Core Implementation
- `lib/stc-bot-detector.ts` - Bot detection logic
- `app/api/workflow/webhook/route.ts` - Integration point (lines ~323-348)
- `.github-hooks/stcgoal` - @stcgoal handler
- `.github-hooks/stcissue` - @stcissue handler
- `.github-hooks/stcmastery` - @stcmastery handler
- `.github-hooks/stc` - Common handler

### Documentation
- `MISSION.md` - Requirements and objectives
- `PLAN.md` - Implementation roadmap
- `TEST.md` - Test scenarios and validation

### Test Infrastructure
- `test-payload-*.json` - Sample webhook payloads
- `simulate-*.sh` - Test execution scripts

---

## Session Context

**Issue**: jgwill/Miadi#158
**Session UUID**: eef01cad-7b05-48b7-af3a-afe8225bc076
**Implementation Date**: 2026-01-21
**Developer**: Claude (GitHub Copilot CLI)
**Feature Folder**: `feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637`

---

## Key Learnings for Future Instances

1. **Follow Naming Conventions**: `.github-hooks/` files have no extensions
2. **Async Matters**: Webhook handlers must be non-blocking
3. **Three-Universe Pattern**: All handlers use Engineer-Ceremony-Story interpretation
4. **Detection First**: Bot detection happens before handler execution
5. **Common Logic Separation**: Shared logic goes in `stc` common handler
6. **Comprehensive Testing**: Test all three bots individually AND together
7. **Log Everything**: Both human-readable and structured JSON logs

---

*This feature establishes the foundation for AI-assisted project management through specialized bot interactions, aligned with the Miadi platform's narrative-driven development philosophy.*
