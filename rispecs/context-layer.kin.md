# Context Layer — Relational Position

> Companion to `context-layer.spec.md` — the `.kin.md` carries *where this Context Layer sits* relationally across the Miadi ecosystem. Reframed as a **consumption kinship**: Miadi is downstream of AvaLangStack, not parallel to it.

**Status**: 🌱 Scaffold — consumption kinship named; lineage tables will deepen as binding code lands.

---

## 🌊 Anchor

**GitHub Issue**: [jgwill/workspace#49](https://github.com/jgwill/workspace/issues/49)

---

## 1. Ancestors (where this comes from)

### Direct AvaLangStack ancestors (Miadi consumes these)

| Ancestor | Location | What it gives the Context Layer |
|---|---|---|
| `ava-langgraph-inquiry-routing-engine` | `/workspace/repos/avadisabelle/ava-langgraphjs/libs/inquiry-routing-engine/` (spec: `docs/rispecs/01-inquiry-routing-engine.spec.md`) | Four-direction state machine (EAST→SOUTH→WEST→NORTH), `InquiryRoutingState`, `ceremony_hold` gate, `StateGraph` factory |
| `ava-langgraph-narrative-intelligence` | `/workspace/repos/avadisabelle/ava-langgraphjs/` (spec: `docs/rispecs/narrative-intelligence/narrative-intelligence.spec.md`) | `UnifiedNarrativeState` — the shared state contract; `ThreeUniverseProcessor` (Engineer/Ceremony/Story); `NarrativeRedisManager` |
| `ava-langchain-state-machine-spec` | `/workspace/repos/avadisabelle/ava-langchainjs/libs/` (spec: `docs/rispecs/state-machine-spec/state-machine-spec.spec.md`) | Declarative workflow blueprints, `AccountabilityMap`, formal validation, Mermaid visualization |
| `ava-langchain-relational-intelligence` | `/workspace/repos/avadisabelle/ava-langchainjs/libs/` (spec: `docs/rispecs/relational-intelligence/relational-intelligence.spec.md`) | `FireKeeper`, `MedicineWheelFilter`, `ValueGate`, `ImportanceUnit`, `SpiralTracker`, `LiminalBuffer` — the relational-accountability layer |

### Conceptual ancestors (not consumed as code, but informing shape)

| Ancestor | Location | What it gave |
|---|---|---|
| RISE Framework v1.2 | `/workspace/llms/llms-rise-framework.txt` | Reverse-engineer → Intent-extract → Specify → Export + structural tension vocabulary |
| Medicine Wheel ontology-core | `/workspace/repos/jgwill/medicine-wheel/` | Four Directions semantics; ancestor of `ava-langchain-relational-intelligence` |
| Robert Fritz structural tension | `/src/llms/llms-structural-tension-charts.txt` | Current reality ↔ desired outcome dynamic; creative orientation |
| PDE parent-child feature | `/a/src/dummass/.pde/2604220902--f1801807-...` + `.../2604221015--fd9e55ee-...` | Live witness that `parent_pde_id` + shared `session_id` works end-to-end |
| contrib-f1801807 gaps | `/src/Miadi/.pde/2604160616--534a894e-5ba5-4552-9c57-eb209f4d2120/contrib-f1801807-b9a5-4bbd-b35e-3766888ee6f2.pde.md` | Named the four gaps this consumption closes (tree fanout, strand split, pde/consume, session_id reuse) |

## 2. Siblings (Miadi-side rispecs that coordinate with this one)

| Sibling | File | Relationship |
|---|---|---|
| coaia-narrative-integration | `./coaia-narrative-integration.spec.md` | Provides STC schema the Context Layer's narrative beats reference |
| milestone-chart-routing | `./milestone-chart-routing.rispec.md` | Supplies the milestone → issue → inquiry hierarchy the PDE tree mirrors |
| pde-web-ui | `./pde-web-ui/` | UI consumer of the Context Layer state for operator visibility |
| stc-bot-monitoring | `./stc-bot-monitoring/` | Observability plane; bot mentions become beats in `UnifiedNarrativeState` |
| storytelling-lattice | `./Storytelling_Lattice.spec.md` + `./Storytelling_Integration.spec.md` | Shares `ThreeUniverseProcessor` lens — narrative lattice IS the Story universe |
| cross-attention-narrative-memory | `./cross-attention-narrative-memory/` | Memory substrate for long-lived narrative state across sessions |

## 3. Descendants (what this may grow)

- **LangGraph POC node set** — thin Miadi adapter that binds `UnifiedNarrativeState` + `InquiryRoutingState` over a live PDE tree
- **CrewAI-vs-LangGraph comparison doc** — empirical write-up once the POC runs (answers jgwill/workspace#49 directly)
- **`miaco tree fanout` integration** — contrib-f1801807 item 1 wired through `InquiryRoutingGraph` instead of shell-loop
- **Three-universe perspective composer** — uses `ThreeUniverseProcessor` to render the Engineer/Ceremony/Story perspectives at milestone close (PLATFORM-NEEDS item S)
- **Merged AvaLangStack import surface** — when `ava-langchainjs` + `ava-langgraphjs` consolidate, this spec's import table updates but its shape does not

## 4. Merge trajectory

`ava-langchainjs` and `ava-langgraphjs` are on a path to merge into one library. Miadi's consumption design should:
- Place the adapter seam at the *export surface*, not at the package boundary
- Treat the merge as an import-level refactor, not a semantic change
- Keep `context-layer.spec.md` and this `.kin.md` as the single source of truth for which exports Miadi binds to

## 5. Position statement

Miadi is **downstream** of AvaLangStack for Context Layer concerns. It does not invent shared state, four-direction graphs, relational gating, or three-universe synthesis — AvaLangStack already does. Miadi's contribution is:
1. The PDE tree as concrete event source
2. The milestone-chain ↔ issue ↔ inquiry hierarchy as the traversal pattern
3. The web-shell + code-server + preview-sandbox as the experience layer
4. Thin adapters binding 1–3 into AvaLangStack's typed state

That is the kinship. Nothing more is being claimed here.
