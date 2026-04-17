# Prompt Decomposition

## Directions

- 🌅 **EAST** — VISION: What is being asked?
- 🔥 **SOUTH** — ANALYSIS: What needs to be learned?
- 🌊 **WEST** — VALIDATION: What needs reflection?
- ❄️ **NORTH** — ACTION: What executes the cycle?

## Original Prompt

> great, in the @mcp_server/ some agents designed some ROLES that I think you would add one more which should contains just what terminal agent and other agents such as claude.ai, v0.dev agent and other potential agents we can discuss about implementation etc
> 
> 'Session handoff (newsessionuuid)' --> not sure that it is a handoff... I did not used that command and triggered that for weeks but that was a first start of triggering something with my intentions, the 'PDE' that probably has a beginning (hopefully) of mature page/API in @app/pde @app/api/pde and shall work with @miadi-code (which should enable us to have an evolved MCP-PDE that connects to this) is what is (not concretly but conceptually I should say) replacing newsessionuuid.... (thought running an evolved version of newsessionuuid would trigger a session with agents and start the PDE (prompt decomposition Engine which is basically EAST of this probably badly designed (or really outdated) @app/ceremony/ @app/api/ceremony !!)
> 
> use mcp-pde to decompose with what I just gave you or ask for me to connect it to you (the previous version, not the one you will have a look at now)...

## Primary Intent

**Action:** add
**Target:** new MCP role for terminal/AI agents (claude.ai, v0.dev, etc.)
**Urgency:** session
**Confidence:** 85%

## Secondary Intents

1. **reframe** — newsessionuuid from 'handoff' to 'intention trigger that spawns PDE' _(explicit)_
2. **connect** — PDE (app/pde + app/api/pde) with miadi-code for evolved MCP-PDE _(explicit)_
   - depends on: reframe newsessionuuid
3. **evaluate** — app/ceremony and app/api/ceremony as outdated — PDE is the evolved EAST direction _(implicit)_
4. **envision** — newsessionuuid evolved = trigger session + start PDE (EAST of ceremony wheel) _(implicit)_
   - depends on: reframe newsessionuuid
5. **decompose** — this prompt using mcp-pde tool _(explicit)_

## Context Requirements

### Files Needed
- mcp_server/ROLES.md
- mcp_server/src/tool-registry.ts
- app/pde/page.tsx
- app/api/pde/decompose/route.ts
- app/ceremony/dashboard/
- app/api/ceremony/
- miadi-code/src/

### Tools Required
- mcp-pde
- file-read
- file-edit

### Assumptions
- ROLES.md already has 5 core + 2 internal roles
- PDE has a beginning of maturity in app/pde and app/api/pde
- miadi-code should enable an evolved MCP-PDE that connects to the platform
- app/ceremony is probably badly designed or really outdated
- newsessionuuid was a first start of triggering intentions, not a handoff

## Four Directions Analysis

### 🌅 EAST — VISION

- PDE replaces newsessionuuid conceptually — it IS the EAST (vision/intention) of the ceremony wheel [80%] _(implicit)_
- newsessionuuid evolved = trigger session + spawn PDE decomposition [70%] _(implicit)_

### 🔥 SOUTH — ANALYSIS

- Evaluate current state of app/pde and app/api/pde maturity [85%]
- Examine app/ceremony for what's outdated vs salvageable [75%] _(implicit)_
- Review existing ROLES to understand the new role's tool surface [90%]

### 🌊 WEST — VALIDATION

- Validate that PDE → newsessionuuid replacement is structurally sound [65%] _(implicit)_
- Check ceremony app/api endpoints for overlap with PDE endpoints [70%] _(implicit)_

### ❄️ NORTH — ACTION

- Add new MCP role (companion/agent) to ROLES.md and tool-registry.ts [85%]
- Update STATUS.md Pillar 6 to reframe newsessionuuid correctly [80%]

## Action Stack

- [x] Read ROLES.md and tool-registry.ts to understand role structure
- [ ] Evaluate app/pde and app/api/pde maturity
- [ ] Examine app/ceremony for outdated vs salvageable parts
- [ ] Define new 'companion' role tool surface for terminal/AI agents (depends on: Read ROLES.md)
- [ ] Add companion role to ROLES.md and tool-registry.ts (depends on: Define companion role)
- [ ] Reframe newsessionuuid in STATUS.md as intention trigger not handoff (depends on: Evaluate app/pde maturity)

## Ambiguity Flags

- **"'which should contains just what terminal agent and other agents' — unclear which specific tools the new role needs"**
  - Suggestion: Review what claude.ai and v0.dev actually use when connected, define minimal tool set
- **"'probably badly designed (or really outdated)' — unclear if ceremony should be replaced or refactored"**
  - Suggestion: Evaluate ceremony endpoints to determine: replace entirely with PDE, or keep ceremony as wrapper that calls PDE
- **"'the previous version, not the one you will have a look at now' — unclear which mcp-pde version"**
  - Suggestion: Clarify if current mcp-pde MCP tool is the 'previous' or 'new' version

## Expected Outputs

### Updates
- mcp_server/ROLES.md — add new 'companion' or 'agent' role
- mcp_server/src/tool-registry.ts — register new role
- rispecs/edgehub-ava/agent-system/STATUS.md — correct Pillar 6 newsessionuuid framing
