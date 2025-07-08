# Miadi SpecLang Programme – Phased Roadmap

> This file orchestrates the end-to-end SpecLang extraction & refinement workflow for the **Session / Webhook / Workflow** mechanics of Miadi-18.  It follows the three-phase process outlined in the prompt.

---

## Executive Overview
- **Scope**: GitHub Webhook ingestion, Session APIs, Workflow engine/CLI, and Dashboard visualisation.
- **Goal**: Capture user-facing intent, refine via BDD questions, and prepare multi-audience export docs.

---

## Phase 1 – Reverse-Engineering & Discovery

### Workstreams
1. **Core Intent Discovery** – Articulate the “why” behind Webhook-→Session orchestration.
2. **UX Flow Mapping** – Trace user journeys across:
   - Webhook event ingestion & storage
   - Session lifecycle (start → interact → end)
   - Workflow CLI usage
   - Dashboard insight consumption
3. **Feature Inventory & Technical Patterns** – Catalogue APIs, CLI commands, ETL transforms, Redis data shapes.

### Deliverables
- `Miadi_SpecLang_Draft_L1.md` – raw spec capturing intents & behaviours.
- Architecture diagram(s) covering data flow & actors.

### Active TODOs
- [x] Diagram: Webhook ETL & Redis memory keys
- [x] Diagram: Session API endpoints & key flows
- [x] Flowchart: Workflow CLI happy path
- [x] List features ↔ files ↔ user intents table
- [x] Map Story Generation & Narrative Performance pipeline

### Reference Diagram – GitHub → Agents Pathway *(draft)*
```
```

## Phase 2 – Ambiguity Audit & Behaviour-Driven Clarification

### Objectives
- Surface open questions & grey areas from Draft L1.
- Formulate Behaviour-Driven Development (BDD) examples to lock observable outcomes.
- Engage stakeholders (or proxy answers) to resolve unknowns.

### Workstreams
1. **Question Harvesting** – Compile "what if?" and edge-case prompts for each subsystem.
2. **Gherkin Scenario Drafting** – Write Given/When/Then examples for:
   - Webhook ingestion & ETL
   - Session lifecycle operations
   - Story generation pipeline
   - Narrative performance playback
3. **Acceptance Criteria Consolidation** – Convert answered questions into SpecLang statements.

### Deliverables
- `Miadi_SpecLang_Draft_L2.md` (this phase’s artefact)
- Set of `.feature` files under `specs/features/`
- Updated diagrams (error flows, alternate paths) if needed

### TODOs
- [ ] Draft L2 doc with open-questions table & initial BDD scenarios *(todo_phase2_doc)*
- [ ] Commit L2 questions to repo as `.feature` skeletons *(todo_bdd_features)*
- [ ] Review/answer ambiguities, iterate until scenarios pass lint