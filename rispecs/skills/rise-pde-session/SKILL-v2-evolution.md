# rise-pde-session — v2 Evolution

**Date**: 2026-03-06
**Parent**: [SKILL.md](./SKILL.md) (v1)
**Related**: [PDE SPEC v2.1](../../miadi-code/pde/SPEC.md) · [Structural-Thinking Rispec](../../miadi-code/pde/pde-structural-thinking-automation.rispec.md)

---

## What Changed

### Phase 0: Initial Assessment
- **Unchanged** — read input, identify context, form mental model.

### Phase 1: Decompose
- **v1**: Calls `pde_decompose` (twice), then `pde_parse_response` for each — 4+ MCP tool invocations, `.pde/` files only.
- **v2**: Calls `miadi-pde-decompose-and-store` (atomic) — single invocation returns `DecompositionResult` + `StructuralValidation` + Redis storage confirmation.
- **v2**: Validation results (reactive patterns, three-universe coherence, confidence scores) are committed alongside `.pde/` files.
- **v2**: Partner notification published to `pde:events:queue` automatically — the companion can begin reading before the human even opens the files.

### Phase 2: Mandatory Sleep
- **Unchanged** — `sleep 1500`, non-negotiable, sacred review window.

### Phase 3: Wake & Revise
- **v1**: `git diff .pde/` to see human edits.
- **v2**: Additionally reads `pde:reviews:{uuid}` for partner agent annotations that arrived during sleep.
- **v2**: Merges human file edits + partner Redis annotations into the revised plan.

### Phase 4: Execute
- **v2.1**: Before execution, prepare a QMD-grounded execution prompt packet that separates explicit lexical signal, implicit semantic intent, retrieved context, and ambiguity resolution.
- **Unchanged** — incremental execution with commits.

---

## Why

**Structural tension**: The v1 decompose phase requires multiple sequential MCP calls with no server-side persistence. The human and companion agent work from filesystem-only artifacts, disconnected from the server's validation capabilities. The desired outcome is a single atomic operation that decomposes, validates structurally, persists to Redis, and notifies the partner — all before the sleep window opens.

**Creative advancement**: When the companion agent receives pre-validated decompositions, the 25-minute review window shifts from "analyze raw output" to "refine human-in-the-loop decisions." Higher-order review emerges naturally.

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

---

## Backward Compatibility

| Aspect | Status |
|--------|--------|
| Phase 0 assessment protocol | ✅ Identical |
| Phase 2 sleep duration (1500s) | ✅ Identical |
| Phase 4 execution rules | ✅ Identical |
| `git add` discipline (no `-A`) | ✅ Identical |
| `.pde/` filesystem output | ✅ Still produced — now *also* in Redis |
| Commit message format | ✅ Identical |
| Fallback if server unavailable | ✅ Degrades to v1 `pde_decompose` path |

---

## Migration Path

1. **No breaking change** — v2 is additive. If `miadi-pde-decompose-and-store` is unavailable (server down, MCP tool not registered), the skill falls back to the v1 two-step `pde_decompose` + `pde_parse_response` sequence.
2. **Upgrade path**: Once Miadi MCP server registers category 18 PDE tools, the skill automatically uses the atomic path.
3. **Skill file update**: Replace Phase 1 instructions with the v2 atomic call. Add Phase 3 Redis read for partner annotations. No other phases change.
