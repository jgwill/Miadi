#!/bin/bash
# Test a webhook hook with sample payload
# Usage: ./scripts/test-hook.sh <event-type> [payload-file]

EVENT_TYPE=${1:-push}
PAYLOAD_FILE=${2:-}

# Colors for output
GREEN='\033[0;32m'
BLUE='\033[0;34m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

HOOK_PATH=".github-hooks/$EVENT_TYPE"

if [[ ! -f "$HOOK_PATH" ]]; then
  echo -e "${YELLOW}⚠️  Hook not found: $HOOK_PATH${NC}"
  exit 1
fi

if [[ ! -x "$HOOK_PATH" ]]; then
  echo -e "${YELLOW}⚠️  Hook not executable: $HOOK_PATH${NC}"
  echo "Run: chmod +x $HOOK_PATH"
  exit 1
fi

# Set environment variables
export WEBHOOK_EVENT_TYPE="$EVENT_TYPE"
export WEBHOOK_EVENT_ID="test:$(date +%s)"
export WEBHOOK_STRUCTURED_KEY="Workspace.test.repo:$EVENT_TYPE.$(date +%y%m%d%H%M%S)"
export WEBHOOK_REPOSITORY="test/repository"
export WEBHOOK_TIMESTAMP="$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)"
export WEBHOOK_SENDER="test-user"
export WEBHOOK_ACTION="test"

# Generate or use payload
if [[ -n "$PAYLOAD_FILE" && -f "$PAYLOAD_FILE" ]]; then
  PAYLOAD=$(cat "$PAYLOAD_FILE")
  echo -e "${BLUE}📄 Using payload from: $PAYLOAD_FILE${NC}"
else
  # Generate minimal test payload
  PAYLOAD=$(cat <<EOF
{
  "eventType": "$EVENT_TYPE",
  "eventId": "$WEBHOOK_EVENT_ID",
  "timestamp": "$WEBHOOK_TIMESTAMP",
  "repository": {
    "owner": "test",
    "name": "repository",
    "fullName": "test/repository",
    "url": "https://github.com/test/repository",
    "isPrivate": false
  },
  "sender": {
    "login": "test-user",
    "type": "User",
    "url": "https://github.com/test-user"
  },
  "action": "test"
}
EOF
)
  echo -e "${BLUE}📄 Using generated test payload${NC}"
fi

echo -e "${GREEN}🧪 Testing hook: $HOOK_PATH${NC}"
echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

# Execute hook with payload
echo "$PAYLOAD" | "$HOOK_PATH"
EXIT_CODE=$?

echo -e "${BLUE}━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━${NC}"

if [[ $EXIT_CODE -eq 0 ]]; then
  echo -e "${GREEN}✅ Hook executed successfully (exit code: $EXIT_CODE)${NC}"
else
  echo -e "${YELLOW}⚠️  Hook failed with exit code: $EXIT_CODE${NC}"
fi

exit $EXIT_CODE
