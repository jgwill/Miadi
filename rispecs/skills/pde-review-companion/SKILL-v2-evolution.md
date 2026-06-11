# pde-review-companion — v2 Evolution

**Date**: 2026-03-06
**Parent**: [SKILL.md](./SKILL.md) (v1)
**Related**: [PDE SPEC v2.1](../../miadi-code/pde/SPEC.md) · [Structural-Thinking Rispec](../../miadi-code/pde/pde-structural-thinking-automation.rispec.md)

---

## What Changed

### Activation
- **v1**: Activates when `.pde/` files appear on the filesystem during a `rise-pde-session`.
- **v2**: Activates when `.pde/` files appear **or** when `pde:events:queue` publishes a decomposition event in Redis. Either trigger is sufficient.

### Reading Decompositions
- **v1**: Reads `.pde/*.md` and `.pde/*.json` from the filesystem.
- **v2**: Reads from Redis (`pde:decompositions:{uuid}` + `pde:validations:{uuid}`), enriched with structural validation scores, reactive patterns, and three-universe coherence analysis. Filesystem `.pde/` files remain available as fallback.

### Structural Validation
- **v1**: Companion must separately invoke `mcp-structural-thinking` tools to validate decomposition quality. This consumes review window time.
- **v2**: Structural validation is already complete — `StructuralValidation` object arrives alongside the decomposition. Companion focuses entirely on human-in-the-loop refinement: intent accuracy, priority ordering, ambiguity resolution.

### Sub-Agent Dispatch
- **v1**: Single-agent review only. The companion works alone with the human.
- **v2**: Can dispatch focused sub-agents for specific review tasks (e.g., "verify these file paths exist", "check if this rispec naming follows convention") using the validation context already in Redis. No separate MCP tool calls needed to provide context.

### QMD Ambiguity Review
- **v2.1**: Companion reviews the QMD grounding packet before execution, checking whether ambiguity flags are resolved, cited, or deliberately left open.
- **v2.1**: Companion should treat missing QMD excerpts as an execution-readiness gap when the prompt depends on local repository memory.

### Annotation Persistence
- **v1**: Edits happen directly to `.pde/*.md` files — visible only via `git diff`.
- **v2**: Annotations also written to `pde:reviews:{uuid}` in Redis, making them available to the main agent upon wake without requiring filesystem reads.

---

## Why

**Structural tension**: In v1, the companion spends a significant portion of the review window *producing* structural analysis rather than *reviewing* it with the human. The desired outcome is a companion that arrives already informed — structural validation complete, reactive patterns flagged, three-universe coherence scored — so the full review window serves human discernment.

**Creative advancement**: When the companion begins from validated state rather than raw output, the human-agent dialogue elevates from "what did PDE produce?" to "what does the human want to refine?" The review becomes genuinely collaborative rather than analytical.

---

## New Dependencies

| Dependency | Source | v1 Status |
|------------|--------|-----------|
| `@miadisabelle/qmd@2.0.2` | npm package / QMD SDK | Did not exist |
| Redis `pde:decompositions:{uuid}` | Miadi Redis schema | Did not exist |
| Redis `pde:validations:{uuid}` | Miadi Redis schema | Did not exist |
| Redis `pde:reviews:{uuid}` (write) | Miadi Redis schema | Did not exist |
| Redis `pde:events:queue` (subscribe) | Miadi Redis schema | Did not exist |
| `StructuralValidation` type | `lib/pde-types.ts` | Did not exist |

---

## Backward Compatibility

| Aspect | Status |
|--------|--------|
| Filesystem `.pde/` reading | ✅ Still supported as primary or fallback |
| Human edit workflow | ✅ Identical — human still edits `.pde/*.md` directly |
| Clock awareness | ✅ Still tracks remaining review time |
| "Do not implement" rule | ✅ Companion never touches source code |
| Manual structural-thinking invocation | ✅ Still possible if human requests it explicitly |

---

## Migration Path

1. **Transparent upgrade** — if Redis keys exist, use them; if not, fall back to filesystem-only v1 behavior.
2. **No skill file rewrite needed** — v2 behavior activates based on data availability, not configuration.
3. **Recommended**: Once `miadi-pde-decompose-and-store` is deployed, update SKILL.md to document the Redis-first reading path as the primary flow.
