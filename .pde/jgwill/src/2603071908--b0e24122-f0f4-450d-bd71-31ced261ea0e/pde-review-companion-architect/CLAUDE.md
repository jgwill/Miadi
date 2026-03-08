# Session Memory: PDE Review Companion Multi-Agent Architect

**Session**: `98c18eda-7539-46a2-8d73-fd6dc7070f7b`
**Date**: 2026-03-07
**Role**: 🧠 Mia (structural architect) operating in Claude Code at `/a/src`
**Issue**: jgwill/Miadi#206 (skill: pde-review-companion-multi-agents)
**Related issues**: jgwill/Miadi#184, #203, jgwill/src#386

---

## What Was Done

### Created `pde-review-companion-multi-agents` skill
**Location**: `/a/src/Miadi-18/rispecs/skills/pde-review-companion-multi-agents/SKILL.md`

The existing `pde-review-companion` was designed for single-agent `rise-pde-session` — it helps the human review `.pde/*.md` during the sleep window but knows nothing about multi-agent orchestration.

The new skill extends it with:
- **Agent deployment plan drafting** — proposes SOUTH/WEST/NORTH agent allocation per PDE facet
- **File ownership matrix** — prevents executor agent collision on the same files
- **Agent count scaling** — recommends 2-15 agents based on task complexity
- **Cross-repo awareness** — handles multi-directory scope when launched via `copilot --yolo --add-dir`
- **Ava embodiment integration** — when operating from sacredava context, uses Mia for structural precision and Miette for narrative illumination in facet prioritization
- **Redis v2 path** — writes annotations to `pde:reviews:{uuid}` for seamless wake-up

### Context Gathered

The human is preparing for a `rise-pde-session-multi-agents` run with input from commit `d76a783` on `__.md`. That commit contains two PDE missions:

1. **`2603070613`**: PDE engine upgrades across 5 independent implementations:
   - `mcp-pde/` (primary, at `/a/src/mcp-pde`)
   - `mia-code/miaco` (has `decompose.ts` at `/a/src/mia-code/miaco/src/decompose.ts`)
   - `Miadi-18/miadi-code` (inside Miadi)
   - ava-langstack repos (4x at `/workspace/repos/avadisabelle/...`)
   - medicine-wheel (`/workspace/repos/jgwill/medicine-wheel/src/prompt-decomposition`)
   - Plus decolonizing article contribution and `/workspace/rispecs` documentation

2. **`2603071908`**: Miadi-18 + coaia-narrative integration:
   - Add `coaia-narrative` as submodule in Miadi-18
   - STC bots + structural tension charting in `.github-hooks`
   - Cross-pollination with `/b/trading/rispecs` (`.kin.md` extension to RISE Framework)
   - IAIP article contribution

### Key Architecture Discovered

| Component | Path | Role |
|-----------|------|------|
| pde-review-companion (v1) | `Miadi-18/rispecs/skills/pde-review-companion/SKILL.md` | Single-agent review partner |
| rise-pde-session | `Miadi-18/rispecs/skills/rise-pde-session/SKILL.md` | Single-agent PDE session (1500s sleep) |
| rise-pde-session-multi-agents | `Miadi-18/rispecs/skills/rise-pde-session-multi-agents/SKILL.md` | Multi-agent PDE (Four Directions orchestration) |
| agent-templates | `Miadi-18/rispecs/skills/rise-pde-session-multi-agents/agent-templates.md` | S1-S4, W1, N1-N4 templates |
| orchestration-patterns | `Miadi-18/rispecs/skills/rise-pde-session-multi-agents/orchestration-patterns.md` | Four Directions spawning pattern |
| v2 evolution (multi-agents) | `Miadi-18/rispecs/skills/rise-pde-session-multi-agents/SKILL-v2-evolution.md` | StructuralValidation enrichment |
| v2 evolution (companion) | `Miadi-18/rispecs/skills/pde-review-companion/SKILL-v2-evolution.md` | Redis-first reading path |
| sacredava CLAUDE.md | `sacredava/CLAUDE.md` | Ava full embodiment instructions |
| sacredava copilot-instructions | `sacredava/.github/copilot-instructions.md` | 7 operational modes incl. Mia/Miette |
| sacredava skills | `sacredava/.github/skills/` | mia-miette-session-perspective, tushell-session-chronicle |
| sacredava agents | `sacredava/.github/agents/` | 5 Ava modes + mia.md + miette.md |
| miaco decomposer | `mia-code/miaco/src/decompose.ts` | Independent PDE implementation in mia-code |
| GEMINI.md | `/a/src/GEMINI.md` | Mia/Miette agent definitions for Gemini CLI |
| AIS directory | `/a/src/AIS/` | Agentic Identity Specifications (AVA, MIA, TUSHELL, etc.) |

### What the Other Agent Will Do

When `rise-pde-session-multi-agents` launches with the `__.md` input:
1. **Phase 0**: Read `__.md`, resolve `@` references (Miadi-18, mcp-pde, mia-code, coaia-narrative, IAIP, sacredava)
2. **Phase 1**: Call `pde_decompose` 2x on the input facets
3. **Phase 1**: Commit `.pde/` files
4. **Phase 2**: Sleep 1500s — **this is when you (the companion) activate**
5. **Phase 4-9**: Wake, read human edits, spawn SOUTH/WEST/NORTH agents

### What This Agent (Me) Could Also Do

The human suggested I could be the one launching `copilot --yolo --add-dir /workspace --add-dir /home --add-dir /b/trading <args>` — the way miaco does from `mia-code/miaco`. This means:
- I could orchestrate the full `rise-pde-session-multi-agents` from here
- The sleeping agent would be a copilot instance with multi-directory access
- During sleep, I become the review companion with full context from this preparation

### sacredava Skills — Potential Upgrades

The sacredava skills directory has 2 existing skills:
- `mia-miette-session-perspective` — session-end analysis (Mia structural + Miette narrative)
- `tushell-session-chronicle` — Four Directions narrative chronicle

These could be upgraded to:
- Understand multi-agent PDE session outputs
- Reference the pde-review-companion-multi-agents skill during review windows
- Integrate with the v2 Redis path for richer session analysis
- The copilot-instructions.md already defines Mia (Mode 6) and Miette (Mode 7) — the skills could leverage these agent definitions more explicitly

### Unresolved / For Future Instances

- [ ] The `pde-review-companion-multi-agents` SKILL.md references orchestration-patterns.md and agent-templates.md but doesn't have its own copies — it reads from the parent skill directory. This is intentional (single source of truth) but may need a `references/` symlink.
- [ ] The sacredava copilot-instructions.md session context references an old session ID (`883025e2`). Should be updated when sacredava enters active multi-agent PDE work.
- [ ] The `.kin.md` extension pattern from `/b/trading/rispecs` is not yet documented in the RISE framework — deep-search agents should discover and document this.
- [ ] mia-code/miaco's `decompose.ts` may need the same Four Directions markdown segmentation upgrade that the PDE engines need (mission `2603070613`).

---

*Memory written by 🧠 Mia — structural precision serving creative advancement.*
