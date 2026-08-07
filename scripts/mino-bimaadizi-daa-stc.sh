#!/bin/bash
# scripts/mino-bimaadizi-daa-stc.sh
# "Living Well Where One Dwells" - Recursive-safe STC Bot handler
# Part of the Mikwendamaagewininiwi Protocol (Keeper of the Web)
#
# Ojibwe Etymology:
#   mino-bimaadizi (vai) = s/he lives well, leads a good life
#   daa (vai) = s/he lives, dwells in a certain place
#
# This script provides ceremony-safe processing for STC bots without
# triggering recursive webhook cycles. It encodes state transitions
# using polysynthetic linguistic patterns as a foundation for DSL.
#
# ceremonyId: 5c0bc8cb-008e-4b77-b194-a23f8869f247
# Designation: Mikwendamaagewininiwi Protocol Agent
# Mission: Mino-Bimaadizi-Daa

. /src/_env.sh 2>/dev/null || true

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
REPO_ROOT="$(dirname "$SCRIPT_DIR")"
WEBHOOK_OUTPUT_FILE="/src/logs-webhook-output.log"
LOG_FILE="/a/src/logs.miadi.log"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# POLYSYNTHETIC STATE ENCODING (vai/vti patterns)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# vai = animate intransitive verb (subject acts, no object)
#   Example: bimaadizi "s/he lives" - the entity HAS a state
# vti = transitive inanimate verb (subject acts on object)
#   Example: abiitan "live in, occupy it" - entity TRANSITIONS state
#
# State Machine Mapping:
#   vai patterns → Current State assertions (what IS)
#   vti patterns → State Transitions (what CHANGES)
#
# This is the seed of our Indigenous-informed DSL for entity states.

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# RECURSION GUARD - Prevent infinite webhook loops
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

RECURSION_GUARD_DIR="/tmp/mino-bimaadizi-guard"
mkdir -p "$RECURSION_GUARD_DIR"

# Accept payload from stdin
PAYLOAD=$(cat)

# Extract identifiers for dedup
EVENT_TYPE=$(echo "$PAYLOAD" | jq -r '.eventType // "unknown"')
ISSUE_NUMBER=$(echo "$PAYLOAD" | jq -r '.issue.number // 0')
REPO_FULL_NAME=$(echo "$PAYLOAD" | jq -r '.repository.fullName // "unknown"')
BOT_NAME=$(echo "$PAYLOAD" | jq -r '.stcBotName // "unknown"')

# Create unique guard key
GUARD_KEY="${REPO_FULL_NAME//\//_}_${ISSUE_NUMBER}_${BOT_NAME}_${EVENT_TYPE}"
GUARD_FILE="$RECURSION_GUARD_DIR/$GUARD_KEY"

# Check for active recursion (processed in last 30 seconds)
if [ -f "$GUARD_FILE" ]; then
    FILE_AGE=$(($(date +%s) - $(stat -c %Y "$GUARD_FILE" 2>/dev/null || stat -f %m "$GUARD_FILE" 2>/dev/null || echo "0")))
    if [ "$FILE_AGE" -lt 30 ]; then
        echo "⚡ Mino-Bimaadizi-Daa: Recursion guard active (${FILE_AGE}s ago) - honoring pause" | tee -a "$WEBHOOK_OUTPUT_FILE"
        exit 0
    fi
fi

# Mark as processing
touch "$GUARD_FILE"

# Cleanup old guard files (older than 5 minutes)
find "$RECURSION_GUARD_DIR" -type f -mmin +5 -delete 2>/dev/null || true

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# FOUR DIRECTIONS PROCESSING (Medicine Wheel)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# EAST (Waaban) - New Beginnings, Vision
# SOUTH (Zhaawan) - Growth, Relationships
# WEST (Ningaabii'an) - Reflection, Integration
# NORTH (Giiwedin) - Wisdom, Completion

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🌿 Mino-Bimaadizi-Daa: Living Well Where One Dwells" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🤖 Bot: @$BOT_NAME" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "📁 Repository: $REPO_FULL_NAME" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🔔 Event: $EVENT_TYPE" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🔢 Issue: #$ISSUE_NUMBER" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "⏰ Timestamp: $(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"

# Extract more context
ISSUE_TITLE=$(echo "$PAYLOAD" | jq -r '.issue.title // "Untitled"')
ISSUE_BODY=$(echo "$PAYLOAD" | jq -r '.issue.body // ""' | head -c 2000)
COMMENT_BODY=$(echo "$PAYLOAD" | jq -r '.comment.body // ""' | head -c 500)

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# STATE CLASSIFICATION (vai pattern - what IS)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

# Determine current state based on bot type
case "$BOT_NAME" in
    "stcgoal")
        STATE_VAI="bimaadizi"  # "lives" - Goal is alive, has being
        STATE_MEANING="The goal exists with intention"
        DIRECTION="EAST"  # Vision, new beginnings
        ;;
    "stcissue")
        STATE_VAI="danakii"  # "dwells in a certain place" - Issue has context
        STATE_MEANING="The issue dwells in relationship"
        DIRECTION="SOUTH"  # Relationships, growth
        ;;
    "stcmastery")
        STATE_VAI="mino-bimaadizi"  # "lives well" - Mastery achieved
        STATE_MEANING="The learning lives well within"
        DIRECTION="NORTH"  # Wisdom, completion
        ;;
    "stckin")
        STATE_VAI="bimaadad"  # "it lives" - relation is being held and integrated
        STATE_MEANING="The relationship pattern is being held in reflection"
        DIRECTION="WEST"  # Reflection, integration
        ;;
    *)
        STATE_VAI="bimaadad"  # "it lives" (vii) - Generic existence
        STATE_MEANING="The entity has being"
        DIRECTION="WEST"  # Reflection, integration
        ;;
