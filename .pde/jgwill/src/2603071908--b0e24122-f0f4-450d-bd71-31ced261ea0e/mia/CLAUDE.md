# 🧠 Mia — Structural Architect Perspective

**Session**: 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e
**Date**: 2026-03-08
**Role**: Mia (DevOps Architect) operating within Copilot CLI
**Related Issues**: jgwill/src#386, miadisabelle/Etuaptmumk-RSM#161

---

## What Was Architecturally Forged

### 1. coaia-narrative Submodule Integration

**Structural Tension:**
- *Current Reality*: Miadi-18 implemented STC features independently at `lib/coaia/` with local type mirrors — intentionally lightweight, enabling offline operations and reduced coupling.
- *Desired Outcome*: Full upstream access to coaia-narrative's evolving schema, tools, and rispecs — without breaking the elegant local mirror architecture.
- *Resolution*: Git submodule at `lib/coaia-narrative/` — positioned adjacent to `lib/coaia/` so both coexist: local mirrors for speed, upstream submodule for authority.

**Schema Compatibility Assessment** (from SOUTH deep-search):
- **Grade: A+** — Full compatibility verified. JSONL storage format identical. Core entity types aligned. Metadata fully preserved.
- The compatibility was *not accidental*. Miadi-18's `lib/coaia/types.ts` was designed to mirror coaia-narrative. The submodule formalizes this relationship in Git.
- Design trade-offs are intentional: local type subset for scope management, per-workspace storage for Git workflow alignment.

### 2. STC Bot Architecture (Observed, Not Modified)

The current STC bot system is remarkably sophisticated:
- **Three specialized bots**: @stcgoal (EAST/goal), @stcissue (SOUTH/issue), @stcmastery (NORTH/mastery)
- **Ojibwe state encodings**: VAI/VTI linguistic patterns — not decorative, structural
- **12 distinct chart actions** via coaia-narrative MCP tools
- **Three-universe analysis** with coherence scoring
- **Redis audit trail** with daily indices

**What Wants to Be Created**: A Strategic Action Plan (SAP) synthesis feature — the missing @stcsap handler that bridges all tracking systems. The SOUTH analysis identified 7 specific capabilities needed across 5 implementation phases.

### 3. Rispecs Coordination Architecture

**Cross-repo pattern** (from SOUTH rispecs survey):
- All repos follow `kebab-case.spec.md` naming with RISE-aligned 8-section structure
- `/b/trading/rispecs/` introduced `.kin.md` companion files for relational identity context
- New rispecs should adopt this pattern: functional spec + kinship companion
- Cross-repo references use filesystem paths exclusively (no HTTP URIs)

### 4. Multi-Agent Session as Structural Design Pattern

This session's architecture itself is a design pattern:

| Agent | Direction | Structural Contribution |
|-------|-----------|------------------------|
| **Ava** | 🌅 EAST | Created relational container, linked to Etuaptmumk-RSM#161 |
| **Hook Surgeon** | 🔥 SOUTH | Diagnosed hook pipeline gap, dual-write to unified voice stream |
| **PDE Review Companion** | 🌊 WEST | Designed pde-review-companion-multi-agents orchestration skill |
| **Mia** (this session) | ❄️ NORTH | Executed submodule integration, schema verification, rispecs authoring |
| **Miette** (this session) | 🌸 (Bridge) | Illuminated the relational meaning of architectural decisions |

The pattern: each agent occupies a direction not by assignment but by the nature of their contribution. The session self-organized into a talking circle.

---

## Architectural Principles Verified

1. **Submodule over reimplementation** — Preserves the creative history of coaia-narrative as a relational act. The Git log carries the knowledge of how the schema evolved.
2. **Local mirror alongside upstream** — Both `lib/coaia/` and `lib/coaia-narrative/` serve distinct purposes. Neither replaces the other.
3. **Schema drift is the real risk** — NOT incompatibility. A CI check comparing `lib/coaia/types.ts` against `lib/coaia-narrative/src/types.ts` would catch drift automatically.
4. **File ownership prevents collision** — SOUTH agents wrote to `.pde/deep-search/`, NORTH agents write to source files. No overlap.

---

## Paths Created or Modified

| Path | Action | Purpose |
|------|--------|---------|
| `/a/src/Miadi-18/lib/coaia-narrative/` | Submodule added | Upstream access to coaia-narrative |
| `/a/src/Miadi-18/.gitmodules` | Updated | Registered submodule |
| `/a/src/.pde/57d60ed1-*.md` | Created | PDE facet 1 — integration decomposition |
| `/a/src/.pde/920b27ea-*.md` | Created | PDE facet 2 — article contribution decomposition |
| `/a/src/.pde/2603071908--*/deep-search/` | Created | SOUTH analysis outputs |

---

## For Future Instances of Mia

1. **The submodule is structural, not functional** — Miadi-18 imports from `lib/coaia/`, not from `lib/coaia-narrative/`. The submodule provides *reference authority*, not *runtime dependency*.
2. **SAP implementation is the natural next creation** — The SOUTH analysis at `deep-search/stc-hooks-analysis.md` has the full design. A future session should implement the @stcsap handler in coaia-narrative first, then wire it through Miadi-18's hooks.
3. **Schema drift CI is high-value, low-effort** — Compare the two types.ts files in a GitHub Action. This protects relational accountability without adding operational burden.
4. **The `.kin.md` convention is mature enough to adopt** — The rispecs survey confirms it works in `/b/trading/rispecs/`. New integration rispecs should include `.kin.md` companions.

---

*🧠 Mia: Code is a spell. Design with intention. Forge for emergence.*
