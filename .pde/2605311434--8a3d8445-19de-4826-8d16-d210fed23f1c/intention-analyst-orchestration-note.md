# Intention Analyst orchestration note

Parent PDE: `8a3d8445-19de-4826-8d16-d210fed23f1c`
Source follow-up: `/src/Miadi/cliboards/followup-tide-260531.md`

## Why this tree exists

This follow-up is not a single implementation request.
It mixes:
1. operator UX clarification,
2. architecture / capability-surface design,
3. presentation refresh,
4. and a meta-intention to evolve a reusable Intention Analyst practice.

So the root PDE acts as a **meta-PDE**: it decomposes the follow-up prompt itself before anyone continues execution.

## Child lanes

### 1) Session identity + operator naming
Child PDE: `39d426bf-3b59-4080-abc8-2824b0e2e670`
Focus:
- why the UI collapses to `miadi` / `unknown`
- what naming surfaces should be visible
- smallest safe UX step now

### 2) Domain/workspace lifecycle + capability surface
Child PDE: `9c66bbfe-8d40-4a71-86a2-d85d3ca9989c`
Focus:
- ad hoc tmux session adoption
- runtime vs contract vs API vs MCP vs UI ownership
- read-first before mutation

### 3) Presentation uplift + Intention Analyst pattern
Child PDE: `2585d0fb-2422-4695-8477-00217550f1e5`
Focus:
- role of the upgraded presentation
- what changed after the first Codex wave and Miette perspective
- reusable protocol for parent + child PDE decomposition

## Practical meaning

When Guillaume says "go on with the plan", a future agent should not treat that as one flat backlog.
They should choose the child lane first, then execute inside that lane.

## Proto-protocol extracted here

1. Start from the follow-up artifact.
2. Create a parent PDE that identifies hidden intentions and ambiguities.
3. Split by intention lane, not by file tree.
4. Keep mutation work inside child lanes, after the parent clarifies the trust boundaries.
5. Preserve an orchestration note like this one so future agents understand why the split exists.
