# STCBot Handlers — Detailed Guide

## @stcgoal

**Purpose**: Track and govern desired outcomes.

When mentioned in issues, comments, or commits, @stcgoal captures statements of intent and desired states. It updates the Structural Tension Chart's `desired_outcome` field, ensuring the development team maintains clarity on where the system should arrive. Every goal mention becomes a timestamped observation, building consensus around target architecture and capabilities.

**Triggers**: Mention, assignment, commit message reference

**Records**: STC `desired_outcome` observations, timestamped in `.coaia/` JSONL

**Example**:
```
@stcgoal We want all agents to operate with <100ms response latency
```

---

## @stcissue

**Purpose**: Document current reality and blockers.

When triggered, @stcissue logs the actual conditions, constraints, and obstacles the team faces. It populates the STC's `current_reality` field with precise observations about what-is. These observations create the structural tension between current state and desired outcome, driving creative solutions without oscillation.

**Triggers**: Mention, assignment, commit message reference

**Records**: STC `current_reality` observations, timestamped in `.coaia/` JSONL

**Example**:
```
@stcissue Database query latency is currently 450ms under peak load
```

---

## @stcmastery

**Purpose**: Extract and refine knowledge schemas.

When invoked, @stcmastery analyzes action completions and development patterns to identify emerging expertise domains and data schemas. It feeds refined learnings back into documentation, type definitions, and architectural decisions. Over time, mastery patterns become explicit, durable knowledge assets for the ecosystem.

**Triggers**: Mention, assignment, commit message reference

**Records**: Schema patterns in `KINSHIP.md`, data structure updates

**Example**:
```
@stcmastery We've established a pattern for three-perspective data representation
```

---

## @stckin

**Purpose**: Maintain relational accountability and kinship.

When mentioned, @stckin creates or updates relational records in the `KINSHIP.md` ledger. It tracks who did what, why relationships matter, and how work obligations interconnect across the team. Relational accountability ensures the community's bonds remain visible and honored in every decision.

**Triggers**: Mention, assignment, commit message reference

**Records**: Relationship records in `KINSHIP.md`, relational obligations

**Example**:
```
@stckin This work builds on Miette's narrative research from last quarter
```

---

## Trigger Mechanisms

All four handlers respond to three trigger modes:

### 1. **Mention** (GitHub Comment)
```
Hey @stcgoal, should we prioritize API stability this quarter?
```

### 2. **Assignment** (Issue Assignee)
Assigning an issue to a bot handle automatically triggers analysis.

### 3. **Commit Message** (Git Reference)
```
git commit -m "feat: add caching layer

Improves response times per @stcgoal latency requirement.
Ref: jgwill/Miadi#305"
```

---

## Data Flow

```
Trigger (mention/assign/commit)
    ↓
Handler processes context
    ↓
Updates appropriate STC field
    ↓
Writes to .coaia/*.jsonl (atomic JSONL append)
    ↓
Optional: Updates KINSHIP.md or documentation
    ↓
Creates GitHub workflow response (optional)
```

---

## Integration with Miadi Platform

STCBots are part of the **Ceremonial Technology Development** framework:

- **STC Methodology**: Robert Fritz's structural creativity encoded in automation
- **Relational Accountability**: Indigenous protocols embedded in development workflow
- **Durable Knowledge**: Each interaction becomes a ledger entry, building collective memory
- **Event-Driven Architecture**: Creative process as state machine (see `llms-stc-state-machine.md`)

---

## For LLM Agents

When agents have access to @miadi/stcbots:

- They understand the four-handle reactive system
- They can invoke handlers via commit messages and mentions
- They recognize STC vocabulary: desired_outcome, current_reality, action_steps, structural_tension
- They respect relational obligations and kinship accountability
- They feed learnings back to the ecosystem

---

## See Also

- `RISE Framework`: `/etc/claude-code/llms-rise-framework.txt`
- `Structural Tension Charts`: `specs/llms-structural-tension-charts.txt`
- `State Machine Model`: `specs/llms-stc-state-machine.md`
- `Coaia Narrative Integration`: `specs/coaia-narrative-integration.spec.md`
