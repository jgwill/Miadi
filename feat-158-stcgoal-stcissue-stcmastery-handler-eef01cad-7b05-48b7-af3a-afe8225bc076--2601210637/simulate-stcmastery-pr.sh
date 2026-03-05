#!/bin/bash
# Test script for @stcmastery bot review request on PR

FEATURE_DIR="/a/src/Miadi-18/feat-158-stcgoal-stcissue-stcmastery-handler-eef01cad-7b05-48b7-af3a-afe8225bc076--2601210637"

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "🧪 Test: Simulating @stcmastery review request on PR"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"

# Create test payload simulating GitHub pull_request.review_requested webhook
cat > "$FEATURE_DIR/test-payload-stcmastery.json" <<'EOF'
{
  "action": "review_requested",
  "pull_request": {
    "number": 87,
    "title": "feat: Add RAG integration for narrative retrieval",
    "body": "This PR implements RAG (Retrieval-Augmented Generation) for better narrative context.",
    "state": "open",
    "labels": ["enhancement", "AI"],
    "assignees": [],
    "requested_reviewers": [
      {
        "login": "stcmastery"
      }
    ],
    "user": {
      "login": "jgwill"
    },
    "base": {
      "ref": "main"
    },
    "head": {
      "ref": "feat-rag-integration"
    },
    "draft": false,
    "changed_files": 12,
    "additions": 456,
    "deletions": 89
  },
  "requested_reviewer": {
    "login": "stcmastery"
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

echo "📄 Test payload created: test-payload-stcmastery.json"
echo ""
echo "🚀 Sending webhook to localhost:3335..."

curl -X POST http://localhost:3335/api/workflow/webhook \
  -H "Content-Type: application/json" \
  -H "x-github-event: pull_request" \
  -d @"$FEATURE_DIR/test-payload-stcmastery.json" \
  2>/dev/null | jq .

echo ""
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
echo "✅ Test complete - check logs for handler execution:"
echo "   tail -20 /src/logs-webhook-output.log"
echo "   tail -20 /a/src/logs.miadi.log"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━"
