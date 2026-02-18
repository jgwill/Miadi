# Fire Keeper Agent - Relational Check-Back Protocol

**Document ID**: fire-keeper-check-back-protocol-spec-v1.0  
**Component**: Protocol Logic Engine  
**Status**: Specification Ready  
**Parent**: `00-fire-keeper-agent-master.spec.md`

---

## Purpose

Implement the core ceremonial logic engine that evaluates inquiry integrity through four-spec checks, determining whether agents can proceed autonomously or require human intervention.

---

## Desired Outcome

A deterministic evaluation system that enables AI agents to naturally progress toward desired outcomes while respecting ceremonial boundaries and triggering human wisdom at structural tension points.

---

## Four Spec Checks

The Relational Check-Back Protocol consists of four mandatory checks that together determine inquiry integrity:

### 1. Quadrant Balance Check (Integrity)

**Purpose**: Ensure holistic evaluation across all four ceremonial dimensions

**Logic**:
```typescript
const avgScore = (Intent + Method + Outcome + Relationship) / 4;
const passed = avgScore >= QUADRANT_INTEGRITY_THRESHOLD; // 0.6
```

**Failure Condition**: Average score < 0.6

**Meaning**: Inquiry lacks sufficient depth or clarity across the four dimensions of ceremony

**Example Failure**:
```typescript
{
  Intent: 0.8,
  Method: 0.7,
  Outcome: 0.2,   // Low outcome evaluation
  Relationship: 0.3  // Low relational integrity
}
// Average: 0.5 → FAILS
```

---

### 2. Circle Depth Check (Recursion)

**Purpose**: Ensure inquiry has undergone sufficient recursive evaluation

**Logic**:
```typescript
const passed = circleDepth >= 1;
```

**Failure Condition**: `circleDepth < 1`

**Meaning**: Inquiry has not yet completed even one evaluation loop

**Why This Matters**: First-pass evaluations often miss nuance; recursion deepens understanding

---

### 3. Gating Condition Check (Permission)

**Purpose**: Verify all operational prerequisites are satisfied

**Logic**:
```typescript
const { isValidated, isAuthorized, isResourced } = state.gating;
const passed = isValidated && isAuthorized && isResourced;
```

**Failure Conditions**:
- `isValidated === false` → Data/schema validation incomplete
- `isAuthorized === false` → Permission not granted for operation
- `isResourced === false` → Required resources unavailable

**Meaning**: Structural prerequisites missing, cannot proceed safely

---

### 4. Trajectory History Check (Continuity)

**Purpose**: Ensure inquiry has recorded history for learning and accountability

**Logic**:
```typescript
const passed = trajectory.length > 0;
```

**Failure Condition**: Empty trajectory array

**Meaning**: No history tracking, breaks ceremonial continuity

**Why This Matters**: Trajectory enables pattern recognition and audit trails

---

## Protocol Evaluation Logic

### RelationalCheckBack Class

```typescript
class RelationalCheckBack {
  public static evaluate(state: CeremonyState): CheckBackResult {
    const failures: string[] = [];
    let needsHuman = false;
    let reason = '';

    // Check 1: Quadrant Balance
    const avgScore = 
      (state.quadrants.Intent + 
       state.quadrants.Method + 
       state.quadrants.Outcome + 
       state.quadrants.Relationship) / 4;

    if (avgScore < QUADRANT_INTEGRITY_THRESHOLD) {
      failures.push('Low quadrant integrity');
    }

    // Check 2: Circle Depth
    if (state.circleDepth < 1) {
      failures.push('Insufficient circle depth');
    }

    // Check 3: Gating Conditions
    const { isValidated, isAuthorized, isResourced } = state.gating;
    if (!isValidated || !isAuthorized || !isResourced) {
      failures.push('Gating conditions not met');
    }

    // Check 4: Trajectory History
    if (state.trajectory.length === 0) {
      failures.push('No trajectory history');
    }

    // Human Intervention Triggers (separate from pass/fail)
    
    // Trigger 1: Low Integrity Score
    if (avgScore < GATING_INTEGRITY_THRESHOLD) {  // 0.65
      needsHuman = true;
      reason = 'Low integrity score (< 0.65)';
    }

    // Trigger 2: Act Tier Unauthorized
    if (state.gating.tier === 'Act' && !state.gating.isAuthorized) {
      needsHuman = true;
      reason = 'Unauthorized Act-tier attempt';
    }

    // Trigger 3: Max Circle Depth (Recursion Limit)
    if (state.circleDepth >= MAX_CIRCLE_DEPTH) {  // 5
      needsHuman = true;
      reason = 'Maximum circle depth reached';
    }

    // Determine overall pass/fail
    const passed = failures.length === 0 && !needsHuman;

    // Recommendation logic
    let recommendation: 'PROCEED' | 'RE_LOOP' | 'HALT';
    if (needsHuman) {
      recommendation = 'HALT';
    } else if (failures.length > 0) {
      recommendation = 'RE_LOOP';
    } else {
      recommendation = 'PROCEED';
    }

    return {
      passed,
      recommendation,
      failures,
      needsHuman,
      reason
    };
  }
}
```

