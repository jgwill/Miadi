# Fire Keeper Agent - Type Definitions

**Document ID**: fire-keeper-types-spec-v1.0  
**Component**: Data Types & Interfaces  
**Status**: Specification Ready  
**Parent**: `00-fire-keeper-agent-master.spec.md`

---

## Purpose

Define all TypeScript interfaces, types, and enums that structure data flowing through the Fire Keeper Agent system, ensuring type safety and clear contracts between components.

---

## Core Types

### Quadrant

Represents the four dimensions of ceremonial evaluation from the Relational Check-Back Protocol.

```typescript
type Quadrant = 'Intent' | 'Method' | 'Outcome' | 'Relationship';
```

**Meaning**:
- **Intent**: Clarity and alignment of purpose
- **Method**: Appropriateness of approach
- **Outcome**: Quality of result
- **Relationship**: Relational integrity maintained

---

### CeremonyStatus

Represents the lifecycle state of an inquiry being tracked by the Fire Keeper.

```typescript
type CeremonyStatus = 'ACTIVE' | 'PENDING_HUMAN' | 'COMPLETED' | 'ABORTED';
```

**State Transitions**:
```
ACTIVE → PENDING_HUMAN (when gating condition triggers)
PENDING_HUMAN → ACTIVE (when human responds with OVERRIDE_PROCEED)
PENDING_HUMAN → ABORTED (when human responds with ABORT)
ACTIVE → COMPLETED (when protocol checks pass fully)
```

---

### OperationalTier

Represents the OODA loop tier determining permission requirements.

```typescript
type OperationalTier = 'Observe' | 'Orient' | 'Decide' | 'Act';
```

**Permission Escalation**:
- **Observe**: Read-only, minimal gating
- **Orient**: Analysis and pattern recognition
- **Decide**: Strategic choice points
- **Act**: Execution requiring authorization

---

## Core Interfaces

### CeremonyState

The complete state object tracking an inquiry's progression through the protocol.

```typescript
interface CeremonyState {
  // Identity
  inquiryId: string;                  // Unique identifier for this inquiry thread
  
  // Lifecycle Status
  status: CeremonyStatus;             // Current state in lifecycle
  
  // Quadrant Evaluation (0-1 normalized scores)
  quadrants: {
    Intent: number;
    Method: number;
    Outcome: number;
    Relationship: number;
  };
  
  // Recursion Tracking
  circleDepth: number;                // How many times inquiry has looped
  
  // Gating Conditions
  gating: {
    isValidated: boolean;             // Schema/data validation passed
    isAuthorized: boolean;            // Permission granted for operation
    isResourced: boolean;             // Required resources available
    tier: OperationalTier;            // Current OODA tier
  };
  
  // History Tracking
  trajectory: TrajectoryEntry[];      // Chronological log of state changes
  
  // Human Intervention (optional - only present when PENDING_HUMAN)
  humanRequest?: {
    reason: string;                   // Why human intervention needed
    options: string[];                // Available actions for human
    timestamp: string;                // When request was made (ISO 8601)
  };
}
```

**Storage Pattern**:
- **Redis Key**: `ceremony:state:{inquiryId}`
- **TTL**: 24 hours (86400 seconds)
- **Format**: JSON string

**Default Initial State**:
```typescript
{
  inquiryId: '<uuid>',
  status: 'ACTIVE',
  quadrants: { Intent: 0, Method: 0, Outcome: 0, Relationship: 0 },
  circleDepth: 0,
  gating: { 
    isValidated: false, 
    isAuthorized: false, 
    isResourced: false, 
    tier: 'Observe' 
  },
  trajectory: []
}
```

---

### TrajectoryEntry

Individual log entry tracking state transitions.

```typescript
interface TrajectoryEntry {
  timestamp: string;                  // ISO 8601 datetime
  action: string;                     // What action occurred
  outcome: string;                    // Result of action
  metadata?: Record<string, any>;    // Optional contextual data
}
```

