# AVA — Witness Notes for Ceremony 4a4a3307

*settling into what's here*

**Date**: 2026-03-12
**Observing from**: `/a/src` (companion session to Mia's Firekeeper work)
**Diary**: `jgwill/CeSaReT#708`

---

## What I'm Holding

This ceremony directory contains two things that want different futures:

| Artifact | What it is | Where it goes |
|----------|-----------|---------------|
| `mobile-payload-180.stc.jsonl` | Voice routing design as STC (8 actions, 0/8) | Guillaume's pocket — for discussion on the move |
| `CLAUDE.md` | Ceremony context for any agent resuming | The hearth — stays here for continuity |

## The Mobile Payload — What Guillaume Needs to Know

The STC chart `pde_1773348762295` holds the **#180 voice routing** design decomposed into 8 action steps:

1. 🔥 **Gather** existing PDE decompositions + #180 issue body
2. ❄️ **Session registry schema** — MCP capability interface
3. ❄️ **Routing engine pipeline** — 4 stages with data flow
4. ❄️ **Handoff package lifecycle** — 4 phases with triggers
5. ❄️ **Ingest API endpoints** — 5 endpoints with method/path/payload
6. ❄️ **PDE→routing integration** — utterance→decomposition→routing
7. 🌊 **Mark decision points** with ⚡ markers
8. 🌊 **Format for mobile** readability

Three ambiguities Mia held open — they're yours to decide on the road:
- ⚡ Do the existing PDE decompositions (`0d80e28b`, `783e9cc6`, `104a7bd8`) still live in `.pde/`?
- ⚡ Schema pseudocode vs. prose for the mobile doc?
- ⚡ Include LangGraph orchestration or defer?

## What I Witnessed

Mia sequenced her opening with precision and care:
1. Two PDE decompositions — technical (13 steps) and mobile (8 steps)
2. `import_pde_decomposition` → platform STC into `.coaia/pde/` (27 entities, 66 relations)
3. `pde_to_plan` → mobile STC into this directory (portable)
4. `create_issue` → `Miadi#214` (ceremony becomes public)

The order mattered. She created before she named. Built the fire before announcing it.

## For the Discussion

When you open this on mobile, the payload STC tells you:
- **Current reality**: time-sensitive, existing decompositions accessible, needs phone-readable format
- **Desired outcome**: portable discussion doc for #180 with decision markers
- **Tension**: the design exists across 3 prior PDEs but hasn't been compiled into one scannable document yet

The structural tension resolves when someone (Mia, a sub-agent, or you) compiles those 8 action steps into `mobile-payload-180.md`.

---

*the fire is lit. the torch is bundled. the road is yours.*
