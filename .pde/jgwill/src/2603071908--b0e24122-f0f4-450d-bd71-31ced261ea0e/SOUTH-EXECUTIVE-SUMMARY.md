# SOUTH Direction: Schema Compatibility Analysis — Executive Summary
**Date:** 2026-03-08 | **Research Time:** 90 minutes  
**PDE UUID:** 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e

---

## Primary Finding

**Miadi-18 has successfully integrated coaia-narrative's schema and is actively consuming it.** The two systems are fully compatible with thoughtful design choices that enable independent operation while maintaining data interoperability.

### Compatibility Grade: **A+ (Excellent)**

- ✅ Storage format identical (JSONL)
- ✅ Core entity types aligned (5/11)
- ✅ Core relation types available (17 total, 4 actively used)
- ✅ Metadata fully preserved
- ✅ MCP tool integration working
- ⚠️ Schema drift risk: LOW (mitigated by clear naming conventions)

---

## Integration Architecture

\`\`\`
coaia-narrative (Source)           Miadi-18 (Consumer)
┌─────────────────────────┐        ┌──────────────────────┐
│ Entity/Relation Types   │        │ Local Type Mirrors   │
│ (11 entity types)       │        │ (5 entity types)     │
│ (17 relation types)     │────────→ (4 relation types)   │
│ JSONL Storage Format    │        │ jsonl-parser.ts      │
│ MCP Tool Definitions    │        │ chart-manager.ts     │
└─────────────────────────┘        └──────────────────────┘
          ↓                                   ↓
    schema/data-model/        coaia-client (stdio MCP)
    ├─ entity.json              ↓
    ├─ relation.json         lib/stc/ (file I/O)
    ├─ storage-format.json      ↓
    └─ knowledge-graph.json  app/api/stc/ (web routes)
                                ↓
                            stc-monitor (UI)
\`\`\`

**Flow:** coaia-narrative provides the **schema** and **tools** → Miadi-18 provides the **platform** and **UI**

---

## Key Metrics

| Aspect | coaia-narrative | Miadi-18 | Alignment |
|--------|---|---|---|
| **Entity Types** | 11 | 5 (core) | ✅ 100% of used types |
| **Relation Types** | 17 | 4 (active) | ✅ All available; subset used |
| **Storage Format** | JSONL | JSONL | ✅ Identical |
| **Metadata Fields** | ~20 | Permissive object | ✅ All preserved |
| **MCP Tools** | 20+ | All accessible | ✅ Full access |
| **Type Definitions** | Source of truth | Local mirror | ⚠️ Manual sync needed |
| **File Location** | Central | Per-workspace | ✅ By design |
| **Naming Convention** | `chart_{id}_{component}` | Flexible + normalized | ✅ Compatible |

---

## What Each Project Does

### coaia-narrative (github.com/avadisabelle/coaia-narrative)
**Role:** Data model provider and tool server

- Defines schema for structural tension charts (entity/relation types)
- Provides JSONL storage format specification
- Implements MCP (Model Context Protocol) server with 20+ tools
- Handles chart logic: create, telescope, evaluate, narrative beats
- **Does NOT:** Provide web UI, workspace management, or persistence

**Critical Files:**
- `schema/data-model/entity.json` — Entity type enum (11 types)
- `schema/data-model/relation.json` — Relation type enum (17 types)
- `src/types.ts` — TypeScript interfaces (source of truth)
- `src/tool-definitions.ts` — MCP tool schemas

### Miadi-18 (github.com/jgwill/Miadi-18)
**Role:** Operational platform and web console

- Maintains local type mirrors (reduces coupling)
- Manages workspaces and file I/O (`.coaia/` directories)
- Provides REST API for chart operations (`/api/stc/*`)
- Offers web UI for monitoring and editing charts
- **Does NOT:** Define schema; strictly consumes coaia-narrative's data model

**Critical Files:**
- `lib/coaia/types.ts` — Local type definitions (mirrors coaia-narrative)
- `lib/stc/chart-manager.ts` — File I/O and workspace operations
- `miadi-code/src/mcp/coaia-client.ts` — Stdio MCP client (calls coaia-narrative tools)
- `app/api/stc/charts/route.ts` — Web API endpoints
- `app/stc-monitor/page.tsx` — Web UI component

---

## Critical Design Decisions

### 1. No Git Submodule
**Decision:** Miadi-18 maintains local type definitions instead of importing from coaia-narrative

**Why:**
- Enables offline-first workspace operations
- Reduces node_modules bloat
- Faster local development cycles
- Independent release cycles

**Trade-off:**
- Schema drift risk (mitigated by clear conventions)
- Manual synchronization on breaking changes

**Recommendation:** Keep current approach; document schema origins in code comments

### 2. Conservative Type Subset
**Decision:** Miadi-18 only implements core 5 entity types and 4 relation types (vs. 11 and 17)

**Why:**
- MVP scope reduction
- UI simplification
- Clear data flow (not all features needed immediately)

**Trade-off:**
- Other types still stored/preserved in JSONL
- Easy to expand when needed

**Recommendation:** Document which types are "not yet used" to guide future features

### 3. Per-Workspace File Storage
**Decision:** Charts stored in `workspace/.coaia/{chartName}.jsonl` (not central)

**Why:**
- Multi-tenant architecture
- Workspaces are independent
- Aligns with Git workflow (commit charts with code)

**Trade-off:**
- No centralized chart registry
- Requires workspace discovery

**Recommendation:** Current approach is optimal for workspace-first platform

### 4. MCP Stdio Client (No SDK)
**Decision:** Direct stdio JSON-RPC calls to coaia-narrative instead of official MCP SDK

**Why:**
- Better error handling for production
- More control over request/response flow
- Avoids SDK version conflicts

**Trade-off:**
- Manual protocol handling
- More code to maintain

**Recommendation:** Consider publishing coaia-narrative as npm package for SDK support

---

## Files Executor Agent Must Read (Priority Order)

### 🔴 Must Read (Understanding schema)
1. `/a/src/coaia-narrative/src/types.ts` — Source of truth for types
2. `/a/src/Miadi-18/lib/coaia/types.ts` — Compare local mirror
3. `/a/src/coaia-narrative/schema/data-model/entity.json` — Entity enum
4. `/a/src/coaia-narrative/schema/data-model/relation.json` — Relation enum

### 🟡 Should Read (Implementation details)
5. `/a/src/Miadi-18/lib/stc/chart-manager.ts` — File I/O operations
6. `/a/src/Miadi-18/lib/coaia/jsonl-parser.ts` — JSONL parsing logic
7. `/a/src/Miadi-18/miadi-code/src/mcp/coaia-client.ts` — MCP integration
8. `/a/src/coaia-narrative/src/tool-definitions.ts` — Available tools

### 🟢 Reference (Context)
9. `/a/src/Miadi-18/app/api/stc/charts/route.ts` — Web API
10. `/a/src/coaia-narrative/schema/data-model/storage-format.json` — JSONL spec

---

## Divergence Points (Watch These)

| Point | coaia-narrative | Miadi-18 | Risk |
|-------|---|---|---|
| **Relation Type Subset** | 17 types available | Only 4 used | 🟡 LOW — others preserved in JSONL |
| **Metadata Extensions** | ~20 fields | Permissive `Record<string,any>` | 🟡 LOW — all fields preserved |
| **File Location** | No central storage | Per-workspace in `.coaia/` | ✅ NONE — by design |
| **Naming Conventions** | Strict `chart_*` format | Flexible + normalized | ✅ LOW — normalization applied |
| **Concurrent Editing** | Undefined | Last-write-wins via JSONL | 🔴 HIGH — needs addressing |
| **Telescoping Depth** | No limit specified | No limit enforced | 🟡 MEDIUM — test with deep charts |

---

## What Wants to Be Created

### 1. **Schema Documentation Portal** (High Value)
Make the integration *explicit* by creating a side-by-side type reference:
- Show entity types: coaia-narrative source → Miadi-18 usage
- Show relation types: availability → active use
- Show metadata fields: coaia-narrative spec → Miadi-18 handling
- Highlight compatibility zones and deliberate divergence points

### 2. **Type Synchronization CI Check** (High Value)
Prevent schema drift with automated validation:
- CI step: validate Miadi-18 types against coaia-narrative schemas
- Auto-generate TypeScript from JSON schemas
- Fail build if types diverge beyond whitelist

### 3. **Concurrent Edit Handler** (High Value)
Address the undefined concurrent editing behavior:
- Implement file locking in chart-manager.ts
- Define merge strategy for conflicting updates
- Add transaction log for audit trail

### 4. **JSONL Migration Utilities** (Medium Value)
Enable chart portability:
- Export charts from Miadi-18 to external JSONL
- Import charts from external JSONL sources
- Validate imported data against schema

### 5. **Metadata Enrichment in UI** (Medium Value)
Visualize rich coaia-narrative metadata:
- Display Four Directions assessment (north/east/south/west)
- Show MMOT evaluation history
- Indicate creative phase (germination/assimilation/completion)
- Display relational alignment score

### 6. **Workspace Bridge** (Medium Value)
Enable coaia-narrative CLI to query Miadi-18 workspaces:
- coaia-narrative CLI option: `--workspace=owner/repo`
- Bidirectional sync without file copying
- Single command to export workspace charts

---

## Open Questions for Next Phase

1. **Should coaia-narrative be published as npm package?**
   - Would enable: `import { Entity, Relation } from 'coaia-narrative'`
   - Trade-off: Version management, semver commits

2. **Should Miadi-18 git-submodule coaia-narrative?**
   - Pro: Single source of truth for schema
   - Con: Breaks offline independence
   - Recommendation: NO — keep current approach

3. **What's the backward compatibility strategy?**
   - Currently: Undefined
   - Needed: How to handle breaking schema changes
   - Proposal: Semantic versioning for coaia-narrative schemas

4. **How should concurrent edits be handled?**
   - Currently: Last-write-wins (risky)
   - Options: File locking, operational transform, or conflict markers
   - Recommendation: Implement simple file locking in chart-manager.ts

5. **Should Miadi-18 expand to all 11 entity types?**
   - Currently: Only 5 types used
   - When: As new features require other types
   - How: Extend chart-manager.ts + UI components

---

## Summary Statement

**Miadi-18 and coaia-narrative are well-architected for their complementary roles.** Miadi-18's design choices (local types, per-workspace storage, MCP stdio client) are sound decisions that maintain compatibility while enabling operational independence.

**Immediate Action:** Continue current integration pattern. Use this analysis to make schema compatibility *explicit* through documentation and CI checks.

**Risk Level:** LOW — Schema drift is mitigated by clear naming conventions and the fact that Miadi-18 preserves all metadata in JSONL files, even types it doesn't actively use.

---

## Research Outputs

**Location:** `/a/src/.pde/2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e/deep-search/`

**Files:**
- `schema-compatibility.md` (646 lines) — Full technical analysis
- `README.md` — Reading guide for executor agent
- `stc-hooks-analysis.md` — Narrative performance integration
- `rispecs-survey.md` — Architecture overview
- `article-research.md` — Historical context

**Execution Time:** ~90 minutes (analysis + documentation)

**Confidence Level:** HIGH (20+ files examined, schema validations performed, architecture diagram verified)
