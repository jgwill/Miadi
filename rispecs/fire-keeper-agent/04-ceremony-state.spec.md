# Fire Keeper Agent - Ceremony State Management

**Document ID**: fire-keeper-ceremony-state-spec-v1.0  
**Component**: State Persistence & Lifecycle  
**Status**: Specification Ready  
**Parent**: `00-fire-keeper-agent-master.spec.md`

---

## Purpose

Manage the persistent state object tracking each inquiry's progression through the Relational Check-Back Protocol, enabling cross-session continuity and audit trail creation.

---

## Desired Outcome

A reliable, Redis-backed state management system that enables Fire Keeper Agent to track inquiry lifecycles across multiple events while maintaining ceremonial integrity and history.

---

## State Lifecycle

```
┌──────────────┐
│  INITIAL     │ (State doesn't exist yet)
└──────┬───────┘
       │ First event received (circleDepth=0)
       ↓
┌──────────────┐
│   ACTIVE     │ (Processing autonomously)
└──────┬───────┘
       │ Gating trigger detected
       ↓
┌──────────────┐
│PENDING_HUMAN │ (Paused for intervention)
└──────┬───────┘
       │ Human response received
       ├──→ OVERRIDE_PROCEED → ACTIVE
       ├──→ RE_LOOP → ACTIVE
       └──→ ABORT → ABORTED
       
┌──────────────┐
│  COMPLETED   │ (Protocol checks passed)
└──────────────┘

┌──────────────┐
│   ABORTED    │ (Human stopped inquiry)
└──────────────┘
```

---

## CeremonyState Interface

**Complete Structure** (from `01-types.spec.md`):

```typescript
interface CeremonyState {
  inquiryId: string;
  status: 'ACTIVE' | 'PENDING_HUMAN' | 'COMPLETED' | 'ABORTED';
  quadrants: {
    Intent: number;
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
    metadata?: Record<string, any>;
  }>;
  humanRequest?: {
    reason: string;
    options: string[];
    timestamp: string;
  };
}
```

---

## Redis Storage Pattern

### Key Structure

```
ceremony:state:{inquiryId}
```

**Example**: `ceremony:state:inquiry-abc-123`

### Storage Format

- **Type**: String (JSON serialized)
- **TTL**: 24 hours (86400 seconds)
- **Encoding**: UTF-8

### Why 24-Hour TTL?

- Inquiries are ephemeral by nature; long-term history stored elsewhere (Walkmemory™)
- Prevents Redis memory bloat from abandoned inquiries
- Forces explicit archival for important ceremonies

---

## State Operations

### getCeremonyState()

**Purpose**: Retrieve existing state or create initial state

