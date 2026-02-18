# Fire Keeper Agent - Human Intervention Gating

**Document ID**: fire-keeper-human-gating-spec-v1.0  
**Component**: Human Loop Integration  
**Status**: Specification Ready  
**Parent**: `00-fire-keeper-agent-master.spec.md`

---

## Purpose

Implement the graceful pause/resume mechanism that enables human operators to intervene when AI agent inquiries reach structural tension points requiring wisdom beyond autonomous capability.

---

## Desired Outcome

A seamless handoff system where agents recognize their limitations, package context meaningfully for humans, and resume processing based on human guidance - creating genuine human-AI collaboration rather than forced automation.

---

## Gating Trigger Conditions

### Trigger 1: Low Integrity Score

**Threshold**: Average quadrant score < 0.65

**Detection Logic**:
```typescript
const avgScore = (Intent + Method + Outcome + Relationship) / 4;
if (avgScore < 0.65) {
  needsHuman = true;
  reason = 'Low integrity score (< 0.65)';
}
```

**What It Means**: Fundamental uncertainty across ceremonial dimensions

**Example Scenarios**:
- Agent unclear about intent: `Intent: 0.4`
- Relationship integrity compromised: `Relationship: 0.2`
- Multiple low scores indicating systemic confusion

**Human Context Needed**: 
- "What is the true intent here?"
- "How should we approach this relationally?"
- "Is the outcome we're pursuing the right one?"

---

### Trigger 2: Act Tier Unauthorized

**Condition**: `tier === 'Act' && !isAuthorized`

**Detection Logic**:
```typescript
if (state.gating.tier === 'Act' && !state.gating.isAuthorized) {
  needsHuman = true;
  reason = 'Unauthorized Act-tier attempt';
}
```

**What It Means**: Agent attempting execution without explicit permission

**OODA Loop Context**:
- **Observe** (tier 0): Read-only, minimal risk
- **Orient** (tier 1): Analysis, safe exploration
- **Decide** (tier 2): Strategic choice point
- **Act** (tier 3): Execution, requires authorization ✋

**Example Scenarios**:
- Modifying production database
- Committing code changes
- Sending external communications
- Allocating resources

**Human Context Needed**:
- "Do we have permission to execute this action?"
- "Are the prerequisites verified?"
- "What are the risks if we proceed?"

---

### Trigger 3: Maximum Circle Depth

**Threshold**: `circleDepth >= 5`

**Detection Logic**:
```typescript
if (state.circleDepth >= 5) {
  needsHuman = true;
  reason = 'Maximum circle depth reached';
}
```

**What It Means**: Inquiry stuck in evaluation loop, not converging

**Recursion Progression**:
```
Depth 0: Initial event
Depth 1: First evaluation
Depth 2: RE_LOOP (deepen)
Depth 3: RE_LOOP (still insufficient)
Depth 4: RE_LOOP (third attempt)
Depth 5: HALT (max depth) ✋
```

**Example Scenarios**:
- Agent receiving contradictory feedback
- Quadrant scores oscillating, not improving
- Structural issue preventing resolution

**Human Context Needed**:
- "Review the trajectory - what's the pattern?"
- "Is this inquiry well-formed?"
- "Should we abort or reframe the question?"

---

### Trigger 4: New Thread Detection

**Condition**: `circleDepth === 0`

**Detection Logic**:
```typescript
if (state.circleDepth === 0) {
  // Not a HALT trigger, but ceremonial marker
  await this.ontology.initializeAvaPresence(userId);
}
```

**What It Means**: First event in new inquiry thread

**Why It's Different**: This doesn't trigger `human.needed`, but invokes ontology initialization

**Action**: Create Ava-Presence node in knowledge graph (see `06-ontology-integration.spec.md`)

---

## Pause Mechanism

### State Transition

```
ACTIVE → PENDING_HUMAN
```

**Implementation**:
```typescript
private async requestHumanIntervention(
  state: CeremonyState,
  reason: string
): Promise<void> {
  // 1. Update state status
  state.status = 'PENDING_HUMAN';
  
  // 2. Create humanRequest object
  state.humanRequest = {
    reason,
    options: ['OVERRIDE_PROCEED', 'RE_LOOP', 'ABORT'],
    timestamp: new Date().toISOString()
  };
  
  // 3. Log to trajectory
  state.trajectory.push({
    timestamp: new Date().toISOString(),
    action: 'HUMAN_INTERVENTION_REQUESTED',
    outcome: reason
  });
  
  // 4. Save state (pauses processing)
  await this.saveCeremonyState(state);
  
  // 5. Emit human.needed message
  const humanMessage = {
    type: 'human.needed',
    id: state.inquiryId,
    payload: {
      summary: `Gating Triggered: ${reason}`,
      context: {
        quadrants: state.quadrants,
        circleDepth: state.circleDepth,
        tier: state.gating.tier,
        trajectory: state.trajectory.slice(-5)  // Last 5 entries
      },
      options: state.humanRequest.options
    },
    timestamp: new Date().toISOString()
  };
  
  // 6. Emit to human inbox queue
  await this.redis.lpush('miadi:human:inbox', JSON.stringify(humanMessage));
  
  console.log(`[Gating] Paused ${state.inquiryId}. Awaiting human response.`);
}
```

