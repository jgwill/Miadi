# SOUTH Direction Work: Schema Compatibility Analysis
**Date:** 2026-03-08 | **Status:** Complete  
**Session:** 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e

## Overview
This analysis documents the schema compatibility between **coaia-narrative** (data model provider) and **Miadi-18** (consumer platform). The key finding: **they are fully compatible and intentionally integrated**.

## Files in This Analysis

### Primary Document
- **schema-compatibility.md** (646 lines, 24KB)
  - Complete schema mapping
  - Integration architecture
  - Compatibility assessment
  - Files the executor must read (prioritized)

### Related Analysis
- **stc-hooks-analysis.md** — Narrative performance hooks in Miadi-18
- **rispecs-survey.md** — Architecture overview
- **article-research.md** — Historical context

## Key Findings (TL;DR)

### ✅ Full Compatibility
- **Storage Format**: JSONL structure identical
- **Entity Types**: Core 5 types aligned (structural_tension_chart, desired_outcome, current_reality, action_step, narrative_beat)
- **Relation Types**: Core 4 types used; all 17 available in coaia-narrative
- **Metadata**: All coaia-narrative fields preserved in Miadi-18

### Architecture
\`\`\`
coaia-narrative (MCP Server)
    ↓ stdio + JSON-RPC
Miadi-18/miadi-code/coaia-client.ts
    ↓
Miadi-18/lib/stc/ (file management)
    ↓
Miadi-18/app/api/stc/ (web API)
    ↓
Miadi-18/app/stc-monitor/ (UI)
\`\`\`

### Design Rationale
- **No submodule** — Miadi-18 maintains local types for offline-first operations
- **Parallel implementations** — Reduces coupling, enables independent development
- **Conservative scope** — Only implements 5/11 entity types, 4/17 relation types
- **Clear provenance** — Local types document origin in coaia-narrative schemas

## Reading Order for Executor Agent

**If implementing schema alignment:**
1. Read sections: Entity Types, Relation Types, Metadata Structure
2. Cross-reference: `/a/src/coaia-narrative/src/types.ts` (source of truth)
3. Compare with: `/a/src/Miadi-18/lib/coaia/types.ts` (local mirror)

**If extending chart types:**
1. Consult: Tool Definitions section
2. Available tools: API Tools table
3. Add to: `/a/src/Miadi-18/lib/stc/chart-manager.ts` for backend support

**If adding new metadata fields:**
1. Update: `/a/src/coaia-narrative/schema/data-model/entity.json`
2. Mirror in: `/a/src/Miadi-18/lib/coaia/types.ts`
3. Test with: `/a/src/Miadi-18/lib/coaia/jsonl-parser.ts`

**If building UI enhancements:**
1. Study: Four Directions metadata (north_vision, east_intention, south_emotion, west_introspection)
2. Study: MMOT evaluations metadata structure
3. Wire into: Miadi-18 chart panel components

## Critical Files for Executor

### Must Read
- `/a/src/coaia-narrative/schema/data-model/entity.json`
- `/a/src/coaia-narrative/src/types.ts`
- `/a/src/Miadi-18/lib/coaia/types.ts`
- `/a/src/Miadi-18/lib/stc/chart-manager.ts`

### Should Understand
- `/a/src/coaia-narrative/schema/data-model/storage-format.json`
- `/a/src/Miadi-18/lib/coaia/jsonl-parser.ts`
- `/a/src/Miadi-18/miadi-code/src/mcp/coaia-client.ts`

### Reference
- `/a/src/coaia-narrative/src/tool-definitions.ts` (tools reference)
- `/a/src/Miadi-18/app/api/stc/charts/route.ts` (web API)

## Divergence Points to Watch

1. **Naming Convention**: Miadi-18 allows flexible names; preserve `chart_` prefix internally
2. **Relation Subset**: Miadi-18 uses only 4/17 types; others available if features expand
3. **File Location**: coaia-narrative = central; Miadi-18 = per-workspace `.coaia/`
4. **Concurrent Access**: No file locking currently implemented
5. **Telescoping Depth**: No limit defined; verify with deeply nested charts

## What Wants to Be Created

These are *implicit* integration points ready to be made *explicit*:

### High Value
- Schema Documentation Portal (side-by-side type comparison)
- Type Synchronization CI check (auto-validate Miadi-18 against coaia-narrative)
- JSONL Migration Utilities (export/import between systems)

### Medium Value
- Workspace Bridge (coaia-narrative CLI ↔ Miadi-18 workspace queries)
- Metadata Enrichment (Four Directions + MMOT UI display in Miadi-18)
- Concurrent Edit Handler (file locking + merge strategy)

### Follow-up Work
- Publish coaia-narrative as npm package
- Consider git submodule if unified distribution needed
- Create automated schema drift detection

## Questions for Next Phase

1. **Should Miadi-18 submodule coaia-narrative?**
   - Current: No, maintains independence ✅
   - Alternative: Git submodule if unified deployment
   - Alternative: npm package if published to registry

2. **How to handle schema evolution?**
   - Current: Manual sync between projects
   - Alternative: Auto-generation from coaia-narrative schemas

3. **Should backward compatibility be guaranteed?**
   - Current: Not defined
   - Need: Migration strategy for breaking changes

4. **Concurrent chart editing?**
   - Current: Undefined; last-write-wins via JSONL
   - Need: File locking or operational transform

## Research Quality Notes

- **Depth**: Examined 20+ files across both projects
- **Sources**: Direct file reading + git module inspection
- **Cross-validation**: Types matched against schema, implementation verified
- **Coverage**: Schema, types, file I/O, API routes, MCP integration, UI layer
- **Gaps**: No tests examined; runtime behavior not traced
- **Future**: Run tests to verify serialization/deserialization round-trips

---

**For questions, refer to schema-compatibility.md or contact the research agent who created this analysis.**
