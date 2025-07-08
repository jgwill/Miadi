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