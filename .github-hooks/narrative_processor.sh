#!/bin/bash
# .github-hooks/narrative_processor.sh
# Universal hook that processes all events through narrative intelligence
#
# This script is called by individual hooks (issues, push, etc.) to:
# 1. Send events to the narrative bridge API for three-perspective analysis
# 2. Create story beats from analyzed events
# 3. Route to appropriate perspective-specific processing
#
# Usage: echo "$PAYLOAD" | ./narrative_processor.sh

# Leaves one line in the logs: what started this run (jgwill/Miadi#1516).
. "$(dirname "${BASH_SOURCE[0]}")/lib/run-record.sh" 2>/dev/null || true

set -e

PAYLOAD=$(cat)

# Extract common fields from environment (set by webhook receiver)
EVENT_TYPE="${WEBHOOK_EVENT_TYPE:-unknown}"
EVENT_ID="${WEBHOOK_EVENT_ID:-$(date +%s)}"
REPOSITORY="${WEBHOOK_REPOSITORY:-unknown}"
ACTION="${WEBHOOK_ACTION:-}"
TIMESTAMP="${WEBHOOK_TIMESTAMP:-$(date -u +%Y-%m-%dT%H:%M:%SZ)}"
SENDER="${WEBHOOK_SENDER:-unknown}"

# API endpoint (default to local)
NARRATIVE_BRIDGE_URL="${NARRATIVE_BRIDGE_URL:-http://localhost:3335/api/narrative-bridge}"

WEBHOOK_OUTPUT_FILE="/src/logs-webhook-output.log"
LOG_FILE="/a/src/logs.miadi.log"

# ═══════════════════════════════════════════════════════════════════
# DISPLAY HEADER
# ═══════════════════════════════════════════════════════════════════

echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🌌 Narrative Intelligence Processing" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "📋 Event: $EVENT_TYPE ($ACTION)" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "🆔 ID: $EVENT_ID" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "📁 Repository: $REPOSITORY" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "⏰ Timestamp: $TIMESTAMP" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"

# ═══════════════════════════════════════════════════════════════════
# STEP 1: Send to narrative bridge for three-perspective analysis
# ═══════════════════════════════════════════════════════════════════

echo "🔍 Step 1: Three-perspective analysis..." | tee -a "$WEBHOOK_OUTPUT_FILE"

# Build the analysis request
ANALYSIS_REQUEST=$(cat <<EOF
{
  "event_type": "$EVENT_TYPE",
  "event_id": "$EVENT_ID",
  "repository": "$REPOSITORY",
  "action": "$ACTION",
  "timestamp": "$TIMESTAMP",
  "sender": "$SENDER",
  "payload": $PAYLOAD
}
EOF
)

# Call the analysis endpoint
ANALYSIS_RESULT=$(curl -s -X POST "$NARRATIVE_BRIDGE_URL/analyze" \
  -H "Content-Type: application/json" \
  -d "$ANALYSIS_REQUEST" \
  --connect-timeout 5 \
  --max-time 10 \
  2>/dev/null) || ANALYSIS_RESULT=""

