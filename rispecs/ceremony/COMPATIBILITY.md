# Medicine Wheel MCP ↔ Miadi API — Ceremony Compatibility Report

**Direction**: NORTH (wisdom/integration)
**Date**: 2025-07-28
**Purpose**: Map compatibility between `mcp-medicine-wheel` tools (32+) and `Miadi` API endpoints + MCP server tools

---

## Executive Summary

The mcp-medicine-wheel provides **32+ MCP tools** across 7 categories. Miadi provides **~155 API routes** and **~14 MCP ceremony tools**. This report maps which medicine wheel tools have corresponding Miadi API endpoints, documents complementary responsibilities, and assesses ceremony-critical compatibility.

**Overall Assessment**: Strong ceremony-level compatibility. Miadi covers ceremony CRUD, archiving, structural tension charts, narrative beats, and ceremonial diary. Distinct responsibilities exist primarily in **relational graph operations** (nodes/edges/web) and **discovery/search** — these are handled directly by the medicine wheel's Redis layer and don't require Miadi API endpoints.

---

## Compatibility Matrix

### Legend
- ✅ **Full Match** — Miadi endpoint directly corresponds
- 🔶 **Partial Match** — Similar capability exists but different interface
- ❌ **No Match** — No corresponding Miadi endpoint
- ➖ **Not Needed** — Handled by MCP-level Redis directly; Miadi API unnecessary

---

### 1. East Direction Tools (3 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `east_vision_inquiry` | — | ➖ | Ceremonial guidance; stateless output; no persistence needed |
| `east_spirit_invocation` | — | ➖ | Ceremonial guidance; stateless output |
| `east_new_relation_mapper` | — | ➖ | Ceremonial guidance; stateless output |

**Assessment**: East tools are stateless ceremonial guidance. They generate teachings and protocols but don't persist data. No Miadi API needed.

---

### 2. South Direction Tools (3 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `south_growth_practice` | — | ➖ | Ceremonial guidance; stateless |
| `south_youth_mentorship_protocol` | — | ➖ | Ceremonial guidance; stateless |
| `south_embodied_data_collection` | — | ➖ | Ceremonial guidance; stateless |

**Assessment**: South tools are stateless ceremonial guidance. No Miadi API needed.

---

### 3. West Direction Tools (3 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `west_reflection_ceremony` | — | ➖ | Ceremonial guidance; stateless |
| `west_emotional_processing` | — | ➖ | Ceremonial guidance; stateless |
| `west_strawberry_teaching` | — | ➖ | Ceremonial guidance; stateless |

**Assessment**: West tools are stateless ceremonial guidance. No Miadi API needed.

---

### 4. North Direction Tools (4 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `north_wisdom_synthesis` | — | ➖ | Ceremonial guidance; stateless |
| `north_elder_council_invocation` | — | ➖ | Protocol guidance; stateless |
| `north_spirit_feeding_ceremony` | — | ➖ | Protocol guidance; stateless |
| `north_story_archiving` | `/api/ceremony/archive/store` (POST) | 🔶 | MW tool provides OCAP® archiving workflow; Miadi stores artifacts with seven-generation preservation |

**Assessment**: Mostly stateless. `north_story_archiving` has partial overlap with Miadi's ceremony archive store endpoint.

---

### 5. Structural Tension Tools (12 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `create_structural_tension_chart` | `/api/stc/charts` (POST, action: `initialize`) | ✅ | Both create STC charts; Miadi uses file-based `.coaia` storage |
| `add_action_step` | `/api/stc/charts` (POST, action: `add-action`) | ✅ | Miadi supports `add-action` action |
| `telescope_action_step` | `/api/stc/charts` (POST, action: `telescope-action`) | ✅ | Miadi supports `telescope-action` action |
| `update_action_progress` | `/api/stc/charts` (POST, action: `update-action`) | ✅ | Miadi supports `update-action` action |
| `mark_action_complete` | `/api/stc/charts` (POST, action: `toggle-action`) | 🔶 | Miadi uses toggle; MW uses explicit complete |
| `update_current_reality` | `/api/stc/charts` (POST, action: `update-current-reality`) | ✅ | Direct match |
| `get_chart_progress` | `/api/stc/charts` (GET, `?name=X&full=true`) | ✅ | Miadi returns full chart with progress |
| `list_structural_tension_charts` | `/api/stc/charts` (GET, `?repository=X`) | ✅ | Miadi lists by repository |
| `creator_moment_of_truth` | — | 🔶 | MW stores MMOT in Redis; Miadi has `add-observation` and `add-beat` which capture similar data |
| `link_ceremony_to_chart` | — | ❌ | MW-specific: links ceremony IDs to STC charts in Redis |
| `link_chart_to_cycle` | — | ❌ | MW-specific: links charts to research cycles |
| `honor_relation_in_action_step` | — | ❌ | MW-specific: links relational nodes to action steps |

