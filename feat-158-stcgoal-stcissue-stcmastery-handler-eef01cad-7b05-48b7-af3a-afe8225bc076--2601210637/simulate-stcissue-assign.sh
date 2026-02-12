#!/bin/bash
# Test script for @stcissue bot assigned to issue

FEATURE_DIR="/a/src/Miadi-18/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 Test: Simulating @stcissue assigned to issue"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Create test payload simulating GitHub issues.assigned webhook
cat > "$FEATURE_DIR/test-payload-stcissue.json" <<'EOF'
{
  "action": "assigned",
  "issue": {
    "number": 159,
    "title": "Bug: Webhook handler not processing labels correctly",
    "body": "The label webhook handler is not updating Redis properly. Needs investigation.",
    "state": "open",
    "labels": ["bug", "priority:high"],
    "assignees": [
      {
        "login": "stcissue"
      }
    ],
    "user": {
      "login": "jgwill"
    }
  },
  "assignee": {
    "login": "stcissue"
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

echo "📄 Test payload created: test-payload-stcissue.json"
echo ""
echo "🚀 Sending webhook to localhost:3335..."

curl -X POST http://localhost:3335/api/workflow/webhook \
  -H "Content-Type: application/json" \
  -H "x-github-event: issues" \
  -d @"$FEATURE_DIR/test-payload-stcissue.json" \
  2>/dev/null | jq .

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Test complete - check logs for handler execution:"
echo "   tail -20 /src/logs-webhook-output.log"
echo "   tail -20 /a/src/logs.miadi.log"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
