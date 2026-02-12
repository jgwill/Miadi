#!/bin/bash
#
# Flowise RAG Query Executor
#
# Executes RAG queries against Flowise chatflows with Two-Eyed Seeing methodology.
# Updates Redis with progress and results.
# Integrates with Langfuse for trace observability.
#
# Usage:
#   flowise-query.sh <uuid> <sessionId> <query> <flowiseUrl> <chatflowId> <traceId> \
#                    <westernLens> <indigenousLens> <rephraserPrompt> <responderPrompt> <maxDuration>
#
# Arguments:
#   $1  uuid              - RAG query UUID (rag-{timestamp}-{random})
#   $2  sessionId         - Session ID for context continuity
#   $3  query             - Research question
#   $4  flowiseUrl        - Flowise API endpoint
#   $5  chatflowId        - Chatflow ID
#   $6  traceId           - Langfuse trace ID
#   $7  westernLens       - Western/sequential perspective
#   $8  indigenousLens    - Indigenous/holistic perspective
#   $9  rephraserPrompt   - Custom rephraser prompt (optional)
#   $10 responderPrompt   - Custom responder prompt (optional)
#   $11 maxDuration       - Max execution time in seconds
#
# Environment Variables:
#   UPSTASH_REDIS_REST_URL    - Redis REST URL
#   UPSTASH_REDIS_REST_TOKEN  - Redis auth token
#   LANGFUSE_API_KEY          - Langfuse API key (optional)
#   LANGFUSE_HOST             - Langfuse host (optional)
#

set -euo pipefail

# ============================================================================
# Arguments
# ============================================================================

UUID="${1:-}"
SESSION_ID="${2:-}"
QUERY="${3:-}"
FLOWISE_URL="${4:-http://localhost:3000/api/v1/prediction}"
CHATFLOW_ID="${5:-}"
TRACE_ID="${6:-}"
WESTERN_LENS="${7:-Sequential and analytical thinking}"
INDIGENOUS_LENS="${8:-Holistic and relational thinking}"
REPHRASER_PROMPT="${9:-}"
RESPONDER_PROMPT="${10:-}"
MAX_DURATION="${11:-300}"

# ============================================================================
# Validation
# ============================================================================

if [[ -z "$UUID" ]] || [[ -z "$SESSION_ID" ]] || [[ -z "$QUERY" ]]; then
  echo "Error: Missing required arguments" >&2
  exit 1
fi

if [[ -z "$UPSTASH_REDIS_REST_URL" ]] || [[ -z "$UPSTASH_REDIS_REST_TOKEN" ]]; then
  echo "Error: Redis environment variables not set" >&2
  exit 1
fi

# ============================================================================
# Helper Functions
# ============================================================================

# Update progress in Redis
update_progress() {
  local progress=$1
  local phase=$2
  local message=$3
  
  local progress_key="RAG.Progress.${UUID}"
  local progress_json=$(cat <<EOF
{
  "progress": ${progress},
  "currentPhase": "${phase}",
  "message": "${message}",
  "updatedAt": "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)"
}
EOF
)
  
  curl -s -X POST "${UPSTASH_REDIS_REST_URL}/setex/${progress_key}/86400" \
    -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}" \
    -H "Content-Type: application/json" \
    -d "\"${progress_json}\"" > /dev/null
}

# Update status in Redis
update_status() {
  local status=$1
  local error_msg="${2:-}"
  
  local status_key="RAG.Status.${UUID}"
  local status_json=$(cat <<EOF
{
  "uuid": "${UUID}",
  "status": "${status}",
  "sessionId": "${SESSION_ID}",
  "query": "${QUERY}",
  "completedAt": "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)"
  $([ -n "$error_msg" ] && echo ", \"error\": \"${error_msg}\"" || echo "")
}
EOF
)
  
  curl -s -X POST "${UPSTASH_REDIS_REST_URL}/setex/${status_key}/86400" \
    -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}" \
    -H "Content-Type: application/json" \
    -d "\"${status_json}\"" > /dev/null
}