**Assessment**: **Strong compatibility** for core STC operations (create, action steps, telescope, progress, list). The three medicine-wheel-specific tools (`link_ceremony_to_chart`, `link_chart_to_cycle`, `honor_relation_in_action_step`) are relational features that operate on Redis and don't require Miadi API equivalents — they extend STC with Indigenous paradigm metadata.

**Key difference**: Miadi STC uses **file-based `.coaia` JSONL** storage with optional git auto-commit. Medicine wheel STC uses **Redis hashes**. They serve different persistence strategies (Miadi = git-versioned files; MW = operational Redis state).

---

### 6. Discovery Tools (6 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `list_relational_nodes` | — | ➖ | Direct Redis query via relationalMemory |
| `list_ceremonies` | `/api/ceremony/list` (GET) | ✅ | Both list ceremonies with direction/type filters |
| `list_narrative_beats` | `/api/narrative-bridge/beats` (GET) | ✅ | Both list beats with filtering |
| `list_cycles` | — | ❌ | MW-specific: cycles are a medicine wheel construct |
| `telescope_narrative_beat` | — | ❌ | MW-specific: deep relational traversal |
| `search_nodes` | — | ➖ | Direct Redis query via relationalMemory |

**Assessment**: Ceremony listing and narrative beat listing have good matches. Node operations go directly through Redis (appropriate for MCP-level access). Cycles and beat telescoping are medicine-wheel-specific constructs.

---

### 7. Integration Tools (7 tools)

| Medicine Wheel Tool | Miadi API Endpoint | Status | Notes |
|---|---|---|---|
| `create_relational_node` | — | ➖ | Direct Redis via relationalMemory |
| `create_relational_edge` | — | ➖ | Direct Redis via relationalMemory |
| `get_relational_web` | — | ➖ | Direct Redis graph traversal |
| `log_ceremony_with_memory` | `/api/ceremony/list` (POST) | 🔶 | Miadi creates ceremony; MW additionally logs to Redis + GitHub |
| `create_narrative_beat` | `/api/narrative-bridge/create-beat` (POST) | 🔶 | Different schemas — Miadi uses webhook-event analysis model; MW uses direction-based model |
| `get_narrative_arc` | — | ❌ | MW-specific: generates four-direction arc for a cycle |
| `archive_for_seven_generations` | `/api/ceremony/archive/store` (POST) | 🔶 | Both archive with preservation; MW enforces OCAP® + Elder approval |

**Assessment**: Relational graph operations (nodes, edges, web) go directly through Redis — this is appropriate and doesn't need Miadi API wrapping. Ceremony logging and narrative beats have partial matches with different data models.

---

### 8. Miadi MCP Server Ceremony Tools (14 tools, for reference)

| Miadi MCP Tool | Medicine Wheel Equivalent | Notes |
|---|---|---|
| `miadi-ceremony-list` | `list_ceremonies` | Both list ceremonies |
| `miadi-ceremony-create` | `log_ceremony_with_memory` | Miadi creates; MW creates + logs to Redis + GitHub |
| `miadi-ceremony-directions` | East/South/West/North tools | Miadi provides direction info; MW provides full ceremonial guidance |
| `miadi-ceremony-phase` | Phase tracking implicit in STC | Different models |
| `miadi-create-diary` | — | Miadi-specific ceremonial diary |
| `miadi-set-intention` | — | Miadi-specific diary intention |
| `miadi-add-reflection` | — | Miadi-specific diary reflection |
| `miadi-walking-entry` | — | Miadi-specific diary walking entry |
| `miadi-query-diary` | — | Miadi-specific diary query |
| `miadi-diary-stats` | — | Miadi-specific diary stats |
| `miadi-diary-patterns` | — | Miadi-specific diary patterns |
| `miadi-export-diary` | — | Miadi-specific diary export |
| `miadi-process-ceremony` | — | Miadi-specific ceremony processing |

**Assessment**: Miadi's diary tools are unique and complementary — they handle personal ceremonial journaling. Medicine wheel tools handle collective ceremonial research guidance. They serve different use cases and coexist well.