if [ -n "$ANALYSIS_RESULT" ] && [ "$ANALYSIS_RESULT" != "null" ]; then
  # Check for error response
  ERROR_CHECK=$(echo "$ANALYSIS_RESULT" | jq -r '.error // empty' 2>/dev/null)
  
  if [ -n "$ERROR_CHECK" ]; then
    echo "⚠️ Analysis API returned error: $ERROR_CHECK" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "📝 Continuing with local fallback..." | tee -a "$WEBHOOK_OUTPUT_FILE"
    ANALYSIS_RESULT=""
  else
    echo "✅ Three-perspective analysis complete" | tee -a "$WEBHOOK_OUTPUT_FILE"
    
    # Extract lead perspective and coherence (lead_universe is the pre-#676 key)
    LEAD_PERSPECTIVE=$(echo "$ANALYSIS_RESULT" | jq -r '.lead_perspective // .lead_universe // "story_engine"')
    COHERENCE=$(echo "$ANALYSIS_RESULT" | jq -r '.coherence_score // 0')
    
    # Extract each perspective's intent
    ENGINEER_INTENT=$(echo "$ANALYSIS_RESULT" | jq -r '.engineer.intent // "unknown"')
    CEREMONY_INTENT=$(echo "$ANALYSIS_RESULT" | jq -r '.ceremony.intent // "unknown"')
    STORY_INTENT=$(echo "$ANALYSIS_RESULT" | jq -r '.story_engine.intent // "unknown"')
    
    echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "🎭 Three Perspectives:" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "   🔧 Engineer (Mia): $ENGINEER_INTENT" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "   🟣 Ceremony (Ava8): $CEREMONY_INTENT" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "   🌸 Story Engine (Miette): $STORY_INTENT" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "🌍 Lead Perspective: $LEAD_PERSPECTIVE" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "🔗 Coherence Score: $COHERENCE" | tee -a "$WEBHOOK_OUTPUT_FILE"
    
    # ═══════════════════════════════════════════════════════════════════
    # STEP 2: Create story beat from analysis
    # ═══════════════════════════════════════════════════════════════════
    
    echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "📖 Step 2: Creating story beat..." | tee -a "$WEBHOOK_OUTPUT_FILE"
    
    BEAT_REQUEST=$(cat <<EOF
{
  "event_id": "$EVENT_ID",
  "analysis": $ANALYSIS_RESULT,
  "raw_payload": $PAYLOAD
}
EOF
)
    
    BEAT_RESULT=$(curl -s -X POST "$NARRATIVE_BRIDGE_URL/create-beat" \
      -H "Content-Type: application/json" \
      -d "$BEAT_REQUEST" \
      --connect-timeout 5 \
      --max-time 10 \
      2>/dev/null) || BEAT_RESULT=""
    
    if [ -n "$BEAT_RESULT" ] && [ "$BEAT_RESULT" != "null" ]; then
      BEAT_ID=$(echo "$BEAT_RESULT" | jq -r '.beat_id // "unknown"')
      BEAT_MESSAGE=$(echo "$BEAT_RESULT" | jq -r '.message // "Beat created"')
      BEAT_STORAGE_KEY=$(echo "$BEAT_RESULT" | jq -r '.storage_keys.beat_hash // ""')
      BEAT_LIST_KEY=$(echo "$BEAT_RESULT" | jq -r '.storage_keys.list_key // ""')

      if [ "$BEAT_ID" != "unknown" ] && [ "$BEAT_ID" != "null" ]; then
        echo "✅ Story Beat Created: $BEAT_ID" | tee -a "$WEBHOOK_OUTPUT_FILE"
        echo "   $BEAT_MESSAGE" | tee -a "$WEBHOOK_OUTPUT_FILE"
        if [ -n "$BEAT_STORAGE_KEY" ]; then
          echo "   📦 Storage: Redis hash key: $BEAT_STORAGE_KEY" | tee -a "$WEBHOOK_OUTPUT_FILE"
          echo "   📋 List: $BEAT_LIST_KEY" | tee -a "$WEBHOOK_OUTPUT_FILE"
        fi
      else
        echo "⚠️ Beat creation returned but no ID" | tee -a "$WEBHOOK_OUTPUT_FILE"
      fi
    else
      echo "⚠️ Beat creation unavailable" | tee -a "$WEBHOOK_OUTPUT_FILE"
    fi
    
    # ═══════════════════════════════════════════════════════════════════
    # STEP 3: Trigger perspective-specific processing
    # ═══════════════════════════════════════════════════════════════════
    
    echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
    echo "🎯 Step 3: Perspective-specific routing..." | tee -a "$WEBHOOK_OUTPUT_FILE"
    
    case "$LEAD_PERSPECTIVE" in
      "engineer")
        echo "🔧 Routing to Engineer Perspective flows..." | tee -a "$WEBHOOK_OUTPUT_FILE"
        # Future: Invoke technical analysis flows
        # curl -s "$FLOWISE_URL/api/v1/prediction/tech-analyzer" -d "..."
        ;;
      "ceremony")
        echo "🙏 Routing to Ceremony Perspective flows..." | tee -a "$WEBHOOK_OUTPUT_FILE"
        # Future: Invoke relational accountability flows
        # curl -s "$FLOWISE_URL/api/v1/prediction/sacred-pause" -d "..."
        ;;
      "story_engine")
        echo "📚 Routing to Story Engine flows..." | tee -a "$WEBHOOK_OUTPUT_FILE"
        # Future: Invoke narrative analysis flows
        # curl -s "$FLOWISE_URL/api/v1/prediction/narrative-analyzer" -d "..."
        ;;
      *)
        echo "🌐 Default routing (no specific perspective)" | tee -a "$WEBHOOK_OUTPUT_FILE"
        ;;
    esac
    
  fi
