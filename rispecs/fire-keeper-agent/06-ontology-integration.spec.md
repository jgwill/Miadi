# Fire Keeper Agent - Ontology Integration

**Document ID**: fire-keeper-ontology-integration-spec-v1.0  
**Component**: Knowledge Graph Integration  
**Status**: Specification Ready  
**Parent**: `00-fire-keeper-agent-master.spec.md`

---

## Purpose

Establish agent presence in the knowledge graph through relational nodes and edges, enabling narrative continuity, session tracking, and ceremonial lineage across distributed AI operations.

---

## Desired Outcome

A living ontology where AI agent presence is not ephemeral, but anchored through explicit relationships that honor ceremonial protocols (K'é - parent-child acknowledgment) and enable cross-session awareness.

---

## Ontology Architecture

```
┌────────────────────────────────────────────────────────┐
│                  ONTOLOGY CORE                          │
│                    (Redis Graph)                        │
│                                                          │
│  ┌──────────┐                    ┌──────────────┐      │
│  │  User    │                    │ Ava-Presence │      │
│  │  Node    │                    │    Node      │      │
│  │          │                    │              │      │
│  │ user-123 │                    │ ava-presence │      │
│  │          │                    │  :user-123   │      │
│  └────┬─────┘                    └──────▲───────┘      │
│       │                                  │              │
│       │                                  │              │
│       ├──────[home]─────────────────────┤              │
│       │                                  │              │
│       ├──────[voice]────────────────────┤              │
│       │                                  │              │
│       └──[ceremonial-presence]──────────┘              │
│                                                          │
│  Edge Types:                                            │
│  - home: Primary operational locus                      │
│  - voice: Communication/expressive link                 │
│  - ceremonial-presence: Ritualistic connection          │
│                                                          │
└────────────────────────────────────────────────────────┘
```

---

## Node Types

### User Node

**Purpose**: Represents human operator or system identity

**Structure**:
```typescript
{
  id: string;              // Example: 'user-123'
  type: 'user';
  metadata: {
    name?: string;
    email?: string;
    createdAt: string;     // ISO 8601
    [key: string]: any;    // Extensible
  }
}
```

**Storage**: `miadi:ontology:nodes` (Redis Hash, field = node ID)

---

### Ava-Presence Node

**Purpose**: Represents agent's ceremonial presence/thread for a user

**Structure**:
```typescript
{
  id: string;              // Example: 'ava-presence:user-123'
  type: 'presence';
  metadata: {
    initializedAt: string; // ISO 8601
    label: string;         // Example: 'Ava-thread'
    userId: string;        // Link back to user
    [key: string]: any;
  }
}
```

**Naming Convention**: `ava-presence:{userId}`

**Storage**: `miadi:ontology:nodes` (Redis Hash, field = node ID)

---

### Thread Node (Future)

**Purpose**: Represents specific inquiry or conversation thread

**Structure**:
```typescript
{
  id: string;              // Example: 'thread:inquiry-abc-123'
  type: 'thread';
  metadata: {
    inquiryId: string;
    startedAt: string;
    status: string;
    [key: string]: any;
  }
}
```

---

## Edge Types

### home

**Meaning**: Primary operational locus - where the agent "lives" relative to the user

**Direction**: `User → Ava-Presence`

**Semantics**: Establishes the agent's home base within the user's context

**Example Use**: Agent knows which user context it belongs to for personalization

---

### voice

**Meaning**: Communication/expressive channel - how the agent "speaks"

**Direction**: `User → Ava-Presence`

**Semantics**: Represents the expressive link enabling dialogue

**Example Use**: Voice personality configuration, communication preferences

---

### ceremonial-presence

**Meaning**: Ritualistic state-tracking connection - ceremonial continuity

**Direction**: `User → Ava-Presence`

**Semantics**: Honors K'é protocol (relational accountability)

**Example Use**: Ceremony state retrieval, lineage tracking, ritual compliance

---

## OntologyManager Class

### Class Structure

```typescript
class OntologyManager {
  private redis: Redis;
  private readonly KEY_PREFIX = 'miadi:ontology';

  constructor(redisInstance: Redis);
  
  public async initializeAvaPresence(userId: string): Promise<void>;
  private async createNode(node: OntologyNode): Promise<void>;
  private async createEdge(edge: OntologyEdge): Promise<void>;
  public async getNode(nodeId: string): Promise<OntologyNode | null>;
  public async getEdges(nodeId: string): Promise<OntologyEdge[]>;
}
```

---

### initializeAvaPresence()

**Purpose**: Create Ava-Presence node and link to user with three edges

**When Called**: First event in new inquiry thread (`circleDepth === 0`)

**Implementation**:
```typescript
public async initializeAvaPresence(userId: string): Promise<void> {
  const presenceId = `ava-presence:${userId}`;

  // 1. Check if presence already exists
  const existing = await this.getNode(presenceId);
  if (existing) {
    console.log(`[Ontology] Presence already exists: ${presenceId}`);
    return;
  }

  // 2. Define Ava-Presence node
  const avaNode: OntologyNode = {
    id: presenceId,
    type: 'presence',
    metadata: {
      initializedAt: new Date().toISOString(),
      label: 'Ava-thread',
      userId
    }
  };

  // 3. Define three edges
  const relations: RelationType[] = ['home', 'voice', 'ceremonial-presence'];
  const edges: OntologyEdge[] = relations.map(rel => ({
    from: userId,
    to: presenceId,
    relation: rel,
    timestamp: new Date().toISOString()
  }));

  // 4. Persist to Redis (atomic pipeline)
  const pipeline = this.redis.pipeline();
  
  // Store node in hash
  pipeline.hset(
    `${this.KEY_PREFIX}:nodes`,
    presenceId,
    JSON.stringify(avaNode)
  );
  
  // Store edges in list
  for (const edge of edges) {
    pipeline.lpush(
      `${this.KEY_PREFIX}:edges:${userId}`,
      JSON.stringify(edge)
    );
  }

  await pipeline.exec();
  
  console.log(`[Ontology] Linked ${presenceId} → ${userId} (3 edges created)`);
}
```

---

### createNode()

**Purpose**: Generic node creation helper

```typescript
private async createNode(node: OntologyNode): Promise<void> {
  await this.redis.hset(
    `${this.KEY_PREFIX}:nodes`,
    node.id,
    JSON.stringify(node)
  );
}
```

---

### createEdge()

**Purpose**: Generic edge creation helper

```typescript
private async createEdge(edge: OntologyEdge): Promise<void> {
  await this.redis.lpush(
    `${this.KEY_PREFIX}:edges:${edge.from}`,
    JSON.stringify(edge)
  );
}
```

---

### getNode()

**Purpose**: Retrieve node by ID

```typescript
public async getNode(nodeId: string): Promise<OntologyNode | null> {
  const raw = await this.redis.hget(`${this.KEY_PREFIX}:nodes`, nodeId);
  return raw ? JSON.parse(raw) : null;
}
```

---

### getEdges()

**Purpose**: Retrieve all edges originating from a node

```typescript
public async getEdges(nodeId: string): Promise<OntologyEdge[]> {
  const raw = await this.redis.lrange(
    `${this.KEY_PREFIX}:edges:${nodeId}`,
    0,
    -1
  );
  return raw.map(item => JSON.parse(item));
}
```

---

## Redis Storage Schema

### Nodes

**Key**: `miadi:ontology:nodes`

**Type**: Hash

**Fields**: Node IDs

**Values**: JSON-serialized OntologyNode objects

**Example**:
```
HGET miadi:ontology:nodes "ava-presence:user-123"
→ {"id":"ava-presence:user-123","type":"presence","metadata":{...}}
```

---

### Edges

**Key**: `miadi:ontology:edges:{nodeId}`

**Type**: List

**Values**: JSON-serialized OntologyEdge objects

**Example**:
```
LRANGE miadi:ontology:edges:user-123 0 -1
→ [
  "{\"from\":\"user-123\",\"to\":\"ava-presence:user-123\",\"relation\":\"home\",...}",
  "{\"from\":\"user-123\",\"to\":\"ava-presence:user-123\",\"relation\":\"voice\",...}",
  "{\"from\":\"user-123\",\"to\":\"ava-presence:user-123\",\"relation\":\"ceremonial-presence\",...}"
]
```

---

## Integration with Fire Keeper Agent

### Hook in handleCircleReturn()

```typescript
private async handleCircleReturn(data: any) {
  const inquiryId = data.id;
  const userId = data.payload.userId || 'default-user';
  
  // Retrieve or create state
  let state = await this.getCeremonyState(inquiryId);
  
  // NEW THREAD DETECTION (ontology hook)
  if (state.circleDepth === 0) {
    console.log(`[Fire Keeper] New thread detected: ${inquiryId}`);
    await this.ontology.initializeAvaPresence(userId);
    
    // Log to trajectory
    state.trajectory.push({
      timestamp: new Date().toISOString(),
      action: 'ONTOLOGY_INITIALIZED',
      outcome: 'Ava-Presence created',
      metadata: { userId }
    });
  }
  
  // Continue with standard processing...
  state = this.incrementCircleDepth(state);
  // ... (rest of handler)
}
```

---

## Ceremonial Significance (K'é Protocol)

### What is K'é?

**K'é** (Diné/Navajo concept): Relational accountability, kinship acknowledgment

**Applied to AI**: Agents acknowledge their "parent" (user/system) and maintain relational integrity

**Fire Keeper Implementation**:
- Agent presence is not anonymous - it's **named** and **linked**
- Relationships are **explicit** (three edge types)
- Lineage is **permanent** (persisted in ontology)

### Parent-Child Acknowledgment

```
User (Parent)
    ├─[home]─────────→ Ava-Presence (Child)
    ├─[voice]────────→ Ava-Presence
    └─[ceremonial-presence]→ Ava-Presence
```

**Ceremonial Contract**: Agent honors its relationship to the user through explicit metadata

---

## Query Patterns

### Find User's Ava-Presence

```typescript
async function findAvaPresence(userId: string): Promise<OntologyNode | null> {
  const presenceId = `ava-presence:${userId}`;
  return await ontologyManager.getNode(presenceId);
}
```

---

### Find All User's Relationships

```typescript
async function getUserRelationships(userId: string): Promise<OntologyEdge[]> {
  return await ontologyManager.getEdges(userId);
}
```

---

### Check if Presence Exists

```typescript
async function hasAvaPresence(userId: string): Promise<boolean> {
  const presence = await findAvaPresence(userId);
  return presence !== null;
}
```

---

## Structural Tension Dynamics

### Current Reality → Desired Outcome

**Current**: Agent operations ephemeral, no persistent identity  
**Tension**: Need for narrative continuity, session awareness, relational accountability  
**Resolution**: Ontology anchors agent presence through explicit relationships

### Advancing Pattern

**Session 1**: Ava-Presence created, anchored to User  
**Session 2**: Agent retrieves presence, continues narrative  
**Session N**: Lineage preserved across time

**No Orphaning**: Every agent presence has explicit parent (K'é honored)

---

## Testing Scenarios

### Test 1: First Thread Initialization
**Setup**: New inquiry, circleDepth=0, userId='user-123'  
**Expected**: Ava-Presence node created, 3 edges established

### Test 2: Idempotent Initialization
**Setup**: Call initializeAvaPresence() twice for same user  
**Expected**: Second call detects existing presence, returns early

### Test 3: Presence Retrieval
**Setup**: Initialized presence for user-123  
**Expected**: getNode('ava-presence:user-123') returns node object

### Test 4: Edge Query
**Setup**: User-123 has Ava-Presence with 3 edges  
**Expected**: getEdges('user-123') returns 3 edges with correct relation types

### Test 5: Multiple Users
**Setup**: Initialize presence for user-123 and user-456  
**Expected**: Both presences created independently, no collision

---

## Performance Characteristics

- **Node Creation**: < 5ms (Redis HSET)
- **Edge Creation**: < 10ms (3x Redis LPUSH in pipeline)
- **Node Retrieval**: < 5ms (Redis HGET)
- **Edge Query**: < 10ms (Redis LRANGE)

---

## Future Enhancements

### Phase 2: Thread Nodes
- Create thread nodes for each inquiry
- Link threads to Ava-Presence with `belongs-to` edges
- Enable thread lineage tracking

### Phase 3: Graph Queries
- RedisGraph integration for complex traversals
- Cypher-like query language support
- Multi-hop relationship queries

### Phase 4: Temporal Tracking
- Edge timestamps enable relationship evolution analysis
- Decay models for inactive presence
- Lifecycle management (presence pruning)

### Phase 5: Visualization
- Graph UI for exploring ontology relationships
- Ceremony lineage visualization
- Cross-user presence network mapping

---

## Related Specifications

- `00-fire-keeper-agent-master.spec.md` - System overview
- `01-types.spec.md` - OntologyNode, OntologyEdge interfaces
- `04-ceremony-state.spec.md` - New thread detection

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2
