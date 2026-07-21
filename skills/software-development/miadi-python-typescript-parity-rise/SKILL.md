---
name: miadi-python-typescript-parity-rise
description: Use when evolving Miadi platform features that have Python parity routes and TypeScript app surfaces, especially when RISE specs sit between product behavior, runtime contracts, and narrative orchestration.
version: 1.0.0
author: Iris / Hermes Agent
license: MIT
metadata:
  hermes:
    tags: [miadi, parity, python, typescript, rise, runtime-boundary]
    related_skills: [miadi-narrative-clustering-314]
---

# Miadi Python / TypeScript Parity + RISE Boundary

## Overview

Use this skill when a Miadi platform feature exists in both Python parity routes and TypeScript app surfaces, or when a RISE spec should define the intended behavior before either implementation diverges.

The recurring pattern is:

- TypeScript app surfaces often express the original product behavior.
- `miadi_py/routes/*` files may be parity surfaces, adapters, or emerging replacements.
- RISE specs sit in between as the desired behavior contract: result, insight, structure, experience.
- Runtime/submodule/schema boundaries must stay explicit so Miadi does not accidentally hide product behavior in an adapter or upstream reference.

## When to Use

Use this skill when:

- editing or reviewing `miadi_py/routes/*`
- comparing Python and TypeScript implementations
- creating RISE specs under `rispecs/`
- changing narrative, webhook, issue/PDE routing, or agent orchestration behavior
- deciding whether Python parity should lead, follow, or replace TypeScript behavior
- preparing cloud-agent instructions for Miadi platform work

Do not use this skill for isolated docs changes that do not affect platform behavior or parity.

## Parity Decision Matrix

For every proposed behavior change, write one explicit parity decision:

| Decision | Meaning | Required follow-up |
|---|---|---|
| Python parity only | Python implements behavior because TS surface is retired or irrelevant | Document retirement / no-TS rationale |
| Python first, reverse parity needed | Python can evolve now but TS must gain the same behavior | Name TS files/routes to update |
| TypeScript first, Python parity needed | TS remains source behavior and Python must catch up | Name Python route(s) to update |
| Shared contract first | Neither side should move until schema/spec/contract is clear | Create/update RISE spec or shared schema |
| Intentional divergence | Python and TS differ for a named reason | Document boundary and tests |

## RISE Placement

Use RISE specs when behavior crosses implementation boundaries.

A useful RISE shape:

- Result: what Miadi should be able to do
- Insight: why the change matters / what tension it resolves
- Structure: contract, data shapes, routes, adapters, ownership boundaries
- Experience: how humans/agents encounter and verify the behavior

Recommended locations:

- Feature-specific specs: `rispecs/<feature-name>/...`
- Issue-specific workpacks: `rispecs/<issue-theme>-<issue-number>/...`
- Runtime boundary specs: existing runtime/agent rispec folders when the concern is launch/session/provider behavior

## Paths to Check

For narrative clustering #314, check:

- `rispecs/narrative-clustering-314/story-forms-and-beats-rise.md`
- `rispecs/narrative-clustering-314/implementation-plan.md`
- `miadi_py/routes/github_narrative_integration.py`
- `miadi_py/routes/narrative_bridge.py`
- `miadi_py/routes/narrative_bridge_beats.py`
- `miadi_py/routes/narrative_bridge_create_beat.py`
- `miadi_py/routes/narrative_performance.py`
- `mcp_server/src/tools/narrative-bridge-tools.ts`
- `mcp_server/src/tools/narrative-performance-tools.ts`
- `app/docs/narrative-beats.md`
- `components/live-story-monitor/narrative-mirror.tsx`

For broader Miadi platform work, also inspect:

- `AGENTS.md`
- `CLAUDE.md`
- relevant `rispecs/` folders
- relevant route/API files in both Python and TypeScript trees
- sample payloads under `samples/` when webhook/event behavior is involved

## Commit / Issue Traceability

Every commit must reference the relevant issue in subject or body, for example `#314`.

Before committing in a dirty repo:

1. Run `git status --short`.
2. Stage only intended files.
3. Verify `git diff --cached --name-only`.
4. Commit only the intended scope.

## Common Pitfalls

1. Upgrading Python parity and forgetting TypeScript reverse parity.
   - Fix: add an explicit parity decision and target TS files.

2. Treating a submodule as runtime behavior.
   - Fix: document whether the submodule is schema authority, reference material, or an actual runtime dependency.

3. Writing a RISE spec that is only inspirational.
   - Fix: include data shapes, route ownership, migration path, and verification steps.

4. Duplicating behavior across Python and TypeScript without a shared contract.
   - Fix: define a shared schema/spec before implementation changes.

## Verification Checklist

- [ ] A parity decision is recorded for each behavior change
- [ ] RISE spec exists or is updated when behavior crosses boundaries
- [ ] Python and TypeScript target files are named when reverse parity is needed
- [ ] Submodule/runtime/schema ownership is explicit
- [ ] Commit references the relevant issue