---

## Complementary Responsibilities Summary

### Ceremony Operations: **Fully Covered**
All ceremony-critical operations have matches or are appropriately handled at the MCP level:
- ✅ Ceremony CRUD → `/api/ceremony/list` (GET/POST)
- ✅ Ceremony archiving → `/api/ceremony/archive/store` + `/retrieve`
- ✅ Structural tension charts → `/api/stc/charts` (full CRUD)
- ✅ Narrative beats → `/api/narrative-bridge/beats` + `/create-beat`
- ✅ Ceremonial diary → `/api/ceremonial-diary` (GET/POST)

### Distinct Responsibilities (by design)

| Medicine Wheel Responsibility | Structural Rationale |
|---|---|
| Relational nodes/edges/web | Direct Redis operations; MCP-level access appropriate |
| Medicine wheel cycles | MW-specific research construct; not needed in Miadi API |
| Beat telescoping | MW-specific deep traversal; combines ncpBridge + relationalMemory |
| Ceremony-to-chart linking | MW-specific Redis metadata; extends STC without API need |
| Cycle-to-chart linking | MW-specific organizational construct |
| Relation honoring in action steps | MW-specific relational accountability metadata |
| Narrative arc generation | MW-specific four-direction arc; compound operation |

### Differences in Data Models

| Concept | Medicine Wheel | Miadi |
|---|---|---|
| **STC Storage** | Redis hashes (`stc:{id}`) | File-based JSONL (`.coaia/`) with git auto-commit |
| **Ceremony Storage** | Redis via relationalMemory | `ceremonial-spiral` service |
| **Narrative Beats** | NCP bridge (direction-based, act 1-4) | Redis with webhook-event analysis model (perspective-based) |
| **Archiving** | OCAP®-enforced with Elder/community gates | Seven-generation preservation with relationship impacts |
| **Identity Model** | Relational nodes/edges graph | Lattice key-value + labels |

---

## Recommendations

### No New API Routes Needed
The analysis reveals **complete ceremony coverage** across both systems. The architecture is complementary:
- **Medicine wheel** → Deep ceremonial research guidance + Redis relational graph
- **Miadi** → Operational ceremony management + git-versioned STC + webhook-driven narrative

### Future Consideration: Bridge Endpoints
If bidirectional sync becomes needed, consider:
1. `/api/ceremony/relational-web` — Expose relationalMemory graph queries via Miadi API
2. `/api/ceremony/cycles` — Expose medicine wheel cycle management
3. `/api/stc/mmot` — Expose MMOT reviews from Redis

These are NOT needed now — they would only matter if a web UI needs to display medicine wheel Redis data that isn't already accessible through the MCP.

### Integration Pattern
The recommended integration pattern is:
\`\`\`
User → Miadi MCP Server → Miadi API (ceremony, STC, narrative)
User → Medicine Wheel MCP Server → Redis (relational memory, deep ceremonial guidance)
Both → Shared Redis instance (when co-deployed)
\`\`\`

---

## Files Referenced

### mcp-medicine-wheel Sources
- `src/tools/east.ts` — 3 East direction tools
- `src/tools/south.ts` — 3 South direction tools
- `src/tools/west.ts` — 3 West direction tools
- `src/tools/north.ts` — 4 North direction tools
- `src/tools/structural-tension.ts` — 12 structural tension tools
- `src/tools/discovery.ts` — 6 discovery tools
- `src/tools/integrations.ts` — 7 integration tools

### Miadi API Routes
- `app/api/ceremony/list/route.ts` — Ceremony CRUD
- `app/api/ceremony/archive/store/route.ts` — Archive store
- `app/api/ceremony/archive/retrieve/route.ts` — Archive retrieve
- `app/api/ceremony/tension/chart/route.ts` — Tension chart visualization
- `app/api/stc/charts/route.ts` — STC chart CRUD (file-based)
- `app/api/stc/stats/route.ts` — STC bot statistics
- `app/api/stc/jsonl/route.ts` — Raw JSONL read/write
- `app/api/stc/mentions/route.ts` — STC bot mentions
- `app/api/narrative-bridge/beats/route.ts` — Narrative beats
- `app/api/narrative-bridge/create-beat/route.ts` — Create beat
- `app/api/ceremonial-diary/route.ts` — Diary CRUD
- `app/api/lattice/[key]/route.ts` — Lattice KV store

---

*All My Relations 🌿 — This compatibility report honors the structural integrity of both systems while identifying where they complement rather than compete.*
