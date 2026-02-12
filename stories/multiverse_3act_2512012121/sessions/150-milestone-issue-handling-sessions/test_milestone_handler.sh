#!/bin/bash
# Test script for milestone issue handling deduplication and session reuse

TEST_PAYLOAD=$(cat <<'EOF'
{
  "issue": {
    "number": 999,
    "title": "Test Issue for Session Tracking",
    "body": "This is a test issue to verify session tracking works correctly.",
    "labels": ["test"],
    "milestone": {
      "number": 99,
      "title": "Test Milestone Session Tracking",
      "description": "Testing milestone session reuse",
      "due_on": "2026-01-31T00:00:00Z",
      "html_url": "https://github.com/test/test/milestone/99"
    },
    "html_url": "https://github.com/test/test/issues/999"
  },
  "repository": {
    "owner": "testowner",
    "name": "testrepo",
    "defaultBranch": "main"
  },
  "action": "opened"
}
EOF
)

echo "🧪 Testing Milestone Handler"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo ""
echo "📦 Test Scenario 1: First issue in milestone"
echo "   Expected: Create new session"
echo ""

# Clean up any existing test session
rm -f /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json
rm -f /a/src/_sessiondata/webhook_dedup/testowner_testrepo_999_opened

export WEBHOOK_ACTION="opened"
export WEBHOOK_TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)"
export GIT_USER="$USER"

# Note: This will fail at Claude invocation but we can check the session file
echo "$TEST_PAYLOAD" | /a/src/Miadi/.github-hooks/milestone_issue_handler 2>&1 | tee /tmp/test_output_1.log

echo ""
echo "📊 Session Registry Check:"
if [ -f /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json ]; then
    echo "✅ Session file created"
    cat /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json | jq .
    SESSION_ID_1=$(jq -r '.session_id' /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json)
else
    echo "❌ Session file NOT created"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📦 Test Scenario 2: Duplicate webhook (within 10 seconds)"
echo "   Expected: Skip processing (deduplication)"
echo ""

sleep 1
echo "$TEST_PAYLOAD" | /a/src/Miadi/.github-hooks/milestone_issue_handler 2>&1 | tee /tmp/test_output_2.log

if grep -q "Duplicate webhook event detected" /tmp/test_output_2.log; then
    echo "✅ Deduplication working"
else
    echo "❌ Deduplication FAILED"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "📦 Test Scenario 3: Second issue in same milestone"
echo "   Expected: Resume existing session"
echo ""

# Clear dedup file to allow processing
rm -f /a/src/_sessiondata/webhook_dedup/testowner_testrepo_1000_opened

TEST_PAYLOAD_2=$(cat <<'EOF'
{
  "issue": {
    "number": 1000,
    "title": "Second Test Issue",
    "body": "Second issue in same milestone",
    "labels": ["test"],
    "milestone": {
      "number": 99,
      "title": "Test Milestone Session Tracking",
      "description": "Testing milestone session reuse",
      "due_on": "2026-01-31T00:00:00Z",
      "html_url": "https://github.com/test/test/milestone/99"
    },
    "html_url": "https://github.com/test/test/issues/1000"
  },
  "repository": {
    "owner": "testowner",
    "name": "testrepo",
    "defaultBranch": "main"
  },
  "action": "opened"
}
EOF
)

echo "$TEST_PAYLOAD_2" | /a/src/Miadi/.github-hooks/milestone_issue_handler 2>&1 | tee /tmp/test_output_3.log

echo ""
echo "📊 Session Registry Check:"
if [ -f /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json ]; then
    cat /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json | jq .
    SESSION_ID_2=$(jq -r '.session_id' /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json)

    if [ "$SESSION_ID_1" = "$SESSION_ID_2" ]; then
        echo "✅ Session ID unchanged (reused): $SESSION_ID_1"
    else
        echo "❌ Session ID changed (should have been reused)"
        echo "   First:  $SESSION_ID_1"
        echo "   Second: $SESSION_ID_2"
    fi

    ISSUES_COUNT=$(jq '.issues_processed | length' /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json)
    echo "📊 Issues processed: $ISSUES_COUNT (expected: 2)"
fi

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧹 Cleanup"
rm -f /a/src/_sessiondata/milestone_sessions/testowner__testrepo__milestone-99.json
rm -f /a/src/_sessiondata/webhook_dedup/testowner_testrepo_*
rm -f /tmp/test_output_*.log
echo "✅ Test artifacts cleaned up"
