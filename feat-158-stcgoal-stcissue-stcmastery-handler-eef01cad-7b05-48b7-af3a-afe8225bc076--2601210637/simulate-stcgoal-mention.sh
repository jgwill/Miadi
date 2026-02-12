#!/bin/bash
# Test script for @stcgoal bot mention in issue comment

FEATURE_DIR="/a/src/Miadi-18/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 Test: Simulating @stcgoal mention in issue comment"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Create test payload simulating GitHub issue_comment webhook
cat > "$FEATURE_DIR/test-payload-stcgoal.json" <<'EOF'
{
  "action": "created",
  "issue": {
    "number": 158,
    "title": "Implement STC Bot Handlers",
    "body": "We need webhook handlers for @stcgoal, @stcissue, and @stcmastery bots.",
    "state": "open",
    "labels": ["enhancement", "automation"],
    "assignees": [],
    "user": {
      "login": "jgwill"
    }
  },
  "comment": {
    "id": 1234567890,
    "body": "Hey @stcgoal, can you track this as a goal: 'Complete STC bot implementation by end of week'",
    "user": {
      "login": "jgwill"
    },
    "created_at": "2026-01-21T11:47:08Z"
  },
  "repository": {
    "full_name": "jgwill/Miadi",
    "name": "Miadi",
    "owner": {
      "login": "jgwill"
    },
    "private": false,
    "default_branch": "main"
  },
  "sender": {
    "login": "jgwill"
  }
}
EOF

echo "📄 Test payload created: test-payload-stcgoal.json"
echo ""
echo "🚀 Sending webhook to localhost:3335..."

curl -X POST http://localhost:3335/api/workflow/webhook \
  -H "Content-Type: application/json" \
  -H "x-github-event: issue_comment" \
  -d @"$FEATURE_DIR/test-payload-stcgoal.json" \
  2>/dev/null | jq .

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Test complete - check logs for handler execution:"
echo "   tail -20 /src/logs-webhook-output.log"
echo "   tail -20 /a/src/logs.miadi.log"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
