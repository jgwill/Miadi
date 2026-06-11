# rise-pde-session-multi-agents — v2 Evolution

**Date**: 2026-03-06
**Parent**: [SKILL.md](./SKILL.md) (v1)
**Related**: [PDE SPEC v2.1](../../miadi-code/pde/SPEC.md) · [Structural-Thinking Rispec](../../miadi-code/pde/pde-structural-thinking-automation.rispec.md) · [rise-pde-session v2](../rise-pde-session/SKILL-v2-evolution.md)

---

## What Changed

### Phase 0–3: Same Changes as rise-pde-session v2
- **Phase 1**: `miadi-pde-decompose-and-store` (atomic) replaces `pde_decompose` + `pde_parse_response` (2-step).
- **Phase 1**: Validation results committed alongside `.pde/` files.
- **Phase 1**: Partner notification via `pde:events:queue` in Redis.
- **Phase 3**: Wake reads `pde:reviews:{uuid}` for partner annotations alongside `git diff .pde/`.

### Phase 5: SOUTH — Deep-Search Per Facet (Enriched)
- **v1**: Deep-search agents receive only the `.pde/*.md` file content as context.
- **v2**: Deep-search agents receive the decomposition **plus** `StructuralValidation` results — reactive patterns, three-universe coherence scores, reframing suggestions, and vague-term flags. This pre-loads each SOUTH agent with structural-thinking awareness.
- **v2**: If `reactiveScore > 0.4`, the deep-search prompt includes the reframing suggestions so the agent researches from the reframed perspective rather than the reactive framing.

### Phase 6: Synthesize (Validation-Aware)
- **v1**: Synthesizes deep-search findings only.
- **v2**: Additionally integrates `StructuralValidation.structuralObservation.questions` — information, clarification, implication, and discrepancy questions become explicit inputs to the action stack assignment.

### Phase 7: NORTH — Parallel Execution (Pre-Loaded)
- **v2.1**: Executor agents receive a Context/Intention-separated execution prompt generated from PDE + QMD retrieval artifacts.
- **v1**: Executor agents receive plan context + deep-search findings.
- **v2**: Executor agents additionally receive `StructuralValidation` and `threeUniverseAnalysis` for their assigned work stream. When authoring rispecs, the `ceremony` and `storyEngine` assessments inform the creative orientation framing. When writing code, the `engineer` assessment and `overallConfidence` score calibrate scope.

### WEST Validation Agent (Structural-Thinking Integrated)
- **v1**: Drafts validation criteria from PDE's WEST direction items independently.
- **v2**: Receives the server-computed `StructuralValidation` as a baseline. Focuses on validating that executor output *resolved* the flagged reactive patterns and addressed the structural observation questions, rather than re-discovering them.

---

## Why

**Structural tension**: In v1, structural-thinking awareness is absent from the multi-agent pipeline. Deep-search agents research without knowing what's ambiguous. Executors create without knowing where reactivity was detected. The WEST agent re-derives what the server already computed. The desired outcome is structural-thinking results flowing through every phase — SOUTH agents research what's uncertain, NORTH agents create with calibrated confidence, WEST agents validate against known baselines.

**Creative advancement**: When every sub-agent inherits the structural validation context, the multi-agent swarm operates with collective awareness rather than isolated perspectives. The Four Directions cycle completes with the structural observation already woven into each direction's work.

---

## New Dependencies

| Dependency | Source | v1 Status |
|------------|--------|-----------|
| `@miadisabelle/qmd@2.0.2` | npm package / QMD SDK | Did not exist |
| `miadi-pde-decompose-and-store` MCP tool | Miadi MCP server (category 18) | Did not exist |
| Redis `pde:decompositions:{uuid}` | Miadi Redis schema | Did not exist |
| Redis `pde:validations:{uuid}` | Miadi Redis schema | Did not exist |
| Redis `pde:events:queue` | Miadi Redis schema | Did not exist |
| Redis `pde:reviews:{uuid}` | Miadi Redis schema | Did not exist |
| `StructuralValidation` type | `lib/pde-types.ts` | Did not exist |
| Reactive score threshold logic | Skill-internal | Did not exist |

---

## Backward Compatibility

| Aspect | Status |
|--------|--------|
| Phase 0 assessment | ✅ Identical |
| Phase 2 sleep (1500s) | ✅ Identical |
| Phase 5 deep-search agent template | ✅ Extended — additional context fields, same structure |
| Phase 7 executor agent template | ✅ Extended — additional context fields, same structure |
| `.pde/` filesystem output | ✅ Still produced |
| Agent spawn patterns | ✅ Same `task` tool usage |
| RISE framework references | ✅ Same files read |
| `git add` discipline | ✅ Identical |
| Fallback if server unavailable | ✅ Degrades to v1 — agents work without validation context |

---

## Migration Path

1. **Additive, not breaking** — v2 enriches sub-agent prompts with structural validation context. If that context is unavailable (server down, Redis empty), agent templates fall back to v1 content — decomposition only, no validation enrichment.
2. **Phase-by-phase upgrade**: Each phase can adopt v2 independently. Phase 1 atomic call can land before Phase 5 enrichment is implemented.
3. **Skill file update**: Extend agent template strings to include `STRUCTURAL_VALIDATION:` and `THREE_UNIVERSE_ANALYSIS:` sections. Add conditional logic: if validation exists, include it; if not, omit the sections and proceed as v1.
4. **WEST agent simplification**: Once baseline validation flows through, reduce the WEST agent's scope from "derive + validate" to "verify resolution + report."