---

## Human Context Packaging

### human.needed Message Structure

```typescript
{
  type: 'human.needed',
  id: string,                    // Inquiry ID
  payload: {
    summary: string,             // High-level reason
    context: {
      quadrants: object,         // Current scores
      circleDepth: number,       // How many loops
      tier: string,              // OODA tier
      trajectory: array          // Recent history (last 5)
    },
    options: string[]            // Available actions
  },
  timestamp: string              // ISO 8601
}
```

### Example Message

```json
{
  "type": "human.needed",
  "id": "inquiry-abc-123",
  "payload": {
    "summary": "Gating Triggered: Low integrity score (< 0.65)",
    "context": {
      "quadrants": {
        "Intent": 0.3,
        "Method": 0.3,
        "Outcome": 0.3,
        "Relationship": 0.3
      },
      "circleDepth": 1,
      "tier": "Orient",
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
      ]
    },
    "options": ["OVERRIDE_PROCEED", "RE_LOOP", "ABORT"]
  },
  "timestamp": "2025-02-18T20:30:01.000Z"
}
```

---

## Human Response Options

### Option 1: OVERRIDE_PROCEED

**Meaning**: "I understand the concern, but proceed anyway"

**Use Cases**:
- Human has context the agent lacks
- Risk acceptable in this specific situation
- Scores low due to novelty, not danger

**State Transition**: `PENDING_HUMAN → ACTIVE → COMPLETED`

**Action**: Resume processing, dispatch next task

---

### Option 2: RE_LOOP

**Meaning**: "Go back and gather more information"

**Use Cases**:
- Inquiry needs deeper investigation
- Missing critical context
- Scores can be improved with more data

**State Transition**: `PENDING_HUMAN → ACTIVE` (with new instruction)

**Action**: Emit `importance.submitted` event with human guidance

---

### Option 3: ABORT

**Meaning**: "Stop this inquiry, it's not well-formed"

**Use Cases**:
- Question itself is flawed
- Resources not available
- Timing inappropriate

**State Transition**: `PENDING_HUMAN → ABORTED`

**Action**: Mark state ABORTED, no further processing

---

## Resume Flow

### handleHumanResponse() Implementation

```typescript
private async handleHumanResponse(data: any) {
  const inquiryId = data.id;
  const action = data.payload.action;
  const notes = data.payload.notes;
  
  // 1. Retrieve state
  let state = await this.getCeremonyState(inquiryId);
  
  // 2. Verify status
  if (state.status !== 'PENDING_HUMAN') {
    console.warn(`[Human Response] Unexpected for ${inquiryId} (status: ${state.status})`);
    return;
  }
  
  // 3. Log human decision
  state.trajectory.push({
    timestamp: new Date().toISOString(),
    action: 'HUMAN_RESPONSE',
    outcome: `Decision: ${action}`,
    metadata: { notes }
  });
  
  // 4. Act on decision
  switch (action) {
    case 'OVERRIDE_PROCEED':
      state.status = 'ACTIVE';
      delete state.humanRequest;
      
      // Dispatch task to proceed
      await this.dispatchTask(inquiryId, 'PROCEED_AFTER_OVERRIDE');
      
      console.log(`[Human Response] ${inquiryId} → OVERRIDE_PROCEED`);
      break;
      
    case 'RE_LOOP':
      state.status = 'ACTIVE';
      delete state.humanRequest;
      
      // Dispatch with human instruction
      await this.dispatchReLoop(inquiryId, notes);
      
      console.log(`[Human Response] ${inquiryId} → RE_LOOP (instruction: ${notes})`);
      break;
      
    case 'ABORT':
      state.status = 'ABORTED';
      delete state.humanRequest;
      
      state.trajectory.push({
        timestamp: new Date().toISOString(),
        action: 'INQUIRY_ABORTED',
        outcome: 'Human decision',
        metadata: { notes }
      });
      
      console.log(`[Human Response] ${inquiryId} → ABORTED`);
      break;
      
    default:
      console.error(`[Human Response] Unknown action: ${action}`);
      return;
  }
  
  // 5. Save updated state
  await this.saveCeremonyState(state);
}
```

---

## Task Dispatch Helpers

### dispatchTask()

**Purpose**: Send task back to A2A broker after OVERRIDE_PROCEED

```typescript
private async dispatchTask(
  inquiryId: string,
  instruction: string
): Promise<void> {
  await this.redis.lpush('miadi:a2a:broker', JSON.stringify({
    type: 'importance.submitted',
    id: inquiryId,
    origin: 'fire-keeper',
    payload: { instruction },
    timestamp: new Date().toISOString()
  }));
}
```

---

### dispatchReLoop()

**Purpose**: Send task back with human-provided guidance

```typescript
private async dispatchReLoop(
  inquiryId: string,
  humanNotes?: string
): Promise<void> {
  const instruction = humanNotes || 'Deepen inquiry - insufficient quadrant scores';
  
  await this.redis.lpush('miadi:a2a:broker', JSON.stringify({
    type: 'importance.submitted',
    id: inquiryId,
    origin: 'fire-keeper',
    payload: { 
      instruction,
      guidance: 'human-directed'
    },
    timestamp: new Date().toISOString()
  }));
}
```

