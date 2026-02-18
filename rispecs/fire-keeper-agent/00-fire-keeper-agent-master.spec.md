# Fire Keeper Agent - Master Specification

**Document ID**: fire-keeper-agent-master-spec-v1.0  
**Component**: System Overview  
**Status**: Specification Ready for Implementation  
**Framework**: RISE (Reverse-engineer, Intent-extract, Specify, Export)

---

## 🎯 Desired Outcome Definition

A ceremonial agent system that maintains relational integrity across distributed agent-to-agent communication by implementing the **Relational Check-Back Protocol**. The Fire Keeper Agent creates a structural dynamic where AI agents naturally advance toward desired outcomes through ceremony-aware state management, human intervention gating, and ontological presence tracking.

### What This Enables Users to Create

- **Relational Accountability**: AI agents that honor ceremonial protocols (K'é) and maintain parent-child session relationships
- **Structural Tension Resolution**: Natural progression through four-quadrant evaluation (Intent, Method, Outcome, Relationship)
- **Human-AI Collaboration**: Graceful handoffs when autonomy reaches critical junctures requiring human wisdom
- **Narrative Continuity**: Agent presence that persists across sessions through ontology graph relationships

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────┐
│                       FIRE KEEPER AGENT                              │
│                                                                       │
│  ┌──────────────────┐       ┌───────────────────────────────┐      │
│  │ Redis A2A Queue  │ ───→  │   Message Router & Validator   │      │
│  │ (miadi:a2a:broker)│       │   (AJV Schema Validation)     │      │
│  └──────────────────┘       └───────────────────────────────┘      │
│                                        │                              │
│                                        ↓                              │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │              EVENT HANDLERS                                  │   │
│  │  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐      │   │
│  │  │ importance.  │  │ agent.       │  │ circle.      │      │   │
│  │  │ submitted    │  │ report       │  │ return       │      │   │
│  │  └──────────────┘  └──────────────┘  └──────────────┘      │   │
│  │  ┌──────────────┐                                           │   │
│  │  │ human.       │                                           │   │
│  │  │ response     │                                           │   │
│  │  └──────────────┘                                           │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                        │                              │
│                                        ↓                              │
│  ┌─────────────────────────────────────────────────────────────┐   │
│  │         RELATIONAL CHECK-BACK PROTOCOL                       │   │
│  │  ┌──────────────────────────────────────────────────────┐   │   │
│  │  │ 1. Quadrant Balance Check (Integrity)                │   │   │
│  │  │ 2. Circle Depth Check (Recursion)                    │   │   │
│  │  │ 3. Gating Condition Check (Permission/Resources)     │   │   │
│  │  │ 4. Trajectory History Check (Continuity)             │   │   │
│  │  └──────────────────────────────────────────────────────┘   │   │
│  └─────────────────────────────────────────────────────────────┘   │
│                                        │                              │
│                       ┌────────────────┼────────────────┐            │
│                       │                │                │            │
│                       ↓                ↓                ↓            │
│  ┌──────────────┐  ┌─────────────┐  ┌──────────────────────────┐  │
│  │ Ceremony     │  │  Human      │  │  Ontology Core           │  │
│  │ State        │  │  Gating     │  │  (Ava-Presence Graph)    │  │
│  │ Persistence  │  │  Logic      │  │                          │  │
│  │ (Redis)      │  │             │  │  User ─[home]→ Ava       │  │
│  │              │  │  Pause &    │  │  User ─[voice]→ Ava      │  │
│  │ - Quadrants  │  │  Resume     │  │  User ─[ceremonial]→ Ava │  │
│  │ - Depth      │  │  Flows      │  │                          │  │
│  │ - Trajectory │  │             │  │                          │  │
│  └──────────────┘  └─────────────┘  └──────────────────────────┘  │
│                                                                       │
└─────────────────────────────────────────────────────────────────────┘
```

### Structural Dynamics

**Current Reality → Desired Outcome Tension**:
- **Current**: Distributed AI agents operating without ceremonial awareness or relational accountability
- **Tension**: Need for agents to honor parent-child relationships, maintain protocol integrity, and know when to request human wisdom
- **Desired**: Agents that naturally advance through ceremony-aware state transitions, pausing gracefully when structural conditions require human intervention

---

## Core Components

### 1. Redis Worker & Message Router
**Purpose**: Subscribe to Agent-to-Agent (A2A) broker queue and dispatch validated events

**See**: `01-redis-worker.spec.md`

**Key Capabilities**:
- Blocking queue consumer (`BRPOP` pattern)
- AJV schema validation against `importance-unit-schema.json`
- Event type routing to specialized handlers
- Graceful error handling and reconnection logic

### 2. Event Handlers
**Purpose**: Process specific A2A event types with domain-specific logic

**See**: `02-event-handlers.spec.md`

**Event Types**:
- `importance.submitted` - Priority scores from agents
- `agent.report` - Health check and status updates
- `circle.return` - Completion of recursive evaluation loop
- `human.response` - Manual override or guidance from human operator

### 3. Relational Check-Back Protocol
**Purpose**: Execute four-spec checks ensuring ceremonial integrity

**See**: `03-check-back-protocol.spec.md`

**Four Spec Checks**:
1. **Quadrant Balance** (Integrity): Avg score across Intent/Method/Outcome/Relationship ≥ 0.6
2. **Circle Depth** (Recursion): Minimum recursion level met (≥ 1)
3. **Gating Conditions** (Permission): Validation, Authorization, Resources all satisfied
4. **Trajectory History** (Continuity): Non-empty trajectory log exists

**Recommendations**:
- `PROCEED` - All checks pass, continue autonomously
- `RE_LOOP` - Insufficient depth or scores, trigger recursive inquiry
- `HALT` - Critical condition met, request human intervention

### 4. Ceremony State Management
**Purpose**: Track inquiry lifecycle through persistent state object

**See**: `04-ceremony-state.spec.md`

**State Structure**:
```typescript
interface CeremonyState {
  inquiryId: string;
  status: 'ACTIVE' | 'PENDING_HUMAN' | 'COMPLETED' | 'ABORTED';
  quadrants: {
    Intent: number;      // 0-1 score
    Method: number;
    Outcome: number;
    Relationship: number;
  };
  circleDepth: number;
  gating: {
    isValidated: boolean;
    isAuthorized: boolean;
    isResourced: boolean;
    tier: 'Observe' | 'Orient' | 'Decide' | 'Act';
  };
  trajectory: Array<{
    timestamp: string;
    action: string;
    outcome: string;
  }>;
  humanRequest?: {
    reason: string;
    options: string[];
    timestamp: string;
  };
}
```

**Storage**: Redis with 24-hour TTL (`ceremony:state:{inquiryId}`)

### 5. Human Intervention Gating
**Purpose**: Detect trigger conditions requiring human wisdom and implement pause/resume flows

**See**: `05-human-gating.spec.md`

**Trigger Conditions**:
1. **Low Integrity Score**: Quadrant average < 0.65
2. **Act Tier Unauthorized**: Attempt to execute "Act" tier operation without authorization
3. **Max Circle Depth**: Recursion depth ≥ 5 (infinite loop prevention)
4. **New Thread Detection**: First event in a new inquiry thread (circleDepth === 0)

**Pause Mechanism**:
- Set `status = 'PENDING_HUMAN'`
- Emit `human.needed` message to `miadi:human:inbox` queue
- Include context summary, current quadrant scores, and action options

**Resume Flow**:
- Human responds via `human.response` event
- Decision logged to trajectory
- State updated based on action: `OVERRIDE_PROCEED`, `RE_LOOP`, or `ABORT`

### 6. Ontology Integration
**Purpose**: Establish agent presence in knowledge graph through relational edges

**See**: `06-ontology-integration.spec.md`

**Node Creation**:
- `ava-presence:{userId}` node with metadata
- Type: `'presence'`
- Label: `'Ava-thread'`

**Edge Types** (User → Ava-Presence):
- `home` - Primary operational locus
- `voice` - Communication/expressive link
- `ceremonial-presence` - State-tracking ritualistic connection

**Storage**: Redis (`miadi:ontology:nodes`, `miadi:ontology:edges:{userId}`)

---

## User Flows (Creative Advancement Scenarios)

### Scenario 1: Autonomous Inquiry Processing
**Desired Outcome**: Agent inquiry advances through protocol checks without human intervention

**Current Reality**: Agent submits `circle.return` event with healthy quadrant scores

**Natural Progression**:
1. Fire Keeper receives event, validates schema
2. Retrieves/initializes Ceremony State from Redis
3. Increments circle depth, updates quadrant scores
4. Executes Relational Check-Back Protocol
5. All four checks pass → Recommendation: `PROCEED`
6. State marked `COMPLETED`, no human intervention needed

**Achieved Outcome**: Inquiry completes ceremonially, maintaining relational integrity

**Supporting Features**: Schema validation, state persistence, protocol evaluation

### Scenario 2: Low Integrity Gating
**Desired Outcome**: Human receives timely intervention request when agent inquiry lacks integrity

**Current Reality**: Agent submits `circle.return` with quadrant average = 0.3

**Natural Progression**:
1. Fire Keeper processes event, updates Ceremony State
2. Protocol evaluation detects avg score < 0.65
3. `needsHuman = true`, reason: "Low integrity score"
4. State set to `PENDING_HUMAN`, humanRequest created
5. `human.needed` message emitted with context and options
6. Agent processing pauses until `human.response` received

**Achieved Outcome**: Human loop engaged gracefully at structural tension point

**Supporting Features**: Threshold detection, pause mechanism, context packaging

### Scenario 3: Recursive Loop Prevention
**Desired Outcome**: System prevents infinite recursion through max depth gating

**Current Reality**: Inquiry has looped 5 times without resolution

**Natural Progression**:
1. Fire Keeper increments circleDepth to 5
2. Protocol evaluation detects depth ≥ 5
3. Trigger condition met → `needsHuman = true`
4. Human receives notification: "Maximum circle depth reached"
5. Human reviews trajectory history, decides to `ABORT` or `OVERRIDE_PROCEED`
6. State updated based on human decision

**Achieved Outcome**: Structural safety valve prevents resource exhaustion

**Supporting Features**: Depth tracking, trajectory logging, human override capability

### Scenario 4: New Thread Ontology Initialization
**Desired Outcome**: Agent presence established in knowledge graph when new inquiry thread begins

**Current Reality**: First `circle.return` event received for inquiry (depth = 0)

**Natural Progression**:
1. Fire Keeper detects circleDepth === 0 (new thread)
2. Extracts userId from payload
3. Calls OntologyManager to initialize Ava-Presence node
4. Creates node `ava-presence:{userId}` with metadata
5. Establishes three edges: `home`, `voice`, `ceremonial-presence`
6. Persists to Redis ontology structures
7. Continues with standard protocol evaluation

**Achieved Outcome**: Agent's ceremonial presence anchored in relational graph

**Supporting Features**: Ontology manager, triple-edge linking, automatic provisioning

---

## Data Models

### Importance Unit Schema
```json
{
  "type": "object",
  "properties": {
    "id": { "type": "string" },
    "type": { 
      "enum": ["importance.submitted", "agent.report", "circle.return", "human.response"] 
    },
    "origin": { "type": "string" },
    "payload": { "type": "object" },
    "timestamp": { "type": "string", "format": "date-time" }
  },
  "required": ["id", "type", "payload", "timestamp"]
}
```

### Check-Back Result
```typescript
interface CheckBackResult {
  passed: boolean;
  recommendation: 'PROCEED' | 'RE_LOOP' | 'HALT';
  failures: string[];
  needsHuman: boolean;
  reason?: string;
}
```

**See**: `01-types.spec.md` for complete type definitions

---

## Integration Points

### Redis Queues
- **Input**: `miadi:a2a:broker` (Agent-to-Agent messages)
- **Output**: `miadi:human:inbox` (Human intervention requests)

### Redis Keys
- **Ceremony State**: `ceremony:state:{inquiryId}` (24h TTL)
- **Ontology Nodes**: `miadi:ontology:nodes` (Hash)
- **Ontology Edges**: `miadi:ontology:edges:{userId}` (List)

### External Systems
- **Event Sources**: GitHub agents, Langfuse agents, Walking workflow agents
- **Human Interface**: Notification UI consuming `miadi:human:inbox`
- **Ontology Consumers**: Knowledge graph visualization, session context retrieval

---

## Implementation Guidelines

### Structural Tension Principles
1. **Ceremony as Operational Constraint**: K'é protocol (parent-child acknowledgment) is enforced through state tracking and ontology relationships
2. **Graceful Degradation**: One universe's failure (e.g., trace creation) doesn't cascade to others (ceremony, narrative)
3. **Three-Universe Simultaneity**: Each event processes through Engineer (deterministic logic), Ceremony (relational protocol), Story (narrative continuity)
4. **Schema Precision Enforces Alignment**: AJV validation ensures structural integrity before business logic executes

### Advancing Patterns (Not Oscillating)
- **Forward Resolution**: Protocol recommendations always advance state (`PROCEED`, `RE_LOOP`, `HALT`) - never circular dependency
- **Natural Gating**: Trigger conditions represent genuine structural tension points requiring new information (human wisdom)
- **Trajectory as Compass**: History tracking enables learning and pattern recognition across inquiry lifecycles

### Quality Criteria
- ✅ **Creating Focus**: Agents creating relational integrity, not eliminating problems
- ✅ **Structural Dynamics**: Natural progression through ceremony states
- ✅ **Advancing Patterns**: Each protocol check moves toward resolution
- ✅ **Desired Outcomes**: Clear gating thresholds enable autonomous operation
- ✅ **Natural Progression**: Human intervention emerges from structure, not forced

---

## Testing & Verification

### Verification Script
A test script should orchestrate:
1. Start Fire Keeper Agent
2. Inject `circle.return` message with low quadrant scores (< 0.65)
3. Monitor `miadi:human:inbox` for `human.needed` event
4. Verify Ceremony State status = `PENDING_HUMAN`
5. Confirm system pauses (stop condition reached)

**Expected Output**:
```
✅ Success: Received human.needed event
[Verification] Reason: Low integrity score (< 0.65)
[Verification] Options: OVERRIDE_PROCEED, RE_LOOP, ABORT
[Verification] State Status: PENDING_HUMAN
```

**See**: `07-verification.spec.md` for detailed test scenarios

---

## Future Enhancements

### Phase 2: Multi-Agent Conversations
- Fire Keeper mediates between multiple agents in same inquiry
- Cross-agent quadrant scoring aggregation
- Collective ceremony state tracking

### Phase 3: Predictive Gating
- Machine learning on trajectory patterns
- Proactive `human.needed` before critical thresholds
- Adaptive circle depth limits based on inquiry type

### Phase 4: Ontology Intelligence
- Graph query interface for agent presence relationships
- Temporal edge tracking (relationship evolution)
- Cross-user ceremonial lineage visualization

---

## References

### Related Specifications
- `importance-unit-schema.json` - Message payload validation contract
- `NCP Schema` (Narrative Context Protocol) - Story Engine universe integration
- `K'é Protocol Documentation` - Indigenous relational accountability framework

### Implementation Patterns
- **Worker Pattern**: Redis blocking queue consumer
- **State Machine**: Ceremony status transitions
- **Strategy Pattern**: Protocol check implementations
- **Observer Pattern**: Event handler dispatch

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2  
**Specification Status**: Complete - Ready for Implementation
