# Test Documentation: STC Bot Handlers

## Test Overview

This document outlines test scenarios for the STC (Structural Tension Chart) bot webhook handlers.

## Test Environment

- **Server**: localhost:3335 (Next.js dev server)
- **Webhook Endpoint**: `/api/workflow/webhook`
- **Log Files**:
  - `/src/logs-webhook-output.log` - Human-readable webhook activity
  - `/a/src/logs.miadi.log` - Structured JSON logs

## Test Scripts

All test scripts are located in this feature folder and are executable.

### 1. Test @stcgoal Mention
**Script**: `simulate-stcgoal-mention.sh`

**Scenario**: User mentions @stcgoal in an issue comment

**Expected Behavior**:
- ✅ Webhook received and processed
- ✅ `stcgoal` handler triggered
- ✅ Three-universe interpretation logged
- ✅ Common `stc` handler triggered
- ✅ Structured logs written

**Test Command**:
\`\`\`bash
bash simulate-stcgoal-mention.sh
\`\`\`

**Validation**:
\`\`\`bash
# Check webhook output log
tail -30 /src/logs-webhook-output.log | grep -A10 "STCGoal"

# Check structured log
tail -10 /a/src/logs.miadi.log | grep stcgoal
\`\`\`

**Test Results**: ✅ PASSED
- Handler correctly detected @stcgoal mention
- Three-universe interpretation displayed
- Common handler invoked

---

### 2. Test @stcissue Assignment
**Script**: `simulate-stcissue-assign.sh`

**Scenario**: @stcissue bot is assigned to an issue

**Expected Behavior**:
- ✅ Webhook received and processed
- ✅ `stcissue` handler triggered for assignment
- ✅ Issue details logged (title, state, labels)
- ✅ Common `stc` handler triggered
- ✅ Structured logs written

**Test Command**:
\`\`\`bash
bash simulate-stcissue-assign.sh
\`\`\`

**Validation**:
\`\`\`bash
tail -30 /src/logs-webhook-output.log | grep -A10 "STCIssue"
tail -10 /a/src/logs.miadi.log | grep stcissue
\`\`\`

---

### 3. Test @stcmastery PR Review
**Script**: `simulate-stcmastery-pr.sh`

**Scenario**: @stcmastery bot is requested as PR reviewer

**Expected Behavior**:
- ✅ Webhook received and processed
- ✅ `stcmastery` handler triggered for review request
- ✅ PR details logged (number, title, changed files)
- ✅ Common `stc` handler triggered
- ✅ Structured logs written

**Test Command**:
\`\`\`bash
bash simulate-stcmastery-pr.sh
\`\`\`

**Validation**:
\`\`\`bash
tail -30 /src/logs-webhook-output.log | grep -A10 "STCMastery"
tail -10 /a/src/logs.miadi.log | grep stcmastery
\`\`\`

---

### 4. Test All Bots (Integration)
**Script**: `test-all-bots.sh`

**Scenario**: Sequential testing of all three STC bots

**Expected Behavior**:
- ✅ All three handlers execute successfully
- ✅ Common handler invoked three times (once per bot)
- ✅ No errors or failures
- ✅ Logs show proper execution sequence

**Test Command**:
\`\`\`bash
bash test-all-bots.sh
\`\`\`

**Validation**:
\`\`\`bash
# Review summary
tail -50 /src/logs-webhook-output.log | grep -E "STCGoal|STCIssue|STCMastery|Common STC"
\`\`\`

---

## Manual Test Scenarios

### Scenario 1: Multiple Bot Mentions in Single Comment
**Setup**: Create issue comment mentioning all three bots
\`\`\`
Hey @stcgoal, @stcissue, @stcmastery - please review this implementation!
\`\`\`

**Expected**: All three handlers trigger simultaneously

### Scenario 2: Bot Added as Repository Collaborator
**Setup**: Add @stcgoal as repository collaborator
**Event**: `member` webhook with action `added`
**Expected**: `stcgoal` handler detects member event

### Scenario 3: Bot Mentioned in Issue Body
**Setup**: Create issue with @stcissue in description
**Event**: `issues` webhook with action `opened`
**Expected**: `stcissue` handler detects mention in issue body

---

## Test Results Summary

| Test | Status | Date | Notes |
|------|--------|------|-------|
| @stcgoal mention | ✅ PASSED | 2026-01-21 | Handler triggered, logs correct |
| @stcissue assign | ⏳ PENDING | - | Ready for testing |
| @stcmastery PR review | ⏳ PENDING | - | Ready for testing |
| Integration (all bots) | ⏳ PENDING | - | Ready for testing |

---

## Known Issues

None identified during initial testing.

---

## Future Test Cases

1. **Stress Testing**: Rapid-fire webhook events
2. **Concurrent Execution**: Multiple bot mentions in parallel events
3. **Error Handling**: Invalid payloads, malformed JSON
4. **Permission Testing**: Bot without repository access
5. **Deduplication**: Same event triggering multiple times

---

## Test Data Cleanup

Test payloads are stored in this feature folder:
- `test-payload-stcgoal.json`
- `test-payload-stcissue.json`
- `test-payload-stcmastery.json`

These can be safely deleted after testing or used for future regression tests.