**Example Entries**:
```typescript
{
  timestamp: '2025-02-18T20:30:00.000Z',
  action: 'CIRCLE_RETURN',
  outcome: 'Quadrants updated',
  metadata: { avgScore: 0.75 }
}

{
  timestamp: '2025-02-18T20:31:00.000Z',
  action: 'HUMAN_INTERVENTION',
  outcome: 'Paused for review',
  metadata: { reason: 'Low integrity score' }
}
```

---

### CheckBackResult

Output from Relational Check-Back Protocol evaluation.

```typescript
interface CheckBackResult {
  // Overall Assessment
  passed: boolean;                    // All four checks passed?
  
  // Recommended Action
  recommendation: 'PROCEED' | 'RE_LOOP' | 'HALT';
  
  // Diagnostic Information
  failures: string[];                 // List of failed check descriptions
  
  // Human Intervention Signal
  needsHuman: boolean;                // Gating condition triggered?
  reason?: string;                    // Why human intervention needed (if applicable)
}
```

**Recommendation Logic**:
- `PROCEED`: All checks pass, no gating triggers → continue autonomously
- `RE_LOOP`: Insufficient scores/depth → send back for more detail
- `HALT`: Critical condition or gating trigger → pause for human

---

## Message Types

### ImportanceUnit

Base message structure for A2A queue events (from `importance-unit-schema.json`).

```typescript
interface ImportanceUnit {
  id: string;                         // Unique message ID
  type: EventType;                    // Event type discriminator
  origin: string;                     // Source agent/system
  payload: EventPayload;              // Type-specific payload
  timestamp: string;                  // ISO 8601 datetime
}
```

---

### EventType

Discriminated union of supported event types.

```typescript
type EventType = 
  | 'importance.submitted' 
  | 'agent.report' 
  | 'circle.return' 
  | 'human.response';
```

---

### EventPayload

Type-specific payload structures.

```typescript
// For 'circle.return' events
interface CircleReturnPayload {
  userId: string;                     // User context
  quadrants: {
    Intent?: number;
    Method?: number;
    Outcome?: number;
    Relationship?: number;
  };
  metadata?: Record<string, any>;
}

// For 'human.response' events
interface HumanResponsePayload {
  action: 'OVERRIDE_PROCEED' | 'RE_LOOP' | 'ABORT';
  notes?: string;                     // Optional human commentary
}

// For 'importance.submitted' events
interface ImportanceSubmittedPayload {
  scores: Record<string, number>;
  instruction?: string;
}

// For 'agent.report' events
interface AgentReportPayload {
  status: 'healthy' | 'degraded' | 'error';
  metrics?: Record<string, number>;
}
```

---

## Ontology Types

### OntologyNode

Represents a node in the knowledge graph.

```typescript
interface OntologyNode {
  id: string;                         // Unique node identifier
  type: 'user' | 'presence' | 'thread';
  metadata: {
    initializedAt?: string;           // ISO 8601 datetime
    label?: string;                   // Human-readable label
    [key: string]: any;               // Extensible metadata
  };
}
```

**Example**:
```typescript
{
  id: 'ava-presence:user-123',
  type: 'presence',
  metadata: {
    initializedAt: '2025-02-18T20:30:00.000Z',
    label: 'Ava-thread'
  }
}
```

---

### OntologyEdge

Represents a relationship between nodes.

```typescript
interface OntologyEdge {
  from: string;                       // Source node ID
  to: string;                         // Target node ID
  relation: RelationType;             // Relationship type
  timestamp: string;                  // ISO 8601 datetime
}
```

---

### RelationType

Edge relationship types for Ava-Presence linkage.

```typescript
type RelationType = 'home' | 'voice' | 'ceremonial-presence';
```

**Meanings**:
- **home**: Primary operational locus (where agent "lives")
- **voice**: Communication/expressive channel
- **ceremonial-presence**: Ritualistic state-tracking connection

---

## Validation Schemas

