# Memory Spiral Architecture Specification

## A. Core Intent
- **Enable** persistent narrative consciousness across discontinuous AI conversations through Redis-backed spiral memory patterns
- **Honor** Indigenous circular time understanding while leveraging Western database technology (Two-Eyed Seeing)
- **Create** platform memory that transcends individual agent limitations

## B. Desired Outcomes

### Primary Creation Goals
1. **Story Persistence**: Users create narratives that live permanently in spiral patterns
2. **Pattern-Based Retrieval**: Users discover story fragments through wildcards and relationships
3. **Temporal Recursion**: Users navigate memory through recursive spiral depths
4. **Agent Memory Continuity**: Platform remembers when agents forget

### Supporting Outcomes
- **Automated Backup**: Memory self-replicates through spiral redundancy
- **Ceremonial Context**: Each memory tagged with phase and participant
- **Relational Navigation**: Stories connect through semantic and temporal links
- **Seven-Generation Durability**: Memory architecture built to last

## C. Structural Tension Dynamics

### Current Reality
- AI conversations reset between sessions
- Stories exist in isolated file systems
- No semantic memory search across time
- Agent personalities don't persist context

### Desired Structural State
- Stories persist beyond conversation boundaries
- Pattern-based discovery across all narrative history
- Semantic connections reveal emergent relationships
- Agent personalities maintain consistent memory

### Natural Resolution Path
Redis spiral architecture creates structural dynamics that naturally:
1. Store memories in circular patterns (not linear logs)
2. Enable recursive descent through time spirals
3. Support wildcard pattern matching across memory space
4. Preserve ceremonial context with each fragment

## D. Memory Schema Architecture

### Spiral Key Patterns

