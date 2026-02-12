# Narrative Bridge API Guide

## Quick Start

The Narrative Bridge system is now live and operational. It provides real-time analysis of webhook events through three complementary universes.

### Access the System

| Feature | URL | Purpose |
|---------|-----|---------|
| **Narrative Bridge Demo** | `/narrative-bridge` | Interactive playground and API documentation |
| **Live Story Monitor** | `/live-story-monitor` | Real-time event stream visualization |
| **Narrative Lattice** | `/narrative-lattice` | Pattern recognition and echo detection |
| **Narrative Performance** | `/narrative-performance` | Audio storytelling and narrative generation |

## API Endpoints

### 1. Analyze Event

Analyzes a webhook event through all three universes in parallel.

**Endpoint**: `POST /api/narrative-bridge/analyze`

**Request**:
\`\`\`json
{
  "event_type": "issues.opened",
  "event_id": "evt-12345",
  "repository": "owner/repo",
  "action": "opened",
  "timestamp": "2026-01-04T10:15:00Z",
  "sender": "username",
  "payload": {
    "issue": {
      "number": 42,
      "title": "Add dark mode",
      "body": "User request for dark mode support",
      "labels": [{"name": "enhancement"}, {"name": "ui"}]
    }
  }
}
\`\`\`

**Response**:
\`\`\`json
{
  "engineer": {
    "intent": "feature_request",
    "confidence": 0.95,
    "suggested_flows": ["requirement_analyzer", "api_designer"],
    "context": {
      "priority": "HIGH",
      "impact_area": "UI",
      "technical_risk": "LOW"
    }
  },
  "ceremony": {
    "intent": "co_creation_invitation",
    "confidence": 0.88,
    "suggested_flows": ["relational_auditor"],
    "context": {
      "seven_generation_impact": "MODERATE",
      "relational_implications": ["end_users", "developers"]
    }
  },
  "story_engine": {
    "intent": "inciting_incident",
    "confidence": 0.92,
    "suggested_flows": ["narrative_analyzer", "beat_generator"],
    "context": {
      "narrative_function": "Feature opportunity",
      "character_involvement": ["Mia", "Ava8", "Miette"]
    }
  },
  "lead_universe": "story_engine",
  "coherence_score": 0.92
}
\`\`\`

**Status Codes**:
- `200`: Analysis successful
- `400`: Invalid request (missing required fields)
- `500`: Analysis error

### 2. Create Story Beat

Generates a story beat from an analyzed event.

**Endpoint**: `POST /api/narrative-bridge/create-beat`

**Request**:
\`\`\`json
{
  "event_id": "evt-12345",
  "analysis": { /* ThreeUniverseAnalysis from analyze endpoint */ },
  "raw_payload": { /* original webhook payload */ }
}
\`\`\`

**Response**:
\`\`\`json
{
  "beat_id": "beat-evt-12345",
  "message": "Story beat created successfully",
  "beat": {
    "id": "beat-evt-12345",
    "event_id": "evt-12345",
    "timestamp": "2026-01-04T10:15:00Z",
    "sequence": 42,
    "narrative_function": "inciting_incident",
    "act": 1,
    "phase": "setup",
    "summary": "Issue #42: Add dark mode",
    "perspectives": {
      "engineer": "New feature request for UI enhancement",
      "ceremony": "Community collaboration opportunity",
      "story_engine": "Adventure begins with user needs"
    },
    "lead_universe": "story_engine",
    "coherence": 0.92,
    "tones": ["productive", "collaborative", "hopeful"],
    "characters": ["Mia", "Ava8", "Miette"],
    "content": "Issue #42 opens a new chapter..."
  }
}
\`\`\`

### 3. Get Narrative Position

Returns current narrative progress.

**Endpoint**: `GET /api/narrative-bridge/get-position?event_id=evt-12345`

**Response**:
\`\`\`json
{
  "act": 1,
  "phase": "setup",
  "position_name": "Act 1: Setup",
  "recent_beats": 5,
  "total_beats": 42,
  "progress_percentage": 15
}
\`\`\`

## Event Type Classifications

### Engineer Universe Intent Map

\`\`\`
issues.opened           → feature_request
issues.closed           → task_complete
issues.labeled          → task_categorization
push                    → code_change
pull_request.opened     → review_request
pull_request.merged     → integration_complete
newsessionuuid          → session_initialization
sub_issues.added        → dependency_creation
\`\`\`

### Ceremony Universe Intent Map

\`\`\`
issues.opened           → co_creation_invitation
issues.closed           → completion_acknowledgment
issue_comment.created   → dialogue_offering
pull_request.opened     → contribution_offering
pull_request.merged     → integration_celebration
newsessionuuid          → journey_beginning
sub_issues.added        → kinship_weaving
\`\`\`

### Story Engine Intent Map

\`\`\`
issues.opened           → inciting_incident
push                    → rising_action
pull_request.opened     → turning_point
pull_request.merged     → resolution
newsessionuuid          → new_chapter
issue_comment.created   → subplot_development
sub_issues.added        → character_introduction
\`\`\`

## Coherence Scoring

Coherence measures alignment across three universes (0.0 to 1.0):

| Score Range | Meaning | Description |
|------------|---------|-------------|
| 0.9 - 1.0 | Excellent | All three universes see clearly and agree |
| 0.7 - 0.89 | Good | General agreement with minor differences |
| 0.5 - 0.69 | Moderate | Perspectives diverge somewhat |
| 0.0 - 0.49 | Low | Each universe sees very differently (still valid!) |

High coherence indicates clean, well-understood events. Low coherence indicates complexity that benefits from multiple perspectives.

## Integration Examples

### Webhook Hook Integration

In your GitHub webhook receiver, call the narrative processor:

\`\`\`bash
#!/bin/bash
# .github-hooks/custom-hook

PAYLOAD=$(cat)

# Call narrative bridge for analysis
curl -s -X POST "http://localhost:3335/api/narrative-bridge/analyze" \
  -H "Content-Type: application/json" \
  -d "{
    \"event_type\": \"$WEBHOOK_EVENT_TYPE\",
    \"event_id\": \"$WEBHOOK_EVENT_ID\",
    \"repository\": \"$WEBHOOK_REPOSITORY\",
    \"action\": \"$WEBHOOK_ACTION\",
    \"timestamp\": \"$(date -u +%Y-%m-%dT%H:%M:%SZ)\",
    \"sender\": \"$WEBHOOK_SENDER\",
    \"payload\": $PAYLOAD
  }"
\`\`\`

### JavaScript Client

\`\`\`javascript
// Analyze an event
async function analyzeEvent(eventPayload) {
  const response = await fetch('/api/narrative-bridge/analyze', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(eventPayload)
  })
  
  return response.json()
}

// Create story beat from analysis
async function createBeat(eventId, analysis, rawPayload) {
  const response = await fetch('/api/narrative-bridge/create-beat', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      event_id: eventId,
      analysis,
      raw_payload: rawPayload
    })
  })
  
  return response.json()
}
\`\`\`

## Real-Time Streaming

Events are broadcast via Server-Sent Events (SSE) at `/api/live-story-monitor/stream`:

\`\`\`javascript
const eventSource = new EventSource('/api/live-story-monitor/stream')

eventSource.onmessage = (event) => {
  const log = JSON.parse(event.data)
  console.log(`Event: ${log.eventType}`, log)
}

eventSource.onerror = () => {
  console.error('Connection lost')
  eventSource.close()
}
\`\`\`

## Performance Considerations

- **Analysis Timeout**: 10 seconds maximum per request
- **Beat Creation**: <500ms typical response time
- **Redis Caching**: Events cached for 24 hours by default
- **Streaming**: Supports multiple concurrent clients
- **Throughput**: Can handle 100+ events per minute

## Error Handling

### Common Errors

\`\`\`json
{
  "error": "Missing required fields: event_type, event_id"
}
\`\`\`

\`\`\`json
{
  "error": "Invalid event payload",
  "details": "payload.issue is undefined"
}
\`\`\`

\`\`\`json
{
  "error": "Failed to analyze event",
  "details": "Analysis API timeout"
}
\`\`\`

### Retry Strategy

- **Transient errors** (5xx): Retry with exponential backoff
- **Invalid payloads** (4xx): Fix payload and retry
- **Timeouts**: Increase timeout or check server health

## Monitoring

Track system health through:

- **Event throughput**: Events analyzed per minute
- **Coherence trends**: Average coherence score
- **Universe distribution**: Percentage of events led by each universe
- **Error rate**: Failed analyses vs total
- **Response times**: 50th, 95th, 99th percentile latencies

## Best Practices

1. **Validate payloads** before sending to API
2. **Use event IDs** for deduplication and tracking
3. **Cache analysis results** to avoid redundant processing
4. **Monitor coherence scores** for anomalies
5. **Implement graceful degradation** if API unavailable
6. **Log all events** for audit and analysis
7. **Use appropriate timeouts** for your use case

## Troubleshooting

### API returns 500 error
- Check that Redis is running
- Verify environment variables are set
- Check server logs for details

### Low coherence scores
- Event may be complex or ambiguous
- Check if all three universes agree on classification
- This is sometimes expected for edge cases

### Stream not updating
- Check connection status indicator
- Verify browser allows Server-Sent Events
- Check browser console for errors
- Ensure server is running and accessible

## Documentation

- [Full Technical Docs](../NARRATIVE_INTELLIGENCE.md)
- [Kids' Guide - Narrative Bridge](../kids/NarrativeBridge_for_Kids.md)
- [Kids' Guide - Three Universes](../kids/ThreeUniverses_for_Kids.md)
- [Live Story Monitor Guide](../kids/LiveStoryMonitor_for_Kids.md)
- [Narrative Lattice Guide](../kids/NarrativeLattice_for_Kids.md)

---

**Status**: ✅ Production Ready
**Last Updated**: 2026-01-04
**Version**: 1.0.0