---

## Recommendation Logic

### PROCEED

**Condition**: All four checks pass AND no gating triggers

**Action**: Mark ceremony state as `COMPLETED`, allow inquiry to conclude

**Example**:
```typescript
{
  quadrants: { Intent: 0.8, Method: 0.7, Outcome: 0.8, Relationship: 0.9 },
  circleDepth: 2,
  gating: { isValidated: true, isAuthorized: true, isResourced: true, tier: 'Orient' },
  trajectory: [{ /* entries */ }]
}
→ PROCEED
```

---

### RE_LOOP

**Condition**: One or more checks fail BUT no critical gating triggers

**Action**: Emit `importance.submitted` event back to A2A queue with instruction to deepen inquiry

**Example**:
```typescript
{
  quadrants: { Intent: 0.5, Method: 0.5, Outcome: 0.5, Relationship: 0.5 },
  // Average: 0.5 < 0.6 → Integrity check fails
  circleDepth: 1,
  gating: { isValidated: true, isAuthorized: true, isResourced: true },
  trajectory: [{ /* entries */ }]
}
→ RE_LOOP (needs deeper evaluation)
```

**Re-Loop Mechanism**:
```typescript
await redis.lpush('miadi:a2a:broker', JSON.stringify({
  type: 'importance.submitted',
  id: state.inquiryId,
  payload: { instruction: 'Deepen inquiry - insufficient quadrant scores' },
  timestamp: new Date().toISOString()
}));
```

---

### HALT

**Condition**: Critical gating trigger detected (low integrity, unauthorized Act, max depth)

**Action**: Pause processing, emit `human.needed` event to human inbox

**Example**:
```typescript
{
  quadrants: { Intent: 0.3, Method: 0.3, Outcome: 0.3, Relationship: 0.3 },
  // Average: 0.3 < 0.65 → Gating trigger!
  circleDepth: 1,
  gating: { isValidated: true, isAuthorized: true, isResourced: true },
  trajectory: [{ /* entries */ }]
}
→ HALT (human intervention required)
```

---

## Gating Triggers (Human Intervention)

### Trigger 1: Low Integrity Score

**Threshold**: Average quadrant score < 0.65

**Rationale**: Scores below 0.65 indicate fundamental issues requiring human judgment

**Example Scenarios**:
- Agent unsure about intent clarity → Intent: 0.4
- Relationship integrity compromised → Relationship: 0.2
- Multiple low scores suggesting systemic issue

---

### Trigger 2: Act Tier Unauthorized

**Condition**: `tier === 'Act' && !isAuthorized`

**Rationale**: Execution operations require explicit human authorization per OODA loop

**Example**: Agent attempts to modify production data without permission

---

### Trigger 3: Max Circle Depth

**Threshold**: `circleDepth >= 5`

**Rationale**: Prevent infinite recursion; after 5 loops, human review required

**Example**: Inquiry stuck in RE_LOOP cycle, not converging toward resolution

---

### Trigger 4: New Thread Detection (Ontology Hook)

**Condition**: `circleDepth === 0`

**Action**: Initialize Ava-Presence in ontology graph (not a HALT, but a ceremonial marker)

**Purpose**: Establish agent presence when new inquiry thread begins

**Note**: This trigger doesn't halt processing, but invokes ontology initialization

---

## Structural Tension Dynamics

### Current Reality → Desired Outcome

**Current**: Agent inquiry with variable quadrant scores and depth  
**Tension**: Need to determine if inquiry has sufficient integrity to proceed  
**Resolution**: Protocol evaluation reveals natural next step (PROCEED / RE_LOOP / HALT)

### Advancing Pattern

The protocol creates an **advancing pattern** through forward-only recommendations:

```
Initial State (depth=0)
     ↓
First Loop (depth=1) → Evaluation → RE_LOOP
     ↓
Second Loop (depth=2) → Evaluation → RE_LOOP
     ↓
Third Loop (depth=3) → Evaluation → PROCEED ✓
```

**No Oscillation**: System never cycles indefinitely; MAX_CIRCLE_DEPTH enforces eventual HALT

---

## Integration with Ceremony State

### Usage in Handler

