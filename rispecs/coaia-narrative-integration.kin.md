# coaia-narrative Integration — Relational Position

> Companion to `coaia-narrative-integration.spec.md` — the `.kin.md` carries *where this integration sits* relationally.

---

## 1. Lineage

### Ancestors (where this comes from)

| Ancestor | Location | What it gave |
|----------|----------|-------------|
| coaia-narrative | `/src/coaia-narrative/` | Canonical STC schema — Entity, Relation, JSONL storage, MCP tools |
| medicine-wheel-ontology-core | `/workspace/repos/jgwill/medicine-wheel/src/ontology-core/` | Four Directions ceremony structure that informs how STC phases map to directions |
| Robert Fritz structural tension | `/src/llms/llms-structural-tension-charts.txt` | Creative orientation principles — desired outcome vs current reality dynamics |
| coaia-visualization | `/src/coaia-visualization/` | Web UI patterns for rendering charts — informed stc-monitor's display approach |

### Descendants (what this may grow)

- **Automated sync tooling** — a script or CI job that detects drift between `lib/coaia-narrative/` and `lib/coaia/`
- **Shared test fixtures** — coaia-narrative could export canonical test charts that Miadi-18 validates against
- **Schema versioning protocol** — as coaia-narrative evolves, this integration may formalize semver contracts

---

## 2. Siblings

### Technical companions (same directory)

| Sibling | File | Relationship |
|---------|------|-------------|
| STC bot monitoring | `stc-bot-monitoring/STATUS.md` | Operational status of STC bots that consume `lib/coaia/` types |

### Cross-location siblings

| Sibling | Location | Relationship |
|---------|----------|-------------|
| coaia-narrative submodule spec | `/src/coaia-narrative/rispecs/miadi-submodule-integration.spec.md` | Mirror spec — documents the same integration from coaia-narrative's perspective |
| Local type mirrors | `lib/coaia/` | Runtime dependency — `types.ts`, `jsonl-parser.ts`, `chart-editor.ts` |
| STC hooks | `.github-hooks/stc/` | Primary consumer — creates/manages charts using local mirror types |
| stc-monitor | `app/stc-monitor/` | Display layer — renders charts sourced from `.coaia/` JSONL storage |
| coaia-narrative KINSHIP | `/src/coaia-narrative/KINSHIP.md` | Directory-level kinship documenting the submodule relationship |
| Miadi-18 KINSHIP | `/src/Miadi-18/KINSHIP.md` | Directory-level kinship documenting coaia-narrative as a dependency |

---

## 3. Medicine Wheel Position

This integration sits in the **WEST** — validation, reflection, accountability.

\`\`\`
              🌅 EAST — Schema Detection
              coaia-narrative evolves types
                    │
    ❄️ NORTH ───── ◉ ─────🔥 SOUTH
    Specification   │      STC bots + stc-monitor
    (this spec)     │      (runtime consumers)
                    │
              🌊 WEST — Integration Reflection
              lib/coaia/ mirrors validate
              against lib/coaia-narrative/ authority
\`\`\`

**Why WEST**: This integration is fundamentally about *reflection* — looking at coaia-narrative's schema authority and reflecting it into Miadi-18's local mirrors. The WEST direction asks: "Is what we have still true? Does our mirror still reflect the source?"

---

## 4. Propagation Needs

Changes here affect downstream consumers in a predictable cascade:

| When this changes... | These must respond... |
|---------------------|----------------------|
| coaia-narrative updates Entity/Relation types | `lib/coaia/types.ts` must be reviewed for drift |
| `lib/coaia/types.ts` updates | `.github-hooks/stc/` bots may need type import updates |
| `lib/coaia/chart-editor.ts` updates | `app/stc-monitor/` API endpoints may need adjustment |
| New MCP tools in coaia-narrative | Evaluate whether `lib/coaia/` needs new mirror files |
| JSONL storage format changes | Both `jsonl-parser.ts` and any `.coaia/` data files need migration |

---

## 5. Pattern Note: `.spec.md` + `.kin.md`

This follows the **spec + kin companion** pattern:

- **`.spec.md`** — what the integration IS (RISE: intent, specification, structure, acceptance criteria)
- **`.kin.md`** — where the integration SITS (lineage, siblings, position, propagation needs)
- **`KINSHIP.md`** — where the *directory* sits (project-level identity, stewardship, boundaries)

---

*Authored: 2026-03-08. PDE: 2603071908--b0e24122-f0f4-450d-bd71-31ced261ea0e (NORTH direction).*
