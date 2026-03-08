# Facet 2 Deep-Search Findings — Rispecs + Skills + Partner

**PDE UUID**: 0d8de795-5e39-4b5e-b333-cf870bd815ee
**Completed**: 2026-03-06

## Existing Patterns Found

### Three PDE Systems (Fragmented)
1. **miadi-code/src/pde/** — v1.0, pattern-based, `DecomposedPrompt` type (5-layer)
2. **miadi-code/src/mcp-pde/** — v0.1, LLM-driven, `DecompositionResult` type (canonical)
3. **rispecs/miadi-code-pde/** — proposed server consolidation spec

### Three-Universe Framework (Operational)
- Location: `miadi-code/src/universes/processor.ts`
- Types: `Universe`, `ThreeUniverseState`, `UniversePerspective`
- Pattern: All events through Engineer/Ceremony/Story lenses
- Available for structural validation via `processThreeUniverse()`

### STC Implementation (Structural Reference)
- Location: `miadi-code/src/stc/`
- Types: `STCChart`, `STCActionStep`, `STCNarrativeBeat`
- Pattern: Observation + Action + Goal tracking with Git auto-commit

### PromptValidation (Partial)
- Location: `miadi-code/src/prompt/intelligence.ts`
- Existing: `PromptValidation`, `ValidationIssue`, `PromptConstraint`
- Missing: No reactive pattern detection, no three-universe cross-check storage

## Structural Tension

**Current Reality**: Three incompatible PDE systems, manual structural validation, no Redis indexing, skills at v1
**Desired Outcome**: Unified DecompositionResult type, auto-validation pipeline, Redis-indexed, skills at v2

## Type Consolidation Key Decision
- `DecompositionResult` (mcp-pde) becomes canonical everywhere
- `DecomposedPrompt` (pde/) deprecated but kept for backward compat
- New `StructuralValidation` schema codified from rispec proposal

## Rispecs Survey Summary
- 100+ specs across repository
- Primary format: `.spec.md` with kebab-case directories
- RISE sections: R, I, S, E with Desired Outcome + Structural Tension
- Numbered prefixes for multi-part: `00-master.spec.md`, `01-*.spec.md`
- Cross-references via "Related Specifications" tables and parent README

## Skill v2 Evolution Path
- rise-pde-session v2: Atomic decompose-and-store, validation pre-loaded
- pde-review-companion v2: Reads from Redis, structural validation complete
- rise-pde-session-multi-agents v2: Enriched context from Redis for all phases
