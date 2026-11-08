#!/bin/bash

MIADI_API="${MIADI_API:-http://localhost:3335}"
WEBHOOK_ENDPOINT="$MIADI_API/api/workflow/webhook"

echo "Using webhook endpoint: $WEBHOOK_ENDPOINT"

# Helper function to send webhook
send_webhook() {
  EVENT_TYPE="$1"
  ACTION="$2"
  PAYLOAD="$3" # Now accepts payload content directly

  echo "--- Sending $EVENT_TYPE event with action $ACTION ---"
  curl -X POST "$WEBHOOK_ENDPOINT" \
       -H "Content-Type: application/json" \
       -H "X-GitHub-Event: $EVENT_TYPE" \
       -d "$PAYLOAD"
  echo ""
}

# --- Payloads ---
PAYLOAD_LABEL_CREATED='{
  "action": "created",
  "label": {
    "name": "test-label",
    "description": "A label for testing purposes",
    "color": "F0F0F0"
  },
  "repository": { "full_name": "test-owner/test-repo" },
  "sender": { "login": "test-user" }
}'

PAYLOAD_LABEL_EDITED_DESC='{
  "action": "edited",
  "label": {
    "name": "test-label",
    "description": "An updated description for testing",
    "color": "F0F0F0"
  },
  "changes": {
    "description": { "from": "A label for testing purposes" }
  },
  "repository": { "full_name": "test-owner/test-repo" },
  "sender": { "login": "test-user" }
}'

PAYLOAD_LABEL_EDITED_RENAME='{
  "action": "edited",
  "label": {
    "name": "renamed-label",
    "description": "An updated description for testing",
    "color": "F0F0F0"
  },
  "changes": {
    "name": { "from": "test-label" }
  },
  "repository": { "full_name": "test-owner/test-repo" },
  "sender": { "login": "test-user" }
}'

PAYLOAD_LABEL_DELETED='{
  "action": "deleted",
  "label": {
    "name": "renamed-label",
    "description": "An updated description for testing",
    "color": "F0F0F0"
  },
  "repository": { "full_name": "test-owner/test-repo" },
  "sender": { "login": "test-user" }
}'

PAYLOAD_ISSUES_LABELED_ACTIONNABLE='{
  "action": "labeled",
  "issue": {
    "number": 1,
    "title": "An actionnable issue",
    "labels": [ { "name": "actionnable", "color": "0E8A16" } ]
  },
  "label": { "name": "actionnable" },
  "repository": { "full_name": "test-owner/test-repo" },
  "sender": { "login": "test-user" }
}'

PAYLOAD_ISSUES_UNLABELED_ACTIONNABLE='{
  "action": "unlabeled",
  "issue": {
    "number": 1,
    "title": "An actionnable issue",
    "labels": []
  },
  "label": { "name": "actionnable" },
  "repository": { "full_name": "test-owner/test-repo" },
  "sender": { "login": "test-user" }
}'

# --- Send Webhooks ---
send_webhook label created "$PAYLOAD_LABEL_CREATED"
sleep 1
send_webhook label edited "$PAYLOAD_LABEL_EDITED_DESC"
sleep 1
send_webhook label edited "$PAYLOAD_LABEL_EDITED_RENAME" # Renames test-label to renamed-label
sleep 1
send_webhook label deleted "$PAYLOAD_LABEL_DELETED"
sleep 1
send_webhook issues labeled "$PAYLOAD_ISSUES_LABELED_ACTIONNABLE"
sleep 1
send_webhook issues unlabeled "$PAYLOAD_ISSUES_UNLABELED_ACTIONNABLE"
sleep 1

echo "Webhooks sent. Check logs and API endpoints."