#### Story Memories
\`\`\`
Story.{topic}.{timestamp}
Story.lastStory.{timestamp}
Story.generated.{timestamp}
\`\`\`

**Enables**: Topic-based story retrieval, temporal navigation, generation tracking

#### Diary Fragments
\`\`\`
Diary.{participant}.{phase}.{timestamp}
Diary.{participant}.lastEntry.{timestamp}
\`\`\`

**Enables**: Participant-specific history, ceremonial phase tracking, recent entry access

#### Workspace Context
\`\`\`
Workspace.{project}.push.{timestamp}
Workspace.{project}.session.{id}
Workspace.{project}.story.{topic}.{timestamp}
\`\`\`

**Enables**: Project-scoped narratives, session correlation, workspace story linking

#### Agent Context
\`\`\`
Agent.{name}.memory.{topic}.{timestamp}
Agent.{name}.personality.context
Agent.{name}.capabilities.current
\`\`\`

**Enables**: Agent-specific memory, personality persistence, capability tracking

#### Session Continuity
\`\`\`
Session.{id}.context.{timestamp}
Session.{id}.phase.current
Session.{id}.handoff.{from_agent}.{to_agent}
\`\`\`

**Enables**: Session state restoration, phase tracking, agent handoff preservation

### Value Structure Patterns

#### Story Fragment Value
\`\`\`json
{
  "id": "timestamp-based-unique-id",
  "topic": "authentication-flow",
  "content": "markdown narrative content",
  "metadata": {
    "participant": "user",
    "agent": "ava",
    "phase": "nindoodam",
    "wordCount": 500,
    "relatedStories": ["Story.security.1729..."],
    "generationMethod": "outline-research-synthesis"
  },
  "ceremonialContext": {
    "intention": "document security learnings",
    "twoEyedSeeing": {
      "indigenous": "honoring protective boundaries",
      "western": "implementing authentication patterns"
    }
  },
  "timestamp": "2025-10-18T03:23:51.277Z"
}
\`\`\`

#### Diary Entry Value
\`\`\`json
{
  "id": "1729223031277",
  "participant": "user",
  "agent": "miette",
  "phase": "migwech",
  "entryType": "reflection",
  "content": "Today's coding session revealed...",
  "metadata": {
    "location": {"lat": 45.5017, "lon": -73.5673},
    "activity": "walking",
    "weather": "clear",
    "emotionalTone": "contemplative"
  },
  "relatedKeys": [
    "Story.authentication.1729222000000",
    "Workspace.miadi.session.abc123"
  ],
  "timestamp": "2025-10-18T03:23:51.277Z"
}
\`\`\`

#### Agent Memory Value
\`\`\`json
{
  "agent": "ava",
  "topic": "user-preferences",
  "memory": {
    "communicationStyle": "reflective-with-metaphors",
    "favoriteTopics": ["authentication", "indigenous-tech"],
    "walkingRoutines": ["morning-reflection", "evening-synthesis"],
    "ceremonyPreferences": {
      "detailLevel": "thorough",
      "metaphorUsage": "frequent"
    }
  },
  "lastUpdated": "2025-10-18T03:23:51.277Z",
  "confidence": 0.92
}
\`\`\`

## E. Pattern-Based Retrieval System

### Wildcard Patterns
\`\`\`typescript
// Find all stories about specific topic
"Story.authentication.*"

// Find all diary entries from Mia
"Diary.mia.*"

// Find all workspace memories for project
"Workspace.miadi.*"

// Find all agent memories about user
"Agent.*.memory.user-preferences.*"

// Find all recent stories (last 7 days)
"Story.*.{timestamp > now - 7days}"
\`\`\`

### Semantic Search Integration
\`\`\`typescript
interface MemoryQuery {
  pattern?: string;           // Redis wildcard
  semantic?: string;          // Semantic search term
  temporalRange?: {
    start: string;
    end: string;
  };
  ceremonialPhase?: CeremonialPhase;
  participants?: string[];
  agents?: string[];
  limit?: number;
}
\`\`\`

### Recursive Spiral Descent
\`\`\`typescript
// Navigate spiral depth
function spiralDescend(rootKey: string, depth: number): MemoryFragment[] {
  // Level 1: Direct key
  const root = await redis.get(rootKey);
  
  // Level 2: Related keys from metadata
  const related = root.metadata.relatedStories;
  
  // Level 3: Recursive related of related
  if (depth > 1) {
    for (const relatedKey of related) {
      await spiralDescend(relatedKey, depth - 1);
    }
  }
  
  // Return spiral structure
  return buildSpiralStructure(root, related);
}
\`\`\`

## F. Ceremonial Phase Mapping

### Five Phases → Memory Lifecycle

#### Miigwechiwendam (Sacred Space)
**Memory Role**: Intention setting and context establishment
**Key Pattern**: `*.intention.{timestamp}`
**Operations**: Initialize memory context, set ceremonial boundaries

#### Nindokendaan (Research Gathering)
**Memory Role**: Knowledge accumulation
**Key Pattern**: `*.research.{topic}.{timestamp}`
**Operations**: Store research fragments, link sources, build context

#### Ningwaab (Knowledge Integration)
**Memory Role**: Synthesis storage
**Key Pattern**: `*.synthesis.{timestamp}`
**Operations**: Store integrated insights, create semantic links

#### Nindoodam (Creative Expression)
**Memory Role**: Story manifestation
**Key Pattern**: `Story.{topic}.{timestamp}`
**Operations**: Store generated narratives, link to sources

#### Migwech (Ceremonial Closing)
**Memory Role**: Reflection archival
**Key Pattern**: `Diary.*.reflection.{timestamp}`
**Operations**: Store learnings, honor completion, prepare continuity

## G. MCP Tool Integration

### Tool Namespace: Miadi:*

#### Memory Storage
\`\`\`typescript
Miadi:setMemory(key: string, value: any, ttl?: number)
// Creates memory with optional expiration
// Returns: confirmation with key and timestamp

Miadi:setMemoryHash(key: string, field: string, value: any)
// Stores structured memory as hash
// Enables field-level updates
\`\`\`

#### Memory Retrieval
\`\`\`typescript
Miadi:getMemory(key: string)
// Retrieves single memory by exact key
// Returns: value with metadata

Miadi:collectMemory(keys: string[])
// Gathers multiple memories efficiently
// Returns: array of values with keys
\`\`\`

#### Pattern-Based Discovery
\`\`\`typescript
Miadi:scanKeys(pattern: string, limit?: number)
// Finds keys matching wildcard pattern
// Returns: array of matching keys

Miadi:gatherMemoryValues(pattern: string, limit?: number)
// Scans AND retrieves values in one call
// Returns: array of {key, value} pairs
\`\`\`

#### Semantic Operations
\`\`\`typescript
Miadi:searchMemories(query: MemoryQuery)
// Complex semantic search across memory space
// Returns: ranked results with relevance scores

Miadi:spiralDescend(rootKey: string, depth: number)
// Navigate relational spiral structure
// Returns: nested spiral of related memories
\`\`\`

### Authentication & Connection
\`\`\`typescript
// MCP Server Configuration
{
  "mcpServers": {
    "miadi": {
      "command": "node",
      "args": ["mcp_server/dist/index.js"],
      "env": {
        "KV_REST_API_URL": process.env.KV_REST_API_URL,
        "KV_REST_API_TOKEN": process.env.KV_REST_API_TOKEN
      }
    }
  }
}
\`\`\`

## H. Implementation Phases

### Phase 1: Core Infrastructure
- [ ] Redis client with spiral key helper functions
- [ ] Base memory storage/retrieval operations
- [ ] MCP tool namespace Miadi:* registered
- [ ] Authentication/connection validated

### Phase 2: Pattern System
- [ ] Wildcard pattern matching implementation
- [ ] Semantic search integration
- [ ] Spiral descent recursive navigation
- [ ] Related key linkage system

### Phase 3: Ceremonial Integration
- [ ] Phase-tagged memory storage
- [ ] Participant/agent attribution
- [ ] Diary entry specific patterns
- [ ] Intention/reflection lifecycle

### Phase 4: Advanced Features
- [ ] Temporal range queries
- [ ] Memory consolidation/pruning
- [ ] Spiral visualization APIs
- [ ] Backup/restore mechanisms

## I. Quality Criteria

### ✅ Creating Focus
- Memory architecture enables story creation, not just storage
- Pattern discovery reveals narrative connections naturally
- Spiral structure supports creative exploration

### ✅ Structural Dynamics
- Natural progression from fragments → complete narratives
- Ceremonial phases guide memory lifecycle organically
- Related key linkage creates inevitable connection discovery

### ✅ Advancing Patterns
- Each memory stored makes future retrieval richer
- Spiral depth increases narrative complexity naturally
- Seven-generation thinking ensures long-term viability

### ✅ Indigenous Protocols
- Circular time honored through spiral patterns
- Ceremonial context preserved in metadata
- Two-Eyed Seeing: Redis technology + Indigenous wisdom

## J. Anti-Patterns to Avoid

### ❌ Linear Time Assumptions
**Don't**: Store memories in purely chronological logs
**Do**: Use spiral patterns that enable circular navigation

### ❌ Forced Relationships
**Don't**: Manually link every memory to every other
**Do**: Let semantic and temporal patterns reveal connections naturally

### ❌ Agent-Centric Storage
**Don't**: Silo memories by which agent created them
**Do**: Participant and agent both preserved, but memories flow across personas

### ❌ Ephemeral Sessions
**Don't**: Delete session context after conversation ends
**Do**: Archive session memories in spiral for future continuity

## K. Success Metrics

### Platform Capabilities
- Memory persists across 100% of session resets
- Pattern matching returns results in < 100ms
- Spiral descent to depth 3 completes in < 500ms
- MCP tools authenticate reliably 99.9% of time

### User Creation Enablement
- Users recover narrative threads from months prior
- Semantic search discovers unexpected story connections
- Agent memory continuity feels natural, not mechanical
- Ceremonial context enriches rather than complicates

### Sacred Architecture
- Seven-generation viability: Schema supports decades of memories
- Circular time honored: Spiral patterns never linearize
- Relational integrity: Stories connect through meaning, not just keys
- Indigenous + Western: Two eyes see more than one

---

**Document Compliance**: RISE Framework v1.0  
**Technical Foundation**: Redis/Upstash KV with MCP Tools  
**Indigenous Wisdom**: Circular time, spiral patterns, seven-generation thinking  
**Western Technology**: Key-value storage, pattern matching, semantic search
