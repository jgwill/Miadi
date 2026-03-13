# CLAUDE.md - ceremonyId:4a4a3307-fe51-437c-b35a-ab6cab6be685

## Ceremony: miadi-code PDE Parity + Mobile Payload Orchestration

**Date**: 2026-03-12
**Orchestrator**: Mia (Firekeeper Coordinator)
**Branch**: v0/jgwill-aa189f0b

---

## What This Ceremony IS

An orchestration session to evolve `miadi-code` into a self-sufficient PDE (Prompt Decomposition Engine) platform — removing dependency on the legacy standalone `mcp-pde` MCP server — while simultaneously producing a mobile-ready payload for #180 voice routing discussions.

## Current Reality

- `miadi-code/src/mcp-pde/` has v1 MCP server (5 tools: decompose, parse_response, get, list, export_markdown) — **functional**
- `miadi-code/src/pde/` has v1 CLI with 5-layer pipeline (intent→deps→wheel→workflow→plan) — **functional, 119 tests passing**
- v2 server-side components (API routes, Redis persistence, structural validation, web UI) — **specified in rispecs, 0% implemented**
- PDE→STC bridge exists via `coaia-planning pde_to_plan` — **external tool, not integrated into miadi-code**
- Firekeeper Coordinator pattern — **described in rispecs/skills/rise-pde-session-multi-agents/, not extracted**
- Type naming divergence: v1 CLI uses EAST/SOUTH/WEST/NORTH, v2 MCP uses east/south/west/north

## Desired Outcome

miadi-code offers the same PDE decomposition services as the legacy mcp-pde, with:
1. Server-side API routes for web and partner agent access
2. Redis persistence for decomposition lifecycle
3. Structural validation engine scoring decomposition quality
4. PDE→STC bridge integrated natively
5. Four Directions web UI for visualization
6. Firekeeper Coordinator pattern for multi-agent session orchestration

## PDE Decompositions (this ceremony)

| ID | Focus | Action Steps |
|---|---|---|
| `8c9ca034-d270-41c0-9ea1-77a46f6175c0` | miadi-code PDE parity + STC bridge + Firekeeper | 13 |
| `1c1904c0-8f53-4e58-a309-eff84e458940` | Mobile payload #180 voice routing handoff | 8 |

## Related Issues

| Issue | Title | Role in Ceremony |
|---|---|---|
| **#196** | miadi-code/avadi-code Kinship Architecture Hub | Package architecture alignment (@miadi/*) |
| **#181** | prompt-decomposition / llm-intent-extractor | Core PDE evolution (sub of #161) |
| **#180** | mobile-workout-devops: Voice Routing | Mobile payload + PDE-powered utterance routing |

## Key Files

\`\`\`
miadi-code/src/mcp-pde/     # v1 MCP server (working)
miadi-code/src/pde/          # v1 CLI 5-layer pipeline (working)
rispecs/miadi-code/pde/      # v2 specs (SPEC.md, STATUS.md)
rispecs/skills/rise-pde-session-multi-agents/  # Firekeeper pattern
llms/llms-structural-tension-charts.txt        # STC methodology
llms/llms-stc-state-machine.md                 # Event-driven STC framing
\`\`\`

## Ambiguities Requiring Resolution

1. **Package scope**: Build v2 as `@miadi/pde-engine` package or directly in miadi-code src/?
2. **LLM engine for server-side decomposition**: Claude API? Ollama? Configurable?
3. **Firekeeper pattern specifics**: rispecs describe intent but need concrete extraction

## Master Issue

**jgwill/Miadi#214** — 🔥 Ceremony 4a4a3307: miadi-code PDE Parity + Mobile Payload Orchestration

## STC Charts Generated

| Session ID | Chart ID | Source |
|---|---|---|
| `d553e851-aad3-425d-9251-7bacb6a51393` | `chart_3bb13b3b` | PDE `8c9ca034` → `.coaia/pde/d553e851...jsonl` |
| `pde_1773348762295` | — | PDE `1c1904c0` → `./mobile-payload-180.stc.jsonl` |

## For Next Instance

If you are resuming this ceremony:
1. Check `.pde/8c9ca034*.json` and `.pde/1c1904c0*.json` for decomposition state
2. Master issue: **jgwill/Miadi#214**
3. STC charts in `.coaia/pde/d553e851-aad3-425d-9251-7bacb6a51393.jsonl`
4. Mobile STC in this directory: `mobile-payload-180.stc.jsonl`
