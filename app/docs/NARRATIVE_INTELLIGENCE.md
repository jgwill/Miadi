# Narrative Intelligence System Documentation

## Overview

The Narrative Intelligence System is a groundbreaking approach to understanding software development events through three complementary perspectives: **Engineer**, **Ceremony**, and **Story Engine**. This system transforms raw webhook events into rich, multi-dimensional narratives that capture both technical precision and human meaning.

## Architecture

### Core Components

\`\`\`
┌─────────────────────────────────────────────────────────────┐
│                    Webhook Events                           │
│  (GitHub Issues, Pushes, PRs, Sessions, etc.)               │
└────────────────────┬────────────────────────────────────────┘
                     │
                     ▼
┌─────────────────────────────────────────────────────────────┐
│              Narrative Processor                            │
│         (.github-hooks/narrative_processor.sh)              │
└─────┬───────────────────────────────────────────────────┬───┘
      │                                                   │
      ▼                                                   ▼
┌──────────────────────┐                    ┌──────────────────────┐
│  Analysis Endpoint   │                    │  Beat Creation       │
│  /api/narrative-     │                    │  /api/narrative-     │
│  bridge/analyze      │                    │  bridge/create-beat  │
└──────┬───────────────┘                    └──────┬───────────────┘
       │                                           │
       ▼                                           ▼
┌─────────────────────────────────────────────────────────────┐
│              Three-Universe Analysis                         │
│  ┌──────────────┬──────────────┬──────────────┐             │
│  │   Engineer   │   Ceremony   │ Story Engine │             │
│  │     (Mia)    │    (Ava8)    │   (Miette)   │             │
│  └──────────────┴──────────────┴──────────────┘             │
│  - Intent Classification                                    │
│  - Confidence Scoring                                       │
│  - Suggested Flows                                          │
│  - Context Assessment                                       │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│                  Story Beat Creation                         │
│  - Lead Universe Determination                              │
│  - Coherence Score Calculation                              │
│  - Narrative Position Tracking                              │
│  - Redis Storage (ncp:event:*, ncp:beat:*)                  │
└──────────────────────┬──────────────────────────────────────┘
                       │
                       ▼
┌─────────────────────────────────────────────────────────────┐
│              Real-Time Distribution                          │
│  - Server-Sent Events (SSE)                                 │
│  - Live Story Monitor                                       │
│  - Narrative Lattice Weaver                                 │
│  - Narrative Performance                                    │
└─────────────────────────────────────────────────────────────┘
\`\`\`

## The Three Universes

### 1. Engineer Universe (Mia)

**Purpose**: Technical precision and structural integrity

**Classification Map**:
\`\`\`typescript
{
  'issues.opened': 'feature_request',
  'issues.closed': 'task_complete',
  'push': 'code_change',
  'pull_request.opened': 'review_request',
  'pull_request.merged': 'integration_complete',
  'newsessionuuid': 'session_initialization'
}
\`\`\`

**Context Assessment**:
- **Priority**: CRITICAL, HIGH, NORMAL, LOW (from labels/keywords)
- **Impact Area**: API, UI, DATABASE, INTEGRATION, NARRATIVE, GENERAL
- **Technical Risk**: HIGH (breaking changes, security) or LOW
- **Suggested Flows**: Technical analysis agents (code_reviewer, test_validator, impact_analyzer)

### 2. Ceremony Universe (Ava8)

**Purpose**: Relational accountability and ceremonial practices

**Classification Map**:
\`\`\`typescript
{
  'issues.opened': 'co_creation_invitation',
  'issues.closed': 'completion_acknowledgment',
  'issue_comment.created': 'dialogue_offering',
  'pull_request.opened': 'contribution_offering',
  'pull_request.merged': 'integration_celebration',
  'newsessionuuid': 'journey_beginning'
}
\`\`\`

**Context Assessment**:
- **Seven Generation Impact**: HIGH (affects architecture/protocol) or MODERATE
- **Relational Implications**: [developer_community, end_users, api_consumers, future_developers]
- **K'é Mappings**: Relationship type, direction, and nature
- **Suggested Flows**: Relational agents (relational_auditor, intention_clarifier, gratitude_generator)

### 3. Story Engine Universe (Miette)

**Purpose**: Narrative arc and meaning-making

**Classification Map**:
\`\`\`typescript
{
  'issues.opened': 'inciting_incident',
  'push': 'rising_action',
  'pull_request.opened': 'turning_point',
  'pull_request.merged': 'resolution',
  'newsessionuuid': 'new_chapter'
}
\`\`\`

**Context Assessment**:
- **Narrative Function**: Core story role of the event
- **Thoughtline**: "Three worlds must learn to see together" (or custom)
- **Character Involvement**: [Mia, Ava8, Miette] based on event type
- **Suggested Flows**: Narrative agents (narrative_analyzer, arc_initiator, beat_generator)

## API Endpoints

### POST /api/narrative-bridge/analyze

Analyzes a webhook event through all three universes.

**Request**:
\`\`\`json
{
  "event_type": "issues.opened",
  "event_id": "abc123",
  "repository": "owner/repo",
  "action": "opened",
  "timestamp": "2026-01-04T09:30:00Z",
  "sender": "username",
  "payload": { /* full webhook payload */ }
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
      "impact_area": "API",
      "technical_risk": "LOW"
    }
  },
  "ceremony": {
    "intent": "co_creation_invitation",
    "confidence": 0.88,
    "suggested_flows": ["relational_auditor", "intention_clarifier"],
    "context": {
      "seven_generation_impact": "MODERATE",
      "relational_implications": ["developer_community", "end_users"],
      "ke_mappings": {
        "type": "contribution",
        "direction": "offering",
        "relationship": "collaborator"
      }
    }
  },
  "story_engine": {
    "intent": "inciting_incident",
    "confidence": 0.92,
    "suggested_flows": ["narrative_analyzer", "arc_initiator", "beat_generator"],
    "context": {
      "narrative_function": "New feature opportunity",
      "thoughtline": "Three worlds must learn to see together",
      "character_involvement": ["Mia", "Ava8", "Miette"]
    }
  },
  "lead_universe": "story_engine",
  "coherence_score": 0.92
}
\`\`\`

### POST /api/narrative-bridge/create-beat

Creates a story beat from analyzed event.

**Request**:
\`\`\`json
{
  "event_id": "abc123",
  "analysis": { /* ThreeUniverseAnalysis from analyze endpoint */ },
  "raw_payload": { /* original webhook payload */ }
}
\`\`\`

**Response**:
\`\`\`json
{
  "beat_id": "beat-abc123",
  "message": "Story beat created successfully",
  "beat": {
    "id": "beat-abc123",
    "event_id": "abc123",
    "timestamp": "2026-01-04T09:30:00Z",
    "sequence": 42,
    "narrative_function": "inciting_incident",
    "act": 1,
    "phase": "setup",
    "summary": "Issue #42: Add dark mode",
    "perspectives": {
      "engineer": "New feature request identified",
      "ceremony": "Community collaboration invitation",
      "story_engine": "New adventure begins"
    },
    "lead_universe": "story_engine",
    "coherence": 0.92,
    "content": "Issue #42: Add dark mode to the application",
    "tones": ["productive", "collaborative", "hopeful"],
    "characters": ["Mia", "Ava8", "Miette"],
    "metadata": {
      "repository": "owner/repo",
      "event_type": "issues.opened"
    }
  }
}
\`\`\`

### GET /api/narrative-bridge/get-position

Gets current narrative position (act, phase).

**Request**: Query parameter `event_id`

**Response**:
\`\`\`json
{
  "act": 1,
  "phase": "setup",
  "position_name": "Act 1: Setup",
  "recent_beats": 5,
  "total_beats": 42
}
\`\`\`

## Story Beat Structure

### Beat Components

\`\`\`typescript
interface StoryBeat {
  id: string;              // Unique beat identifier
  event_id: string;        // Original webhook event ID
  timestamp: string;       // ISO 8601 timestamp
  sequence: number;        // Sequential number in narrative
  narrative_function: string; // Role in story (e.g., "inciting_incident")
  act: number;             // 1, 2, or 3
  phase: string;           // "setup", "confrontation", "resolution"
  summary: string;         // Human-readable summary
  perspectives: {
    engineer: string;      // Mia's perspective
    ceremony: string;      // Ava8's perspective
    story_engine: string;  // Miette's perspective
  };
  lead_universe: string;   // Which universe leads
  coherence: number;       // 0-1 score
  content: string;         // Full narrative content
  tones: string[];         // Emotional tones
  characters: string[];    // Involved characters
  metadata: Record<string, unknown>; // Additional context
}
\`\`\`

### Narrative Progression

Beats follow three-act structure:

**Act 1: Setup** (sequences 1-33%)
- Phases: "setup"
- Functions: inciting_incident, new_chapter, exposition

**Act 2: Confrontation** (sequences 34-66%)
- Phases: "confrontation", "development"
- Functions: rising_action, turning_point, obstacle

**Act 3: Resolution** (sequences 67-100%)
- Phases: "resolution", "conclusion"
- Functions: climax, falling_action, resolution, denouement

## Coherence Scoring

Coherence measures alignment across three universes:

\`\`\`typescript
function calculateCoherence(
  engineer: UniversePerspective,
  ceremony: UniversePerspective,
  storyEngine: UniversePerspective
): number {
  const avgConfidence = (
    engineer.confidence + 
    ceremony.confidence + 
    storyEngine.confidence
  ) / 3;
  
  // Bonus for all three having high confidence
  const minConfidence = Math.min(
    engineer.confidence,
    ceremony.confidence,
    storyEngine.confidence
  );
  
  const bonus = minConfidence > 0.8 ? 0.05 : 0;
  
  return Math.min(1.0, avgConfidence + bonus);
}
\`\`\`

**Interpretation**:
- **0.9-1.0**: Excellent alignment - all three universes see clearly
- **0.7-0.89**: Good alignment - general agreement with minor differences
- **0.5-0.69**: Moderate alignment - perspectives diverge somewhat
- **0.0-0.49**: Low alignment - each universe sees very differently (still valid!)

## Webhook Integration

### Hook Structure

Individual hooks (issues, push, newsessionuuid) call the narrative processor:

\`\`\`bash
# .github-hooks/issues
SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -x "$SCRIPT_DIR/narrative_processor.sh" ]; then
  echo "🌌 Invoking narrative intelligence..." | tee -a "$WEBHOOK_OUTPUT_FILE"
  (echo "$PAYLOAD" | "$SCRIPT_DIR/narrative_processor.sh" 2>&1 | tee -a "$WEBHOOK_OUTPUT_FILE") &
fi
\`\`\`

### Processor Workflow

1. **Extract event metadata** from environment variables
2. **Send to analyze endpoint** for three-universe classification
3. **Create story beat** from analysis
4. **Route to universe-specific flows** (future: Flowise integration)
5. **Log results** to structured log files

## Real-Time Streaming

### Server-Sent Events (SSE)

The system broadcasts events to connected clients:

\`\`\`typescript
// app/api/live-story-monitor/stream/route.ts
export async function GET() {
  const stream = new ReadableStream({
    async start(controller) {
      // Subscribe to Redis pub/sub
      // Send initial history
      // Stream new events as they arrive
    }
  });
  
  return new Response(stream, {
    headers: {
      'Content-Type': 'text/event-stream',
      'Cache-Control': 'no-cache',
      'Connection': 'keep-alive'
    }
  });
}
\`\`\`

## UI Components

### Live Story Monitor

**Location**: `/live-story-monitor`

**Features**:
- Real-time event feed
- Three-universe perspective display
- Event detail modals
- Filtering and search
- Connection status

### Narrative Lattice Weaver

**Location**: `/narrative-lattice`

**Features**:
- Visual timeline across three tracks
- Echo detection and visualization
- Interactive playback (keyboard controls)
- Node selection and details
- Resonance scoring

### Narrative Performance

**Location**: `/narrative-performance`

**Features**:
- Content discovery and selection
- AI narrative generation
- Audio performance modes (Soft Ritual, Emotional Storytelling, Technical Epic)
- Multi-perspective rendering (Mia, Miette, ResoNova, Seraphine)
- Performance session management

## Data Storage

### Redis Keys

\`\`\`
ncp:event:{event_id}        - Event analysis cache (24h TTL)
ncp:beat:{beat_id}          - Story beat data
ncp:session:{session_id}    - Performance session data
ncp:narrative:{narrative_key} - Generated narrative content
\`\`\`

### Event History

Events are retained:
- **In-memory**: Last 50 events for streaming
- **Redis**: Full archive (configurable retention)
- **Logs**: Structured logs in `/a/src/logs.miadi.log`

## Extension Points

### Custom Universe Flows

Future integration with Flowise or other LLM orchestration:

\`\`\`bash
case "$LEAD_UNIVERSE" in
  "engineer")
    curl -s "$FLOWISE_URL/api/v1/prediction/tech-analyzer" -d "..."
    ;;
  "ceremony")
    curl -s "$FLOWISE_URL/api/v1/prediction/sacred-pause" -d "..."
    ;;
  "story_engine")
    curl -s "$FLOWISE_URL/api/v1/prediction/narrative-analyzer" -d "..."
    ;;
esac
\`\`\`

### Custom Classifications

Add new event types by extending classification maps:

\`\`\`typescript
// In analyze/route.ts
const intentMap: Record<string, string> = {
  'issues.opened': 'feature_request',
  'custom.event': 'custom_intent', // Add here
  // ...
};
\`\`\`

## Best Practices

1. **Graceful Degradation**: If narrative bridge is unavailable, hooks continue with local fallback
2. **Async Processing**: Narrative intelligence runs in background, doesn't block webhooks
3. **Structured Logging**: All events logged in JSON for analysis
4. **Type Safety**: TypeScript interfaces enforce schema adherence
5. **Error Handling**: Each step has try-catch with specific error messages

## Performance Considerations

- **Analysis Timeout**: 10 seconds max per request (configurable)
- **Concurrent Processing**: Multiple hooks can process simultaneously
- **Cache Strategy**: Redis caching prevents redundant analysis
- **Stream Efficiency**: SSE broadcasts to multiple clients without duplication
- **Memory Management**: In-memory event buffer limited to 50 entries

## Monitoring

Track system health through:
- **Connection status** in UI (green/yellow indicator)
- **Coherence scores** trending over time
- **Lead universe distribution** (are all three active?)
- **Event throughput** (events per minute)
- **Failed analysis** count in logs

## Future Enhancements

- [ ] Sentiment analysis integration
- [ ] Multi-repository narrative correlation
- [ ] Episode generation from beat sequences
- [ ] Wisdom extraction from completed arcs
- [ ] Character arc tracking over time
- [ ] Recursive meta-narrative (system narrating itself)
- [ ] Community collaboration features
- [ ] Export to markdown/PDF/audio formats

## See Also

- [Kids Documentation](./kids/NarrativeBridge_for_Kids.md) - Simplified explanation
- [Three Universes Guide](./kids/ThreeUniverses_for_Kids.md) - Universe deep dive
- [Live Story Monitor Guide](./kids/LiveStoryMonitor_for_Kids.md) - UI walkthrough
- [Narrative Lattice Guide](./kids/NarrativeLattice_for_Kids.md) - Pattern recognition

---

**Status**: ✅ Operational (as of 2026-01-04)
**Version**: 1.0.0
**Maintainer**: Miadi Chronicles Team
