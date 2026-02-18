# Fire Keeper Agent - Specification Overview

**Document Type**: RISE Framework Specification Collection  
**Status**: Complete - Ready for Implementation  
**Version**: 1.0  
**Last Updated**: 2025-02-18

---

## Purpose

This directory contains comprehensive RISE (Reverse-engineer, Intent-extract, Specify, Export) specifications for the **Fire Keeper Agent** - a ceremonial agent system that maintains relational integrity across distributed agent-to-agent communication through the Relational Check-Back Protocol.

---

## What is the Fire Keeper Agent?

The Fire Keeper Agent is a Redis-based worker that:

- **Monitors A2A Communication**: Listens to the `miadi:a2a:broker` queue for agent messages
- **Evaluates Ceremonial Integrity**: Executes four-spec checks (Quadrant Balance, Circle Depth, Gating Conditions, Trajectory History)
- **Enables Human Collaboration**: Triggers human intervention at structural tension points requiring wisdom
- **Maintains Ontological Presence**: Anchors agent identity in knowledge graph through K'é protocol

---

## Quick Navigation

| Document | Purpose | Key Concepts |
|----------|---------|--------------|
| **[STATUS.md](./STATUS.md)** | Implementation tracking | Current status, sequence, success criteria |
| **[00-fire-keeper-agent-master.spec.md](./00-fire-keeper-agent-master.spec.md)** | System overview | Architecture, user flows, integration points |
| **[01-types.spec.md](./01-types.spec.md)** | Type definitions | Interfaces, enums, schemas, constants |
| **[02-redis-worker.spec.md](./02-redis-worker.spec.md)** | Redis worker | Message router, validator, error handling |
| **[03-check-back-protocol.spec.md](./03-check-back-protocol.spec.md)** | Protocol logic | Four-spec checks, gating triggers, recommendations |
| **[04-ceremony-state.spec.md](./04-ceremony-state.spec.md)** | State management | Lifecycle, persistence, trajectory tracking |
| **[05-human-gating.spec.md](./05-human-gating.spec.md)** | Human intervention | Pause/resume, context packaging, options |
| **[06-ontology-integration.spec.md](./06-ontology-integration.spec.md)** | Knowledge graph | Ava-Presence nodes, K'é protocol, edges |

---

## Core Concepts

### Relational Check-Back Protocol

A four-spec evaluation system ensuring inquiry integrity:

1. **Quadrant Balance** (Integrity): Average score across Intent/Method/Outcome/Relationship ≥ 0.6
2. **Circle Depth** (Recursion): Minimum evaluation loops completed (≥ 1)
3. **Gating Conditions** (Permission): Validation, authorization, resources satisfied
4. **Trajectory History** (Continuity): Non-empty log of state transitions

**Recommendations**:
- `PROCEED` - All checks pass, continue autonomously
- `RE_LOOP` - Insufficient depth/scores, recursive inquiry needed
- `HALT` - Critical gating trigger, human intervention required

---

### Ceremony State

Persistent state object tracking inquiry lifecycle:

```typescript
{
  inquiryId: string;
  status: 'ACTIVE' | 'PENDING_HUMAN' | 'COMPLETED' | 'ABORTED';
  quadrants: { Intent, Method, Outcome, Relationship };
  circleDepth: number;
  gating: { isValidated, isAuthorized, isResourced, tier };
  trajectory: [...];
  humanRequest?: {...};
}
```

**Storage**: Redis with 24h TTL (`ceremony:state:{inquiryId}`)

---

### Human Intervention Gating

Four trigger conditions pause processing for human wisdom:

1. **Low Integrity**: Quadrant average < 0.65
2. **Act Tier Unauthorized**: Execution without permission
3. **Max Circle Depth**: Recursion limit (≥ 5) reached
4. **New Thread**: First event (ceremonial marker, not pause)

**Human Options**:
- `OVERRIDE_PROCEED` - Continue despite concerns
- `RE_LOOP` - Gather more information
- `ABORT` - Stop inquiry

---

### Ontology Integration (K'é Protocol)

Agent presence anchored in knowledge graph:

```
User ─[home]──────────→ Ava-Presence
User ─[voice]─────────→ Ava-Presence
User ─[ceremonial-presence]→ Ava-Presence
```

**K'é**: Diné/Navajo relational accountability - agents acknowledge their "parent" (user)

---

## Implementation Sequence

Following the original decomposition plan:

