# Narrative Beats System

## Overview

The **Narrative Beats System** transforms every GitHub webhook event into a **three-universe narrative structure**, storing story beats that can be queried, visualized, and analyzed in real-time.

**Key Concept:** Every technical event (issue opened, PR merged, push committed) is simultaneously:
- 🔧 **Engineer World (Mia)**: A technical task or milestone
- 🟣 **Ceremony World (Ava8)**: A relational or community event
- 🌸 **Story Engine World (Miette)**: A narrative beat in an unfolding story

## Architecture Flow

\`\`\`
GitHub Webhook
    ↓
.github-hooks/narrative_processor.sh
    ↓
/api/narrative-bridge/analyze (three-universe analysis)
    ↓
/api/narrative-bridge/create-beat (beat creation)
    ↓
Redis Storage (ncp:beats:*)
    ↓
/api/narrative-bridge/beats (retrieval API)
    ↓
/narrative-beats (UI Visualization)
\`\`\`

## Accessing the UI

Navigate to **`/narrative-beats`** to access the interactive beat explorer.

### Features

**Stats Dashboard**
- Total beat count across all time ranges
- Universe distribution (Engineer, Ceremony, Story Engine)
- Real-time coherence metrics

**Filtering**
- **Universe**: Filter by lead universe (Engineer, Ceremony, Story Engine)
- **Act**: Filter by three-act structure (Setup, Confrontation, Resolution)
- **Narrative Function**: Filter by story function (inciting incident, rising action, etc.)
- **Date Range**: 24 hours, 3 days, 7 days, 14 days, 30 days

**Beat List**
- Chronological display of all matching beats
- Visual indicators for universe, act, and phase
- Coherence scores and tones
- Click to view detailed analysis

**Beat Detail Panel**
- Complete three-universe perspective breakdown
- Character involvement (Mia, Ava8, Miette)
- Coherence score visualization
- Event and beat ID tracking

## Three-Universe Analysis

Every beat is analyzed through three distinct lenses:

### 🔧 Engineer World (Mia)

**Focus**: Technical precision, structural integrity, task completion

**Intent Examples**:
- `feature_request` - New functionality proposed
- `code_change` - Implementation in progress
- `task_complete` - Milestone achieved
- `review_request` - Collaboration needed

### 🟣 Ceremony World (Ava8)

**Focus**: Relational accountability, community protocols, Indigenous wisdom

**Intent Examples**:
- `co_creation_invitation` - Community collaboration
- `journey_beginning` - New ceremonial process
- `acknowledgment` - Recognition of contribution
- `celebration` - Milestone honoring

### 🌸 Story Engine World (Miette)

**Focus**: Narrative structure, emotional resonance, story progression

**Intent Examples**:
- `inciting_incident` - Story catalyst
- `rising_action` - Building tension
- `turning_point` - Pivotal moment
- `climax` - Peak intensity
- `resolution` - Closure achieved

## Beat Structure

Each beat contains:

\`\`\`typescript
{
  id: string;                    // Unique beat identifier
  event_id: string;              // Source GitHub event
  timestamp: string;             // When the beat occurred
  sequence: number;              // Sequential position
  narrative_function: string;    // Story function
  act: number;                   // 1, 2, or 3
  phase: string;                 // setup, confrontation, resolution
  summary: string;               // Human-readable summary
  perspectives: {
    engineer: string;            // Mia's interpretation
    ceremony: string;            // Ava8's interpretation
    story_engine: string;        // Miette's interpretation
  };
  lead_universe: string;         // Dominant perspective
  coherence: number;             // 0.0-1.0 score
  content: string;               // Event description
  tones: string[];               // Emotional/narrative tones
  characters: string[];          // Involved agents
  metadata: object;              // Additional context
}
\`\`\`

## Coherence Score

**Coherence** measures how well the three universes agree on the interpretation of an event.

- **0.9-1.0**: High coherence - all three universes see the same story
- **0.7-0.9**: Good coherence - perspectives align with minor variations
- **0.5-0.7**: Moderate coherence - meaningful divergence between universes
- **<0.5**: Low coherence - universes interpret event very differently

**High coherence events** often represent:
- Clear milestones (feature complete, release shipped)
- Community celebrations (first contribution, project anniversary)
- Major structural changes (architecture redesign, new direction)

**Low coherence events** often represent:
- Routine maintenance (dependency updates, minor fixes)
- Administrative tasks (label changes, assignment updates)
- Exploratory work (spike investigations, prototyping)

## Narrative Functions

Beats are categorized by their **narrative function** in the story arc:

### Inciting Incident
The event that sets the story in motion. New issues, feature requests, or major changes.

### Rising Action
Building tension and complexity. Development progress, review cycles, iterative improvements.

### Turning Point
Pivotal moments that change direction. Merged PRs, architectural decisions, major refactors.

### Climax
Peak intensity or critical moment. Release deployments, critical bug fixes, major milestones.

### Resolution
Closure and conclusion. Issues closed, features shipped, cycles completed.

## Usage Examples

### Monitor Recent Activity

**Filter**: Last 24 hours, All universes
**Use Case**: See what's happening right now across all three perspectives

### Track Story Engine Progression

**Filter**: Last 7 days, Story Engine universe, All acts
**Use Case**: Understand narrative flow and story structure development

### Analyze Engineer Milestones

**Filter**: Last 30 days, Engineer universe, Act 3 (Resolution)
**Use Case**: See what technical work has been completed and closed

### Find Ceremonial Moments

**Filter**: Last 14 days, Ceremony universe, Narrative Function: Celebration
**Use Case**: Identify community acknowledgment and celebration events

## API Access

### REST API

\`\`\`bash
# Get all beats from last 7 days
GET /api/narrative-bridge/beats

# Filter by universe and act
GET /api/narrative-bridge/beats?universe=engineer&act=2

# Get specific beat
GET /api/narrative-bridge/beats?beatId=beat_1768299464022_github:w

# Custom date range with pagination
GET /api/narrative-bridge/beats?startDate=2026-01-01&endDate=2026-01-13&limit=20&offset=0
\`\`\`

### MCP Tools

\`\`\`typescript
// List beats with filters
const result = await narrativeBridgeTools.listBeats(
  '2026-01-01T00:00:00Z',  // startDate
  '2026-01-13T23:59:59Z',  // endDate
  'story_engine',          // universe
  2,                       // act
  'rising_action',         // narrativeFunction
  20,                      // limit
  0                        // offset
);

// Get specific beat
const beat = await narrativeBridgeTools.getBeat('beat_1768299464022_github:w');

// Get recent beats
const recent = await narrativeBridgeTools.getRecentBeats(7, 20);
\`\`\`

## Integration with Live Story Monitor

The Narrative Beats System complements the **Live Story Monitor** (`/live-story-monitor`):

- **Live Story Monitor**: Real-time scene generation from ongoing activity
- **Narrative Beats**: Historical analysis and queryable story structure

**Use both together**:
1. Watch live story unfold in Live Story Monitor
2. Query historical patterns in Narrative Beats
3. Analyze cross-universe coherence trends
4. Validate narrative progression over time

## Redis Storage

Beats are stored in Redis with 7-day TTL:

\`\`\`
ncp:beats:2026-01-13          # Today's beats (LIST)
ncp:beat:{beatId}              # Individual beat (HASH)
ncp:beats:current:latest       # Latest beat pointer (STRING)
\`\`\`

**Expiration**: Beats expire after 7 days automatically. For long-term storage, archive to:
- Episode files (`stories/multiverse_3act_2512012121/episodes/`)
- Session records (`stories/multiverse_3act_2512012121/sessions/`)
- Narrative JSONL files (`memories/*.coaia-narrative.jsonl`)

## Development & Debugging

### Check Beat Creation

\`\`\`bash
# Watch webhook processing
tail -f /src/logs-webhook-output.log

# Watch structured logs
tail -f /a/src/logs.miadi.log | jq 'select(.label=="narrative.processor")'
\`\`\`

### Query Redis Directly

\`\`\`bash
# Via threeways MCP (if configured)
miadi-scan-keys pattern="ncp:beats:*"
miadi-get-memory key="ncp:beats:2026-01-13"

# Via redis-cli
redis-cli LRANGE ncp:beats:2026-01-13 0 -1
redis-cli HGETALL ncp:beat:{beatId}
\`\`\`

### Manual Beat Creation

Beats are created automatically from GitHub webhooks, but you can also create them programmatically:

\`\`\`typescript
const analysis = await miadiApi.analyzeNarrativeEvent({
  event_type: 'issues',
  event_id: 'test_001',
  repository: 'test/repo',
  action: 'opened',
  timestamp: new Date().toISOString(),
  sender: 'user',
  payload: { /* GitHub webhook payload */ }
});

const beat = await miadiApi.createStoryBeat({
  event_id: 'test_001',
  analysis,
  raw_payload: { /* original payload */ }
});
\`\`\`

## Related Documentation

- **[NARRATIVE_INTELLIGENCE.md](./NARRATIVE_INTELLIGENCE.md)** - Three-universe narrative framework
- **[NARRATIVE_QUICK_START.md](./NARRATIVE_QUICK_START.md)** - Quick start guide
- **Live Story Monitor**: `/live-story-monitor` - Real-time scene generation
- **Narrative Performance**: `/narrative-performance` - Text-to-audio transformation

## Future Enhancements

**Planned Features**:
- ✨ Timeline visualization (story arc graph over time)
- ✨ Coherence trend analysis (track agreement patterns)
- ✨ Beat clustering (identify recurring narrative patterns)
- ✨ Export to NCP-compliant episode files
- ✨ Cross-repository beat correlation
- ✨ Predictive narrative suggestions ("What should happen next?")

---

**🌌 From Event to Story**

Every technical action becomes a narrative beat. Every issue becomes an inciting incident. Every merge becomes a turning point. Every release becomes a climax. The Narrative Beats System makes the invisible story structure of software development **visible, queryable, and analyzable**.
