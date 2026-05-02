# Prompt Decomposition

> Engine: **claude** (sonnet)

## Four Directions

### 🌅 EAST — Vision

- Understand what optimal PDE management means in Miadi context [85%]
- Envision PDE integration with narrative, MCP, and ceremony workflows [70%] _(implicit)_
- Clarify PDE role in RISE framework and rispecs generation [80%]

### 🔥 SOUTH — Analysis

- Research current PDE implementation locations and patterns [90%]
- Analyze .pde/ directory structure and artifact storage [85%]
- Investigate PDE-related MCP tools and API endpoints [80%] _(implicit)_
- Study RISE framework dependencies on PDE [75%] _(implicit)_

### 🌊 WEST — Validation

- Validate PDE workflow against Medicine Wheel directions [70%] _(implicit)_
- Test PDE integration with rispecs generation [80%] _(implicit)_
- Review PDE output quality and structural tension tracking [75%] _(implicit)_

### ❄️ NORTH — Action

- Implement PDE management enhancements [85%]
- Create PDE usage documentation and best practices [75%] _(implicit)_
- Integrate PDE with MCP tooling [80%] _(implicit)_
- Establish PDE workflow automation [70%] _(implicit)_

## Original Prompt

> Milestone: Optimal Prompt-Decomposition-Engine Management inside Miadi (jgwill/Miadi#milestone-6). Due: 2026-05-03T00:00:00Z. State: open.

## Primary Intent

**Action:** design and implement
**Target:** optimal Prompt Decomposition Engine (PDE) management system within Miadi
**Urgency:** session
**Confidence:** 85%

## Secondary Intents

1. **audit** — current PDE implementation and usage patterns _(explicit)_
2. **identify** — gaps between current PDE state and optimal management _(implicit)_
   - depends on: audit current PDE implementation
3. **define** — optimal PDE management criteria and integration points _(explicit)_
   - depends on: identify gaps
4. **design** — PDE workflow integration with MCP, rispecs, and narrative systems _(implicit)_
   - depends on: define optimal criteria
5. **implement** — PDE management enhancements and tooling _(explicit)_
   - depends on: design workflow integration
6. **validate** — PDE integration with Miadi workflows _(implicit)_
   - depends on: implement enhancements
7. **document** — PDE usage patterns and best practices _(implicit)_
   - depends on: validate integration

## Context Requirements

### Files Needed
- rispecs/pde/*.md
- lib/pde/*.ts
- app/api/pde/*.ts
- .pde/**/*
- CLAUDE.md
- llms/llms-rise-framework.txt
- mcp_server/src/tools/*pde*.ts

### Tools Required
- Glob
- Grep
- Read
- Edit
- Write
- Task

### Assumptions
- PDE is already implemented in some form within Miadi
- There exists a .pde/ directory with PDE artifacts
- PDE is related to RISE framework and rispecs
- MCP tools may already expose PDE functionality
- Optimal management implies improvement over current state

## Expected Outputs

### Artifacts
- rispecs/pde/pde-management-optimal.rispec.md
- rispecs/pde/pde-workflow-integration.rispec.md
- docs/pde-usage-guide.md

### Updates
- lib/pde/*.ts
- app/api/pde/*.ts
- mcp_server/src/tools/*pde*.ts
- CLAUDE.md
- rispecs/README.md

### Communications
- GitHub issue breakdown for milestone-6
- PDE management status documentation

## Action Stack

- [ ] Audit current PDE implementation and usage patterns
- [ ] Map PDE file locations and integration points (depends on: Audit current PDE implementation)
- [ ] Understand optimal PDE management requirements (depends on: Map PDE file locations)
- [ ] Identify gaps between current and optimal state (depends on: Understand optimal requirements)
- [ ] Design PDE workflow integration strategy (depends on: Identify gaps)
- [ ] Implement PDE management enhancements (depends on: Design workflow integration)
- [ ] Create PDE rispecs and documentation (depends on: Implement enhancements)
- [ ] Validate PDE integration with Miadi systems (depends on: Create rispecs)
- [ ] Document PDE best practices and patterns (depends on: Validate integration)

## Ambiguity Flags

- **"What constitutes 'optimal' PDE management"**
  - Suggestion: Define success criteria: performance, integration depth, narrative coherence, or ceremony alignment?
- **"Scope boundary between PDE and RISE framework"**
  - Suggestion: Clarify if this focuses on PDE tooling, RISE integration, or both
- **"Priority between enhancement vs documentation"**
  - Suggestion: Determine if immediate improvement or comprehensive documentation is primary goal
- **"Integration depth with MCP vs standalone PDE"**
  - Suggestion: Decide if PDE should be primarily MCP-exposed or independently accessible