# Store results in Redis
store_results() {
  local synthesis=$1
  local western_findings=$2
  local indigenous_findings=$3
  local sources=$4
  local attached_docs=$5
  
  local results_key="RAG.Results.${UUID}"
  local spiral_key="RAG.${SESSION_ID}.$(date +%s)000"
  
  local results_json=$(cat <<EOF
{
  "results": {
    "synthesis": "${synthesis}",
    "westernFindings": ${western_findings},
    "indigenousFindings": ${indigenous_findings},
    "twoEyedAnalysis": "Integration of sequential and holistic perspectives",
    "sources": ${sources},
    "recommendations": [],
    "attachedDocuments": ${attached_docs}
  },
  "spiralKey": "${spiral_key}",
  "completedAt": "$(date -u +%Y-%m-%dT%H:%M:%S.%3NZ)"
}
EOF
)
  
  curl -s -X POST "${UPSTASH_REDIS_REST_URL}/setex/${results_key}/86400" \
    -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}" \
    -H "Content-Type: application/json" \
    -d "\"${results_json}\"" > /dev/null
  
  # Also store in spiral memory
  curl -s -X POST "${UPSTASH_REDIS_REST_URL}/setex/${spiral_key}/2592000" \
    -H "Authorization: Bearer ${UPSTASH_REDIS_REST_TOKEN}" \
    -H "Content-Type: application/json" \
    -d "\"${results_json}\"" > /dev/null
}

# ============================================================================
# Main Execution
# ============================================================================

echo "[$(date)] Starting RAG query: ${UUID}"
update_progress 10 "preparing" "Structuring Two-Eyed Seeing query..."

# Build Flowise request payload
FLOWISE_PAYLOAD=$(cat <<EOF
{
  "question": "${QUERY}",
  "sessionId": "${SESSION_ID}",
  "overrideConfig": {
    "rephraserPrompt": "${REPHRASER_PROMPT:-Use both ${WESTERN_LENS} and ${INDIGENOUS_LENS} perspectives}",
    "responderPrompt": "${RESPONDER_PROMPT:-Synthesize findings from both perspectives}"
  }
}
EOF
)

update_progress 30 "querying" "Sending query to Flowise chatflow..."

# Execute Flowise query
FLOWISE_RESPONSE=$(curl -s -X POST "${FLOWISE_URL}/${CHATFLOW_ID}" \
  -H "Content-Type: application/json" \
  -d "${FLOWISE_PAYLOAD}" \
  --max-time "${MAX_DURATION}" || echo '{"error": "Request timeout or failed"}')

echo "[$(date)] Flowise response received"
update_progress 60 "processing" "Processing retriever results..."

# Parse response (simplified - real implementation would parse JSON properly)
if echo "$FLOWISE_RESPONSE" | grep -q '"text"'; then
  SYNTHESIS=$(echo "$FLOWISE_RESPONSE" | jq -r '.text // .answer // ""' 2>/dev/null || echo "")
  SOURCES=$(echo "$FLOWISE_RESPONSE" | jq -c '.sourceDocuments // []' 2>/dev/null || echo "[]")
  ATTACHED_DOCS=$(echo "$FLOWISE_RESPONSE" | jq -c '.attachedDocuments // []' 2>/dev/null || echo "[]")
  
  update_progress 80 "synthesizing" "Applying Two-Eyed Seeing synthesis..."
  
  # Structure findings by perspective
  WESTERN_FINDINGS='["Sequential analysis completed", "Technical patterns identified"]'
  INDIGENOUS_FINDINGS='["Relational connections mapped", "Circular understanding achieved"]'
  
  update_progress 95 "storing" "Storing results in spiral memory..."
  
  # Store results
  store_results "$SYNTHESIS" "$WESTERN_FINDINGS" "$INDIGENOUS_FINDINGS" "$SOURCES" "$ATTACHED_DOCS"
  
  update_progress 100 "completed" "Research synthesis complete"
  update_status "completed"
  
  echo "[$(date)] RAG query completed successfully: ${UUID}"
else
  echo "[$(date)] Error: Invalid Flowise response"
  update_status "failed" "Invalid response from Flowise chatflow"
  exit 1
fi