```typescript
private async getCeremonyState(id: string): Promise<CeremonyState> {
  const key = `ceremony:state:${id}`;
  const raw = await this.redis.get(key);
  
  if (raw) {
    return JSON.parse(raw);
  }
  
  // Default initial state
  return {
    inquiryId: id,
    status: 'ACTIVE',
    quadrants: { 
      Intent: 0, 
      Method: 0, 
      Outcome: 0, 
      Relationship: 0 
    },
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

**Idempotent**: Safe to call multiple times; creates state only if missing

---

### saveCeremonyState()

**Purpose**: Persist updated state back to Redis

```typescript
private async saveCeremonyState(state: CeremonyState): Promise<void> {
  const key = `ceremony:state:${state.inquiryId}`;
  const serialized = JSON.stringify(state);
  
  // Set with 24-hour TTL
  await this.redis.set(key, serialized, 'EX', 86400);
  
  console.log(`[State] Saved ${state.inquiryId} (status: ${state.status})`);
}
```

**Atomicity**: Single Redis command ensures consistency

---

### updateQuadrants()

**Purpose**: Merge new quadrant scores into existing state

```typescript
private updateQuadrants(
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

**Immutable**: Returns new state object rather than mutating

---

### incrementCircleDepth()

**Purpose**: Track recursion depth and log to trajectory

```typescript
private incrementCircleDepth(state: CeremonyState): CeremonyState {
  return {
    ...state,
    circleDepth: state.circleDepth + 1,
    trajectory: [
      ...state.trajectory,
      {
        timestamp: new Date().toISOString(),
        action: 'CIRCLE_INCREMENT',
        outcome: `Depth now ${state.circleDepth + 1}`
      }
    ]
  };
}
```

---

### markPendingHuman()

**Purpose**: Transition to PENDING_HUMAN status with reason

```typescript
private markPendingHuman(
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
    },
    trajectory: [
      ...state.trajectory,
      {
        timestamp: new Date().toISOString(),
        action: 'HUMAN_INTERVENTION_REQUESTED',
        outcome: reason
      }
    ]
  };
}
```

---

### clearHumanRequest()

**Purpose**: Remove humanRequest after human response processed

```typescript
private clearHumanRequest(state: CeremonyState): CeremonyState {
  const { humanRequest, ...stateWithoutRequest } = state;
  return stateWithoutRequest;
}
```

---

## Trajectory Management

### Trajectory Entry Structure

```typescript
{
  timestamp: string;       // ISO 8601 format
  action: string;          // What happened
  outcome: string;         // Result of action
  metadata?: object;       // Optional context
}
```

### Common Action Types

| Action | When | Outcome Example |
|--------|------|-----------------|
| `CIRCLE_RETURN` | Event received | "Evaluating metrics" |
| `QUADRANT_UPDATE` | Scores changed | "Scores updated" |
| `CIRCLE_INCREMENT` | Depth increased | "Depth now 3" |
| `HUMAN_INTERVENTION_REQUESTED` | Gating triggered | "Low integrity score" |
| `HUMAN_RESPONSE` | Human acted | "Override approved" |
| `PROTOCOL_EVALUATION` | Check-Back ran | "PROCEED recommendation" |
| `RE_LOOP_DISPATCHED` | Re-queued | "Instruction: Deepen inquiry" |
| `STATE_COMPLETED` | Final state | "Inquiry concluded" |

### Trajectory Query Helpers

```typescript
// Get last N trajectory entries
function getRecentTrajectory(state: CeremonyState, n: number) {
  return state.trajectory.slice(-n);
}

// Find trajectory entries by action type
function findTrajectoryByAction(state: CeremonyState, action: string) {
  return state.trajectory.filter(entry => entry.action === action);
}

// Check if human has intervened before
function hasHumanIntervened(state: CeremonyState): boolean {
  return state.trajectory.some(e => e.action === 'HUMAN_RESPONSE');
}
```

---

## Gating Conditions Management

### Default Gating State

```typescript
{
  isValidated: false,      // Must be explicitly set true
  isAuthorized: false,     // Requires permission grant
  isResourced: false,      // Requires resource check
  tier: 'Observe'          // Default to safest tier
}
```

### Updating Gating Flags

```typescript
private updateGating(
  state: CeremonyState,
  updates: Partial<CeremonyState['gating']>
): CeremonyState {
  return {
    ...state,
    gating: { ...state.gating, ...updates },
    trajectory: [
      ...state.trajectory,
      {
        timestamp: new Date().toISOString(),
        action: 'GATING_UPDATE',
        outcome: 'Conditions updated',
        metadata: updates
      }
    ]
  };
}
```

### Tier Progression

```
Observe → Orient → Decide → Act
(lowest permission) → (highest permission)
```

**Usage Example**:
```typescript
// Promote to Orient tier after validation
state = updateGating(state, { 
  isValidated: true, 
  tier: 'Orient' 
});

// Require authorization before Act tier
if (state.gating.tier === 'Act' && !state.gating.isAuthorized) {
  // Trigger human intervention
}
```

---

## Integration with Event Handlers

### Example: handleCircleReturn

```typescript
private async handleCircleReturn(data: any) {
  const inquiryId = data.id;
  const userId = data.payload.userId || 'default-user';
  
  // 1. Get or create state
  let state = await this.getCeremonyState(inquiryId);
  
  // 2. Check for new thread (ontology hook)
  if (state.circleDepth === 0) {
    console.log(`[State] New thread: ${inquiryId}`);
    await this.ontology.initializeAvaPresence(userId);
  }
  
  // 3. Update state from payload
  state = this.incrementCircleDepth(state);
  state = this.updateQuadrants(state, data.payload.quadrants || {});
  
  // 4. Execute protocol
  const decision = RelationalCheckBack.evaluate(state);
  
  // 5. Act on recommendation
  if (decision.recommendation === 'RE_LOOP') {
    await this.dispatchReLoop(inquiryId);
    state.trajectory.push({
      timestamp: new Date().toISOString(),
      action: 'RE_LOOP_DISPATCHED',
      outcome: 'Instruction: Deepen inquiry'
    });
  } else if (decision.needsHuman) {
    state = this.markPendingHuman(state, decision.reason!);
    await this.requestHumanIntervention(state, decision.reason!);
  } else if (decision.recommendation === 'PROCEED') {
    state.status = 'COMPLETED';
    state.trajectory.push({
      timestamp: new Date().toISOString(),
      action: 'STATE_COMPLETED',
      outcome: 'Protocol checks passed'
    });
  }
  
  // 6. Save updated state
  await this.saveCeremonyState(state);
}
```

---

## Example: handleHumanResponse

```typescript
private async handleHumanResponse(data: any) {
  const inquiryId = data.id;
  const action = data.payload.action;
  
  // 1. Retrieve state
  let state = await this.getCeremonyState(inquiryId);
  
  // 2. Verify state is PENDING_HUMAN
  if (state.status !== 'PENDING_HUMAN') {
    console.warn(`[State] Unexpected human response for ${inquiryId} (status: ${state.status})`);
    return;
  }
  
  // 3. Log human decision to trajectory
  state.trajectory.push({
    timestamp: new Date().toISOString(),
    action: 'HUMAN_RESPONSE',
    outcome: `Action: ${action}`,
    metadata: { notes: data.payload.notes }
  });
  
  // 4. Act on human decision
  switch (action) {
    case 'OVERRIDE_PROCEED':
      state.status = 'ACTIVE';
      state = this.clearHumanRequest(state);
      await this.dispatchTask(inquiryId, 'PROCEED_AFTER_OVERRIDE');
      break;
      
    case 'RE_LOOP':
      state.status = 'ACTIVE';
      state = this.clearHumanRequest(state);
      await this.dispatchReLoop(inquiryId);
      break;
      
    case 'ABORT':
      state.status = 'ABORTED';
      state = this.clearHumanRequest(state);
      break;
  }
  
  // 5. Save updated state
  await this.saveCeremonyState(state);
  
  console.log(`[State] Human decision processed: ${inquiryId} → ${state.status}`);
}
```

---

## State Serialization

### JSON Serialization

**Format**: Standard JSON with ISO 8601 timestamps

```json
{
  "inquiryId": "inquiry-abc-123",
  "status": "PENDING_HUMAN",
  "quadrants": {
    "Intent": 0.3,
    "Method": 0.3,
    "Outcome": 0.3,
    "Relationship": 0.3
  },
  "circleDepth": 1,
  "gating": {
    "isValidated": true,
    "isAuthorized": false,
    "isResourced": true,
    "tier": "Orient"
  },
  "trajectory": [
    {
      "timestamp": "2025-02-18T20:30:00.000Z",
      "action": "CIRCLE_RETURN",
      "outcome": "Evaluating metrics"
    },
    {
      "timestamp": "2025-02-18T20:30:01.000Z",
      "action": "HUMAN_INTERVENTION_REQUESTED",
      "outcome": "Low integrity score (< 0.65)"
    }
  ],
  "humanRequest": {
    "reason": "Low integrity score (< 0.65)",
    "options": ["OVERRIDE_PROCEED", "RE_LOOP", "ABORT"],
    "timestamp": "2025-02-18T20:30:01.000Z"
  }
}
```

---

## Error Handling

### State Not Found
- **Behavior**: Create initial state transparently
- **Why**: First event for inquiry should auto-initialize

### Redis Connection Error
- **Behavior**: Log error, throw exception
- **Why**: Cannot proceed without state persistence

### Deserialization Error
- **Behavior**: Log error, create initial state
- **Why**: Corrupted state should not block processing

### TTL Expired
- **Behavior**: Create initial state (appears as new inquiry)
- **Why**: After 24h, treat as fresh inquiry

---

## Testing Scenarios

### Test 1: Initial State Creation
**Setup**: No state exists for inquiry ID  
**Expected**: Default state created with ACTIVE status, depth=0

### Test 2: State Persistence Across Events
**Setup**: First event creates state, second event retrieves  
**Expected**: Second event sees depth=1 from first event

### Test 3: Status Transitions
**Setup**: ACTIVE → PENDING_HUMAN → ACTIVE  
**Expected**: Status changes reflected, humanRequest added then removed

### Test 4: Trajectory Accumulation
**Setup**: 5 events processed sequentially  
**Expected**: Trajectory array has 10+ entries (2 per event)

### Test 5: TTL Expiration
**Setup**: Wait 25 hours after state creation  
**Expected**: State no longer exists, new event creates fresh state

---

## Performance Characteristics

- **Read Latency**: < 5ms (Redis GET)
- **Write Latency**: < 10ms (Redis SET with TTL)
- **Memory per State**: ~2-5 KB (depending on trajectory length)
- **Max Trajectory Size**: Recommend 100 entries before archival

---

## Future Enhancements

### Phase 2: State Archival
- Auto-archive to long-term storage (S3, Walkmemory™) after COMPLETED/ABORTED
- Keep last 7 days in Redis for quick access

### Phase 3: State Rehydration
- Restore archived state for analysis
- Resume aborted inquiries with full history

### Phase 4: Cross-Inquiry Correlation
- Link related inquiries via parent-child IDs
- Aggregate quadrant scores across inquiry families

---

## Related Specifications

- `00-fire-keeper-agent-master.spec.md` - System overview
- `01-types.spec.md` - CeremonyState interface
- `03-check-back-protocol.spec.md` - Protocol evaluation
- `05-human-gating.spec.md` - PENDING_HUMAN handling

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2
