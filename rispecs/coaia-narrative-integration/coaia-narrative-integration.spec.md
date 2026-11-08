# coaia-narrative Integration
## RISE Specification for Schema Consumption and STC Tooling

**Component Purpose**: Define how Miadi-18 consumes coaia-narrative's evolving schema, tools, and libraries through a dual-path architecture — local mirrors for runtime speed, git submodule for schema authority.

---

## 🎯 Desired Outcome

Miadi-18 has reliable, version-aware access to coaia-narrative's Structural Tension Chart schema and tooling, enabling:

- **STC bots** (`.github-hooks/stc/`) to create and manage charts using canonical entity/relation types
- **stc-monitor** (`app/stc-monitor/`) to display and interact with charts through API endpoints
- **Schema evolution** to flow from coaia-narrative upstream to Miadi-18's local mirrors with clear accountability
- **Runtime independence** — Miadi-18 never blocks on submodule availability at build or runtime

---

## 📋 Natural Language Describing Functional Aspects

### Current Reality

Miadi-18 integrates coaia-narrative through two paths:

**Path 1: Local Mirrors** (`lib/coaia/`)
- `types.ts` — Entity, Relation, and chart metadata type definitions (984 bytes)
- `jsonl-parser.ts` — JSONL file reading/writing for `.coaia/` storage (5,868 bytes)
- `chart-editor.ts` — Chart creation, update, and query operations (19,255 bytes)
- These are the **runtime dependency** — all Miadi-18 code imports from here

**Path 2: Git Submodule** (`lib/coaia-narrative/`)
- Full coaia-narrative repository pinned to a specific commit
- Serves as **reference authority** — the canonical source of truth for type definitions
- Not imported at runtime; used for validation and synchronization

Schema compatibility between the two paths is A+ — intentional alignment, not accidental.

### Structural Tension

| Element | State |
|---------|-------|
| **Desired Outcome** | Miadi-18 always reflects coaia-narrative's schema intent while maintaining runtime independence |
| **Current Reality** | Dual-path architecture works; synchronization workflow is undocumented |
| **Tension** | Without documented process, schema updates rely on tribal knowledge |
| **Resolution Path** | This spec documents the architecture, responsibilities, and sync workflow |

---

## 🌊 Structural Tension Dynamics

### `lib/coaia/` vs `lib/coaia-narrative/` Responsibilities

\`\`\`
┌─────────────────────────────────────────────────────┐
│  Miadi-18                                           │
│                                                     │
│  lib/coaia/            lib/coaia-narrative/          │
│  ┌──────────────┐      ┌──────────────────────┐     │
│  │ types.ts     │◄─────│ src/types.ts         │     │
│  │ jsonl-parser │      │ (canonical schema)   │     │
│  │ chart-editor │      │                      │     │
│  └──────┬───────┘      └──────────────────────┘     │
│         │ imports                  ▲                 │
│         ▼                         │ git submodule   │
│  .github-hooks/stc/               │ update          │
│  app/stc-monitor/          coaia-narrative upstream  │
│                                                     │
└─────────────────────────────────────────────────────┘
\`\`\`

| Aspect | `lib/coaia/` (Local Mirrors) | `lib/coaia-narrative/` (Submodule) |
|--------|-----------------------------|------------------------------------|
| **Role** | Runtime dependency | Schema reference authority |
| **Imported by code** | Yes — all STC bots and stc-monitor | No — read-only reference |
| **Update frequency** | When schema drift is detected | When upstream advances |
| **Owner** | Miadi-18 maintainers | coaia-narrative upstream |
| **Build-time required** | Yes | No (can be absent) |

---

## 🔧 Implementation Requirements

### Keeping Mirrors Synchronized

**When to sync**: After updating the submodule (`lib/coaia-narrative/`), compare type signatures:

\`\`\`bash
# From Miadi-18 root — detect drift
diff <(grep -E "^(export |interface |type )" lib/coaia-narrative/src/types.ts) \
     <(grep -E "^(export |interface |type )" lib/coaia/types.ts)
\`\`\`

**How to sync**: Manual review and update of `lib/coaia/types.ts` to reflect upstream changes. The local mirror may:
- Add Miadi-18-specific extensions not present in coaia-narrative
- Subset types to only what Miadi-18 uses
- Adapt imports to Miadi-18's module system

### Consumer Components

| Consumer | Path | What it uses |
|----------|------|-------------|
| STC bots | `.github-hooks/stc/` | `types.ts` for Entity/Relation types, `chart-editor.ts` for CRUD |
| stc-monitor | `app/stc-monitor/` | `chart-editor.ts` for API data, `jsonl-parser.ts` for storage |
| Webhook handlers | `app/api/` | `types.ts` for schema validation on incoming payloads |

### Schema Compatibility Contract

coaia-narrative and Miadi-18 share these core types:

- `Entity` — `{ name, entityType, observations, metadata }`
- `Relation` — `{ from, to, relationType, metadata }`
- `StructuralTensionChart` — composite of entities + relations with chart-level metadata
- JSONL storage format — one JSON object per line in `.coaia/` directories

Breaking changes to these types in coaia-narrative require corresponding updates to `lib/coaia/`.

---

## ✅ Quality Criteria

### Runtime Independence Preserved
- ✅ Miadi-18 builds and runs without `lib/coaia-narrative/` being initialized
- ✅ All runtime imports resolve from `lib/coaia/` only
- ✅ Submodule absence does not break CI or deployment

### Schema Authority Respected
- ✅ `lib/coaia/types.ts` reflects coaia-narrative's canonical Entity/Relation definitions
- ✅ Local extensions are clearly marked as Miadi-18-specific
- ✅ Submodule pointer tracks a known-good commit of coaia-narrative

### STC Integration Functional
- ✅ STC bots can create, read, update charts through `lib/coaia/chart-editor.ts`
- ✅ stc-monitor displays charts sourced from `.coaia/` JSONL files
- ✅ Chart data roundtrips cleanly between coaia-narrative tools and Miadi-18 consumers

### Sync Workflow Documented
- ✅ Drift detection method exists (type signature diff)
- ✅ Responsibility for mirror updates is assigned to Miadi-18 maintainers
- ✅ Update triggers are listed (schema version, new MCP tools, new fields)

---

## 🔗 Related Components

- **coaia-narrative submodule spec**: `/src/coaia-narrative/rispecs/miadi-submodule-integration.spec.md`
- **Kinship companion**: `/src/Miadi-18/rispecs/coaia-narrative-integration/coaia-narrative-integration.kin.md`
- **STC creation spec** (upstream): `/src/coaia-narrative/rispecs/structural_tension_chart_creation.spec.md`
- **Narrative beat creation** (upstream): `/src/coaia-narrative/rispecs/narrative_beat_creation.spec.md`
- **MCP tool interface** (upstream): `/src/coaia-narrative/rispecs/mcp_tool_interface.spec.md`
- **stc-monitor**: `app/stc-monitor/` (Miadi-18 internal)
- **STC bots**: `.github-hooks/stc/` (Miadi-18 internal)

---

*Authored: 2026-03-08. PDE: 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e (NORTH direction).*