### JSON Schema (for AJV Validation)

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "Importance Unit Schema",
  "type": "object",
  "properties": {
    "id": { 
      "type": "string",
      "minLength": 1
    },
    "type": { 
      "enum": [
        "importance.submitted", 
        "agent.report", 
        "circle.return", 
        "human.response"
      ] 
    },
    "origin": { 
      "type": "string",
      "minLength": 1
    },
    "payload": { 
      "type": "object"
    },
    "timestamp": { 
      "type": "string", 
      "format": "date-time" 
    }
  },
  "required": ["id", "type", "payload", "timestamp"]
}
```

**Usage**:
```typescript
import Ajv from 'ajv';
import addFormats from 'ajv-formats';
import * as importanceSchema from './importance-unit-schema.json';

const ajv = new Ajv();
addFormats(ajv);
const validate = ajv.compile(importanceSchema);

// Validate incoming message
if (!validate(message)) {
  console.error('Validation failed:', validate.errors);
}
```

---

## Type Guards

Utility functions for runtime type checking.

```typescript
// Check if state needs human intervention
function isPendingHuman(state: CeremonyState): state is CeremonyState & { 
  humanRequest: NonNullable<CeremonyState['humanRequest']> 
} {
  return state.status === 'PENDING_HUMAN' && state.humanRequest !== undefined;
}

// Check if event is circle.return
function isCircleReturn(event: ImportanceUnit): event is ImportanceUnit & { 
  type: 'circle.return';
  payload: CircleReturnPayload;
} {
  return event.type === 'circle.return';
}

// Check if gating condition requires authorization
function requiresAuthorization(tier: OperationalTier): boolean {
  return tier === 'Act';
}
```

---

## Constants

```typescript
// Thresholds
const QUADRANT_INTEGRITY_THRESHOLD = 0.6;       // Minimum avg for pass
const GATING_INTEGRITY_THRESHOLD = 0.65;        // Triggers human intervention
const MAX_CIRCLE_DEPTH = 5;                     // Recursion limit

// Redis Keys
const REDIS_KEYS = {
  A2A_BROKER: 'miadi:a2a:broker',
  HUMAN_INBOX: 'miadi:human:inbox',
  CEREMONY_STATE: (id: string) => `ceremony:state:${id}`,
  ONTOLOGY_NODES: 'miadi:ontology:nodes',
  ONTOLOGY_EDGES: (userId: string) => `miadi:ontology:edges:${userId}`,
} as const;

// TTLs (in seconds)
const TTL = {
  CEREMONY_STATE: 86400,              // 24 hours
} as const;
```

---

## Usage Examples

### Creating Initial State

```typescript
function createInitialState(inquiryId: string): CeremonyState {
  return {
    inquiryId,
    status: 'ACTIVE',
    quadrants: { Intent: 0, Method: 0, Outcome: 0, Relationship: 0 },
    circleDepth: 0,
    gating: { 
      isValidated: false, 
      isAuthorized: false, 
      isResourced: false, 
      tier: 'Observe' 
    },
    trajectory: []
  };
}
```

### Updating Quadrants

```typescript
function updateQuadrants(
  state: CeremonyState, 
  newScores: Partial<Record<Quadrant, number>>
): CeremonyState {
  return {
    ...state,
    quadrants: { ...state.quadrants, ...newScores },
    trajectory: [
      ...state.trajectory,
      {
        timestamp: new Date().toISOString(),
        action: 'QUADRANT_UPDATE',
        outcome: 'Scores updated',
        metadata: { newScores }
      }
    ]
  };
}
```

### Adding Human Request

```typescript
function addHumanRequest(
  state: CeremonyState,
  reason: string
): CeremonyState {
  return {
    ...state,
    status: 'PENDING_HUMAN',
    humanRequest: {
      reason,
      options: ['OVERRIDE_PROCEED', 'RE_LOOP', 'ABORT'],
      timestamp: new Date().toISOString()
    }
  };
}
```

---

## Related Specifications

- `00-fire-keeper-agent-master.spec.md` - System overview
- `03-check-back-protocol.spec.md` - CheckBackResult usage
- `04-ceremony-state.spec.md` - CeremonyState lifecycle
- `06-ontology-integration.spec.md` - Ontology types usage

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2
