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
- [ ] Diagram: Webhook ETL & Redis memory keys
- [ ] Diagram: Session API endpoints & key flows
- [ ] Flowchart: Workflow CLI happy path
- [ ] List features ↔ files ↔ user intents table

### Reference Diagram – GitHub → Agents Pathway *(draft)*
```mermaid
sequenceDiagram
  participant GitHub as "GitHub"
  participant Webhook as "/api/workflow/webhook"
  participant Redis as "Redis KV"
  participant Agents as "Spiral Agents"
  participant Dashboard as "Workflow Dashboard"

  GitHub->>Webhook: Webhook Event JSON
  Webhook->>Redis: store raw event (TTL)
  Webhook->>Redis: store structured key
  Webhook-->>Agents: enqueue event id
  Agents->>Redis: retrieve event data
  Agents-->>Dashboard: update run status
```

---

## Phase 2 – Intent Refinement & BDD Generation

### Objectives
- Surface ambiguities & decisions as `[Clarification Needed]` / `[Discussion Point]`.
- Produce Gherkin scenarios for critical user behaviours:
  - Webhook validation & storage
  - Session start/switch/end flows
  - Dashboard refresh & filtering

### Deliverables
- `Miadi_SpecLang_Refined_L2.md` containing questions & BDD.

### Active TODOs
- [ ] Audit Phase 1 draft for gaps
- [ ] Generate ≥5 key BDD scenarios per domain area
- [ ] Tag outstanding decisions

---

## Phase 3 – Export Optimisation

### Targets & Formats
| Export | Audience | File | Notes |
| ------ | -------- | ---- | ----- |
| LLM DSL | Autogen LLMs | `Miadi_LLM_Export.spec.md` | YAML/Markdown DSL, machine-readable |
| Agent Discussion | Multi-agent runtime | `Miadi_Agent_Discussion.spec.md` | BDD-focused with discussion hooks |
| Human Review | Stakeholders | `Miadi_Human_Review.spec.md` | Narrative + exec summary |

### Active TODOs
- [ ] Define DSL schema for Miadi modules
- [ ] Transform refined spec into three export variants
- [ ] Attach `completeness_level: Enhanced_With_BDD_and_Questions` metadata

---

## Change Log
| Date (YY-MM-DD HH:MM) | Author | Note |
| --------------------- | ------ | ---- |
| 24-07-07 ??:?? | Cursor AI | Initial scaffold of phased SpecLang plan |

---

> Continue updating this file as tasks complete & new insights emerge. This serves as the single source of truth for SpecLang progression.