```typescript
private async handleCircleReturn(data: any) {
  // 1. Retrieve/initialize state
  let state = await this.getCeremonyState(data.id);

  // 2. Update state from payload
  state.circleDepth += 1;
  state.quadrants = { ...state.quadrants, ...data.payload.quadrants };
  state.trajectory.push({
    timestamp: new Date().toISOString(),
    action: 'CIRCLE_RETURN',
    outcome: 'Evaluating metrics'
  });

  // 3. Execute protocol
  const decision = RelationalCheckBack.evaluate(state);

  // 4. Act on recommendation
  if (decision.recommendation === 'RE_LOOP') {
    await this.dispatchReLoop(state.inquiryId);
  } else if (decision.recommendation === 'HALT' && decision.needsHuman) {
    await this.requestHumanIntervention(state, decision.reason!);
  } else if (decision.recommendation === 'PROCEED') {
    state.status = 'COMPLETED';
    console.log(`[Protocol] Inquiry ${state.inquiryId} PASSED gating`);
  }

  // 5. Persist updated state
  await this.saveCeremonyState(state);
}
```

---

## Constants

```typescript
// Thresholds
const QUADRANT_INTEGRITY_THRESHOLD = 0.6;       // Pass/fail threshold
const GATING_INTEGRITY_THRESHOLD = 0.65;        // Human intervention threshold
const MAX_CIRCLE_DEPTH = 5;                     // Recursion limit
```

**Why Two Thresholds?**
- **0.6**: Minimum for RE_LOOP vs PROCEED decision
- **0.65**: Trigger point for HALT (human needed)
- **Gap**: Allows for borderline cases to loop once more before escalating

---

## Testing Scenarios

### Test 1: All Checks Pass
```typescript
Input: {
  quadrants: { Intent: 0.8, Method: 0.8, Outcome: 0.8, Relationship: 0.8 },
  circleDepth: 2,
  gating: { isValidated: true, isAuthorized: true, isResourced: true, tier: 'Orient' },
  trajectory: [{ /* entry */ }]
}
Expected: { passed: true, recommendation: 'PROCEED', failures: [], needsHuman: false }
```

### Test 2: Low Quadrant Score
```typescript
Input: {
  quadrants: { Intent: 0.5, Method: 0.5, Outcome: 0.5, Relationship: 0.5 },
  circleDepth: 1,
  gating: { isValidated: true, isAuthorized: true, isResourced: true },
  trajectory: [{ /* entry */ }]
}
Expected: { passed: false, recommendation: 'RE_LOOP', failures: ['Low quadrant integrity'] }
```

### Test 3: Gating Trigger (Low Integrity)
```typescript
Input: {
  quadrants: { Intent: 0.3, Method: 0.3, Outcome: 0.3, Relationship: 0.3 },
  circleDepth: 1,
  gating: { isValidated: true, isAuthorized: true, isResourced: true },
  trajectory: [{ /* entry */ }]
}
Expected: { 
  passed: false, 
  recommendation: 'HALT', 
  needsHuman: true, 
  reason: 'Low integrity score (< 0.65)' 
}
```

### Test 4: Max Depth Recursion
```typescript
Input: {
  quadrants: { Intent: 0.6, Method: 0.6, Outcome: 0.6, Relationship: 0.6 },
  circleDepth: 5,
  gating: { isValidated: true, isAuthorized: true, isResourced: true },
  trajectory: [{ /* entries */ }]
}
Expected: { 
  passed: false, 
  recommendation: 'HALT', 
  needsHuman: true, 
  reason: 'Maximum circle depth reached' 
}
```

### Test 5: Act Tier Unauthorized
```typescript
Input: {
  quadrants: { Intent: 0.8, Method: 0.8, Outcome: 0.8, Relationship: 0.8 },
  circleDepth: 1,
  gating: { isValidated: true, isAuthorized: false, isResourced: true, tier: 'Act' },
  trajectory: [{ /* entry */ }]
}
Expected: { 
  passed: false, 
  recommendation: 'HALT', 
  needsHuman: true, 
  reason: 'Unauthorized Act-tier attempt' 
}
```

---

## Quality Criteria

- ✅ **Deterministic**: Same input always produces same output
- ✅ **Transparent**: Clear failure messages for debugging
- ✅ **Ceremonial**: Honors K'é protocol through relational checks
- ✅ **Safe**: Prevents infinite recursion via MAX_CIRCLE_DEPTH
- ✅ **Advancing**: Forward-only recommendations, no cycles

---

## Future Enhancements

### Phase 2: Weighted Quadrants
- Different quadrants have different importance based on inquiry type
- Example: Relationship weighted higher for collaborative tasks

### Phase 3: Adaptive Thresholds
- Machine learning adjusts thresholds based on historical outcomes
- Context-aware gating (e.g., lower threshold for exploratory inquiries)

### Phase 4: Trajectory Pattern Recognition
- Analyze trajectory history for recurring patterns
- Predictive gating before critical thresholds reached

---

## Related Specifications

- `00-fire-keeper-agent-master.spec.md` - System overview
- `01-types.spec.md` - CheckBackResult interface
- `04-ceremony-state.spec.md` - CeremonyState structure
- `05-human-gating.spec.md` - HALT handling

---

**Last Updated**: 2025-02-18  
**RISE Framework Version**: 1.2