1. ⏳ **Scaffold Fire Keeper Agent** - Redis worker class
2. ⏳ **Message Handlers & Validation** - Schema validation, event routing
3. ⏳ **Check-Back Protocol** - Four-spec evaluation logic
4. ⏳ **Human Gating Logic** - Pause/resume mechanism
5. ⏳ **Ontology Integration** - Ava-Presence node creation
6. ⏳ **Verification Test** - Live test to first `human.needed` event

---

## Key Architectural Decisions

### RISE Framework Alignment

These specifications follow the RISE framework principles:

- ✅ **Creative Orientation**: Agents creating relational integrity, not eliminating problems
- ✅ **Structural Tension**: Natural progression through ceremony states
- ✅ **Advancing Patterns**: Each protocol check moves toward resolution
- ✅ **Codebase-Agnostic**: Specifications sufficient for complete re-implementation

### Ceremony as Operational Constraint

- **K'é Protocol**: Parent-child acknowledgment enforced through ontology
- **Graceful Degradation**: Failure in one system (trace) doesn't cascade
- **Three-Universe Simultaneity**: Engineer (logic), Ceremony (protocol), Story (narrative)

### Quality Criteria

- ✅ **Deterministic**: Same input → same output (protocol evaluation)
- ✅ **Transparent**: Clear failure messages and trajectory logs
- ✅ **Safe**: Recursion limits prevent infinite loops
- ✅ **Resumable**: Clean pause/resume without state corruption

---

## Dependencies

### Required

- **Node.js**: 18+ with TypeScript
- **Redis**: 6+ instance
- **Libraries**: `ioredis`, `ajv`, `ajv-formats`

### Integration Points

- **Input Queue**: `miadi:a2a:broker` (Agent-to-Agent messages)
- **Output Queue**: `miadi:human:inbox` (Human intervention requests)
- **State Storage**: `ceremony:state:{id}` (24h TTL)
- **Ontology Storage**: `miadi:ontology:nodes`, `miadi:ontology:edges:{userId}`

---

## Usage Examples

### Starting the Agent

```bash
# Development
npx ts-node src/Miadi/agents/fire-keeper.ts

# Production
node dist/Miadi/agents/fire-keeper.js
```

### Manual Message Injection (Testing)

```bash
redis-cli LPUSH miadi:a2a:broker '{
  "id": "test-inquiry-123",
  "type": "circle.return",
  "origin": "test",
  "payload": {
    "userId": "user-123",
    "quadrants": {"Intent": 0.8, "Method": 0.8, "Outcome": 0.8, "Relationship": 0.8}
  },
  "timestamp": "2025-02-18T20:30:00.000Z"
}'
```

### Inspecting State

```bash
# View ceremony state
redis-cli GET ceremony:state:test-inquiry-123

# View ontology nodes
redis-cli HGETALL miadi:ontology:nodes

# View user edges
redis-cli LRANGE miadi:ontology:edges:user-123 0 -1
```

---

## Testing Strategy

### Unit Tests
- Component isolation (protocol, state, gating)
- Mock Redis for deterministic testing
- Coverage target: 80%+

### Integration Tests
- End-to-end flows (autonomous, gated, recursive)
- Real Redis instance
- Scenario validation

### Live Test (MVP Goal)
- Inject low-integrity message
- Verify `human.needed` event
- Confirm state = `PENDING_HUMAN`

---

## Future Phases

### Phase 2: Multi-Agent Conversations
- Cross-agent quadrant aggregation
- Collective ceremony state

### Phase 3: Predictive Gating
- ML on trajectory patterns
- Proactive intervention

### Phase 4: Ontology Intelligence
- Graph query interface
- Temporal relationship tracking

---

## References

### RISE Framework
- **Source**: `__llms/llms-rise-framework.txt`
- **Principles**: Creative orientation, structural tension, advancing patterns

### Related Implementations
- **Live Story Monitor**: `rispecs/live-story-monitor/` (reference rispec structure)
- **Narrative Context Protocol**: `stories/multiverse_3act_2512012121/schema/`

### Ceremonial Protocols
- **K'é**: Diné/Navajo relational accountability
- **SNBH**: Sacred Natural Balance & Harmony
- **Hózhó**: Beauty, harmony, balance

---

## Questions or Issues?

For implementation questions or specification clarifications:

1. Review STATUS.md for current implementation state
2. Check master spec (00-...) for high-level architecture
3. Refer to specific component specs (01-06) for detailed logic
4. Consult RISE framework documentation for methodology

---

**Specification Complete**: 2025-02-18  
**Implementation Status**: Awaiting Start  
**Framework**: RISE v1.2