---

## Human Interface Queue

### Queue: miadi:human:inbox

**Pattern**: List (LPUSH for writes, BRPOP for UI consumption)

**Message Format**: JSON string of `human.needed` events

**Consumer**: Human operator UI (separate application)

**Retention**: Messages remain until explicitly consumed (no TTL)

---

## Notification UI (Conceptual)

**Purpose**: Display pending human interventions

**Features**:
- Real-time list of paused inquiries
- Context display (quadrants, trajectory, reason)
- Action buttons (Override, Re-Loop, Abort)
- Text input for human notes/guidance

**Example UI**:
```
┌──────────────────────────────────────────────────────────┐
│  HUMAN INTERVENTION REQUIRED                             │
├──────────────────────────────────────────────────────────┤
│  Inquiry: inquiry-abc-123                                │
│  Reason: Low integrity score (< 0.65)                    │
│                                                           │
│  Quadrants:                                              │
│    Intent: 30%    █████░░░░░░░░░░░░░░░░                 │
│    Method: 30%    █████░░░░░░░░░░░░░░░░                 │
│    Outcome: 30%   █████░░░░░░░░░░░░░░░░                 │
│    Relation: 30%  █████░░░░░░░░░░░░░░░░                 │
│                                                           │
│  Circle Depth: 1                                         │
│  Tier: Orient                                            │
│                                                           │
│  Recent Trajectory:                                      │
│    [20:30:00] CIRCLE_RETURN - Evaluating metrics         │
│    [20:30:01] HUMAN_INTERVENTION_REQUESTED - Low score   │
│                                                           │
│  [Override & Proceed]  [Send Back for More]  [Abort]    │
│                                                           │
│  Notes: ___________________________________________      │
└──────────────────────────────────────────────────────────┘
```

---

## Structural Tension Dynamics

### Current Reality → Desired Outcome

**Current**: Agent reaches limit of autonomous capability  
**Tension**: Need for decision beyond agent's wisdom  
**Resolution**: Human provides missing context, system resumes naturally

### Why This Enables Creating (Not Just Fixing)

Traditional approach: "Agent failed → human fixes problem"

Fire Keeper approach: "Agent recognizes limit → human adds wisdom → collaboration advances"

**Key Difference**: Human is **contributing to creation**, not merely **recovering from failure**

---

## Testing Scenarios

### Test 1: Low Integrity Trigger
**Setup**: Inject `circle.return` with avg score 0.3  
**Expected**: `human.needed` appears in inbox, state = PENDING_HUMAN

### Test 2: Override Proceed
**Setup**: Paused inquiry, human responds with OVERRIDE_PROCEED  
**Expected**: State → ACTIVE, new task dispatched, humanRequest cleared

### Test 3: Re-Loop with Notes
**Setup**: Paused inquiry, human responds with RE_LOOP + "Check data source"  
**Expected**: New task dispatched with human notes as instruction

### Test 4: Abort Inquiry
**Setup**: Paused inquiry, human responds with ABORT  
**Expected**: State → ABORTED, no further processing, reason logged

### Test 5: Max Depth Trigger
**Setup**: Inject 5th `circle.return` event  
**Expected**: `human.needed` with reason "Maximum circle depth reached"

### Test 6: Act Tier Unauthorized
**Setup**: State with tier=Act, isAuthorized=false  
**Expected**: `human.needed` with reason "Unauthorized Act-tier attempt"

---

## Error Handling

### Human Response for Non-Paused Inquiry
**Behavior**: Warn and ignore  
**Why**: Prevent accidental state corruption

### Malformed Human Response
**Behavior**: Log error, leave state unchanged  
**Why**: Invalid input shouldn't break inquiry

### Redis Connection Error During Pause
**Behavior**: Throw exception (critical failure)  
**Why**: Cannot pause safely without state persistence

---

## Quality Criteria

- ✅ **Graceful**: No abrupt failures, smooth transitions
- ✅ **Contextual**: Humans receive meaningful information
- ✅ **Actionable**: Clear options with understood outcomes
- ✅ **Resumable**: Processing continues naturally after human input
- ✅ **Auditable**: All decisions logged to trajectory

---

## Future Enhancements

### Phase 2: Notification Channels
- SMS/email alerts for critical interventions
- Slack/Discord integration
- Priority levels (urgent vs informational)

### Phase 3: Human Learning Patterns
- Track which triggers lead to which decisions
- Suggest options based on historical patterns
- Adaptive threshold tuning

### Phase 4: Multi-Human Consensus
- Require multiple humans for critical Act-tier decisions
- Voting mechanism with majority rule
- Expert routing (send to specialist based on context)

---

## Related Specifications

- `00-fire-keeper-agent-master.spec.md` - System overview
- `01-types.spec.md` - CeremonyState interface
- `03-check-back-protocol.spec.md` - Gating trigger detection
- `04-ceremony-state.spec.md` - State lifecycle

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2