else
  echo "⚠️ Narrative analysis unavailable, processing locally" | tee -a "$WEBHOOK_OUTPUT_FILE"
  echo "   (API at $NARRATIVE_BRIDGE_URL may not be running)" | tee -a "$WEBHOOK_OUTPUT_FILE"
  
  # Fallback: Local three-perspective interpretation
  echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
  echo "🎭 Local Three Perspective Interpretation:" | tee -a "$WEBHOOK_OUTPUT_FILE"
  
  case "$EVENT_TYPE" in
    "issues")
      echo "   🔧 Engineer: Task tracking event" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🟣 Ceremony: Community collaboration" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🌸 Story Engine: Inciting incident potential" | tee -a "$WEBHOOK_OUTPUT_FILE"
      ;;
    "push")
      echo "   🔧 Engineer: Code integration event" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🟣 Ceremony: Contribution acknowledged" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🌸 Story Engine: Rising action" | tee -a "$WEBHOOK_OUTPUT_FILE"
      ;;
    "pull_request")
      echo "   🔧 Engineer: Review process initiated" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🟣 Ceremony: Offering to community" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🌸 Story Engine: Turning point" | tee -a "$WEBHOOK_OUTPUT_FILE"
      ;;
    "newsessionuuid")
      echo "   🔧 Engineer: New workspace initialized" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🟣 Ceremony: Journey beginning" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🌸 Story Engine: New chapter opening" | tee -a "$WEBHOOK_OUTPUT_FILE"
      ;;
    *)
      echo "   🔧 Engineer: System event" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🟣 Ceremony: Acknowledgment" | tee -a "$WEBHOOK_OUTPUT_FILE"
      echo "   🌸 Story Engine: Beat" | tee -a "$WEBHOOK_OUTPUT_FILE"
      ;;
  esac
fi

# ═══════════════════════════════════════════════════════════════════
# LOG TO STRUCTURED LOG FILE
# ═══════════════════════════════════════════════════════════════════

echo "{\"ts\":\"$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)\",\"label\":\"narrative.processor\",\"data\":{\"event_type\":\"$EVENT_TYPE\",\"event_id\":\"$EVENT_ID\",\"lead_perspective\":\"${LEAD_PERSPECTIVE:-local}\",\"coherence\":${COHERENCE:-0},\"beat_id\":\"${BEAT_ID:-none}\"}}" >> "$LOG_FILE"

# ═══════════════════════════════════════════════════════════════════
# FOOTER
# ═══════════════════════════════════════════════════════════════════

echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "✅ Narrative processing complete" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━" | tee -a "$WEBHOOK_OUTPUT_FILE"
echo "" | tee -a "$WEBHOOK_OUTPUT_FILE"

exit 0