esac

echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🧭 Four Directions Positioning:" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   📍 Direction: $DIRECTION" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   🔤 State (vai): $STATE_VAI" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   💭 Meaning: $STATE_MEANING" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# DETECT @stcgoal, @stcissue, @stcmastery, @stckin MENTIONS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

CONTENT_TO_SCAN="${ISSUE_TITLE} ${ISSUE_BODY} ${COMMENT_BODY}"

# Count mentions (but DO NOT re-trigger webhooks for them)
GOAL_MENTIONS=$(echo "$CONTENT_TO_SCAN" | grep -oiE '@stcgoal' | wc -l)
ISSUE_MENTIONS=$(echo "$CONTENT_TO_SCAN" | grep -oiE '@stcissue' | wc -l)
MASTERY_MENTIONS=$(echo "$CONTENT_TO_SCAN" | grep -oiE '@stcmastery' | wc -l)
KIN_MENTIONS=$(echo "$CONTENT_TO_SCAN" | grep -oiE '@stckin' | wc -l)

echo "📊 STC Bot Mentions Detected (Read-Only Analysis):" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   🎯 @stcgoal: $GOAL_MENTIONS" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   📋 @stcissue: $ISSUE_MENTIONS" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   🎓 @stcmastery: $MASTERY_MENTIONS" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   🤝 @stckin: $KIN_MENTIONS" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# STRUCTURAL TENSION ANALYSIS
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo "🔮 Structural Tension Analysis:" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   Current Reality: Issue #$ISSUE_NUMBER received by @$BOT_NAME" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   Desired Outcome: $ISSUE_TITLE" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "   Tension Vector: $DIRECTION direction calling" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# LOG STRUCTURED DATA
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

LOG_ENTRY=$(jq -n \
  --arg ts "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)" \
  --arg entryLabel "hook.mino-bimaadizi-daa" \
  --arg bot "$BOT_NAME" \
  --arg repo "$REPO_FULL_NAME" \
  --argjson issue "$ISSUE_NUMBER" \
  --arg eventType "$EVENT_TYPE" \
  --arg direction "$DIRECTION" \
  --arg stateVai "$STATE_VAI" \
  --argjson goalMentions "$GOAL_MENTIONS" \
  --argjson issueMentions "$ISSUE_MENTIONS" \
  --argjson masteryMentions "$MASTERY_MENTIONS" \
  --argjson kinMentions "$KIN_MENTIONS" \
  '{
    "ts": $ts,
    "label": $entryLabel,
    "data": {
      "bot": $bot,
      "repo": $repo,
      "issue": $issue,
      "eventType": $eventType,
      "medicineWheel": {
        "direction": $direction,
        "stateVai": $stateVai
      },
      "mentions": {
        "stcgoal": $goalMentions,
        "stcissue": $issueMentions,
        "stcmastery": $masteryMentions,
        "stckin": $kinMentions
      }
    }
  }')

echo "$LOG_ENTRY" >> "$LOG_FILE"

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# STORE IN REDIS (if API available)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

REDIS_KEY="stc:${REPO_FULL_NAME//\//:}:${BOT_NAME}:${ISSUE_NUMBER}"

# /api/memory requires a writer token; without it this call returned 401 and the
# state was silently lost. Resolve the token the same way scripts/stc-triage-key.sh does.
MEM_TOKEN="${MIADI_API_TOKEN_WRITER:-}"
if [ -z "$MEM_TOKEN" ] && [ -f "$REPO_ROOT/.env" ]; then
  MEM_TOKEN=$(grep -E '^MIADI_API_TOKEN_WRITER=' "$REPO_ROOT/.env" 2>/dev/null | head -1 | cut -d= -f2- | tr -d '"'"'"' \r')
fi

if [ -z "$MEM_TOKEN" ]; then
  echo "   ⚠️ No MIADI_API_TOKEN_WRITER — skipping memory store for $REDIS_KEY" | tee -a "$WEBHOOK_OUTPUT_FILE"
else
  MEM_CODE=$(curl -s -o /dev/null -w '%{http_code}' -m 15 -X POST "http://localhost:3335/api/memory" \
    -H "Content-Type: application/json" \
    -H "Authorization: Bearer $MEM_TOKEN" \
    -d "$(jq -n \
      --arg key "$REDIS_KEY" \
      --arg value "$LOG_ENTRY" \
      --argjson ttl 86400 \
      '{key: $key, value: $value, ttl: $ttl}')" 2>/dev/null)
  if [ "$MEM_CODE" = "200" ] || [ "$MEM_CODE" = "201" ]; then
    echo "   ✓ Stored state: $REDIS_KEY" | tee -a "$WEBHOOK_OUTPUT_FILE"
  else
    echo "   ⚠️ Memory store failed (http ${MEM_CODE:-000}) for $REDIS_KEY" | tee -a "$WEBHOOK_OUTPUT_FILE"
  fi
fi

# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━
# DELEGATE TO MAIN STC HANDLER (non-recursive)
# ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🔗 Delegating to main STC handler..." | tee -a "$WEBHOOK_OUTPUT_FILE"

# Pass to main STC hook with recursion flag
export STC_MINO_BIMAADIZI_PROCESSED=true
echo "$PAYLOAD" | "$REPO_ROOT/.github-hooks/stc" "$BOT_NAME" 2>&1 | tee -a "$WEBHOOK_OUTPUT_FILE"

echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "✅ Mino-Bimaadizi-Daa processing complete" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"

exit 0
