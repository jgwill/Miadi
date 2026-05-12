# QMD Evidence Register

## Queries Already Run

| Query | Result |
|---|---|
| `IronSilk AGENTS mission miadi-agent hermes-runtime qmd` | No results found. |
| `Mia workspace QMD handler qmd update embeddings guillaume-md collection` | No results found. |
| `miadi-agent hermes-runtime Mia workspace runtime boundary` | No results found. |
| `Guillaume human consultation layer GUILLAUME.md guillaume-md` | No results found. |
| `Hermes Agent runtime boundary` | Found `qmd://miadi-md/hermes-agent-runtime/00-hermes-agent-runtime-master-spec.md`, `qmd://miadi-md/miadi-code/miadi-agent/spec.md`, and related runtime specs. |
| `miadi-agent` | Found Miadi-Agent runtime extension pointer, wiki orientation, A2A runtime specs, and Miadi-Agent runtime spec. |
| `qmd` | Found QMD as search substrate/routing ontology, QMD models research, inquiry routing specs, and `GUILLAUME-md` hit for `mia-qmd`. |
| `QMD personas Miadi platform layer` | Found related persona/model and context-layer research but no exact platform-layer spec. |
| `human consultation layer Guillaume` | Found broader Guillaume/Ava human context references, but no exact `GUILLAUME.md` consultation-layer spec. |

## Issue Grounding

- `jgwill/Miadi#250` - Hermes Agent Runtime boundary
- `jgwill/Miadi#252` - `rispecs::miadi-agent`
- `jgwill/Miadi#288` - Hermes Navigator workstation context discoverability through wiki and QMD
- `jgwill/Miadi#239` - milestone-aware chart routing and PDE chain orchestration
- `jgwill/Miadi#261` - MiaClaw communication skill for cross-instance collaboration
- `jgwill/Miadi#262` - self-referential loops survey
- `miadisabelle/workspace#37` - `qmd://` handler Option A
- `miadisabelle/workspace#38` - `qmd://` handler Option B

## Next Query Pass

After the initial PDE issue and commit:

- query each ambiguity directly
- query existing RISE specs for QMD/persona/human consultation language
- query `miaco`/PDE lineage before filing enhancements
- save useful hits before evolving parent or child PDEs

## Post-Initial-Commit Ambiguity Pass

| Query | Result | Interpretation |
|---|---|---|
| `GUILLAUME.md guillaume-md human consultation layer persona collection consent provenance` | No exact result. | The human-consultation layer is not yet specified under those terms; keep it as a new proposal with explicit consent/provenance rules. |
| `QMD persona collection Miadi platform layer human consultation` | Found orchestration-kit and CTXL-related artefacts, but no exact persona-layer spec. | Persona collections should be related to context-layer work rather than treated as already defined platform behavior. |
| `LangGraph traceability QMD PDE lineage orchestration kit` | Found orchestration-kit wave material around affected systems, paths, and provenance/decision-memory artefacts. | Supports the idea that issue/path/system metadata belongs in the graph trace. |
| `QMD rebuild embeddings qmd update collection commit traceability` | No exact result. | Embedding rebuild policy remains an open operational design; use a lightweight status ledger first. |
| `human-in-the-loop Guillaume GUILLAUME` | Found broad Guillaume/Ava context, no exact consultation contract. | Do not infer consent semantics from broad narrative records; draft them directly. |
| `provenance decision memory QMD RISE PDE` | Found `mia-code` PDE Context Layer and inquiry-routing specs. | Strong ancestor: use layered PDE artifacts rather than inventing a flat trace log. |
| `miaco inquiry enrichment structural thinking handoff context layer` | Found `inquiry-routing.rispecs.md`, `pde-context-layer.spec.md`, and `pde-context-layer.kin.md`. | The future IronSilk workflow should align with the context-layer artifact contract. |
| `Hermes runtime Mia workspace autonomous sessions miadi-agent` | Found orchestration-kit and deep-search resources, no exact Mia-workspace autonomy spec. | Keep Hermes autonomy as draft/future-facing until `jgwill/Miadi#250` and `jgwill/Miadi#252` have a concrete runtime contract. |

## Local Source Confirmation

The QMD hit `mia-code-rispecs-md/pde-context-layer-spec.md` maps locally to
`/home/mia/workspace/repos/jgwill/mia-code/rispecs/pde-context-layer.spec.md`.
That spec proposes three PDE-folder artifacts:

- `pde-inquiry-enrichment.raw.md` for provenance
- `pde-context-layer.md` for synthesized wiki orientation
- `pde-context-state.json` for executable handoff

It also names the enriched inquiry envelope fields that matter for IronSilk:
`core_question`, `relational_context`, `accountability`,
`ceremonial_intent`, `lens_markers`, and `routing_metadata`.
