# @miadi/stcbots

**STCBots** — GitHub automation layer for Structural Tension Charts (STCs) and ceremonial state tracking within the Miadi ecosystem.

## Concept

STCBots are four reactive GitHub handles that automatically respond to mentions, assignments, and commit messages, feeding observations and actions into Structural Tension Charts that track creative advancement across the development process.

## The Four Handles

| Handle | Purpose | Triggers | Records |
|--------|---------|----------|---------|
| **@stcgoal** | Desired outcomes & desired states | mention, assignment, commit | Goal observations in STC desired_outcome field |
| **@stcissue** | Current reality & blockers | mention, assignment, commit | Observations in STC current_reality field |
| **@stcmastery** | Schema extraction & knowledge | mention, assignment, commit | Patterns in KINSHIP.md, data schemas |
| **@stckin** | Relational accountability & kinship | mention, assignment, commit | Relationship records in KINSHIP.md, ledger |

## How to Trigger

### Via Issue Assignment
```
Assignee: @stcgoal, @stcissue
```

### Via Comment Mention
```
@stcgoal We want the architecture to be modular and testable by Q3
```

### Via Commit Message
```
feat: add validation layer

Relates to the overall goal of system reliability.
@stcgoal @stcissue
```

## What Gets Recorded

Each trigger creates a timestamped entry in:
- `.coaia/{owner}-{repo}.jsonl` — Structural Tension Chart observations
- `.coaia/milestone-{N}-{owner}-{repo}.jsonl` — If within a milestone
- `STCGOAL.md` — Persistent goal log
- `KINSHIP.md` — Relational records

## Package Contents

- `src/handlers/` — Four handler definitions
- `src/index.js` — Main export
- `specs/` — Relevant RISE specifications (auto-copied at build)
- `README.md` — This file
- `HANDLERS.md` — Detailed handler documentation

## Guidance Documents

For deeper understanding, see the `specs/` folder for:
- `llms-structural-tension-charts.txt` — STC methodology
- `llms-stc-state-machine.md` — Event-driven creative architecture
- `coaia-narrative-integration.spec.md` — Chart storage & schema
- `milestone-chart-routing.rispec.md` — Milestone-scoped tracking

## Usage

Install:
```bash
npm install @miadi/stcbots
```

Import:
```javascript
const stcbots = require('@miadi/stcbots');
console.log(stcbots.HANDLE_TYPES); // { GOAL, ISSUE, MASTERY, KIN }
```

## For Agents

When this package is installed, agents and tools understand:
- The four-handle reactive system
- STC methodology as implemented in Miadi
- Ceremonial automation patterns
- Relational accountability practices

## Build & Publish

```bash
npm run build    # Copies latest specs from ../../rispecs/
npm publish      # Publishes to npm under @miadi org
```

---

**Related**: jgwill/Miadi#304
