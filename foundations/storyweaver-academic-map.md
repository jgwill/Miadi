# Storyweaver Academic Map

**Date:** 2026-05-19
**Purpose:** One conceptual map synthesizing all foundation fields — what each legitimizes and which design decisions it supports.

---

## The Structural Argument

The Storyweaver portal is defensible across three audiences simultaneously:

| Audience | Needs | Fields that answer |
|----------|-------|-------------------|
| Academic | Recognized disciplines, citations, precise terminology | HCI/IA, Narratology, Archival Science, MAS |
| Engineering | Architecture, data model, provenance, implementation | MAS, Archival Science, HCI/IA |
| Storytelling/Narrative | Voice, memory, continuity, mythic framing, dramaturgical logic | Narratology, Ritual Design, Learning Sciences |

---

## Field Map

```
                    STORYWEAVER PORTAL
                          │
          ┌───────────────┼───────────────┐
          │               │               │
    [STRUCTURE]      [KNOWLEDGE]     [RELATION]
          │               │               │
    ┌─────┴─────┐   ┌─────┴─────┐   ┌────┴──────┐
    │  MAS &    │   │ Archival  │   │ Narrative │
    │Orchestr.  │   │ Science & │   │ Studies & │
    │           │   │Provenance │   │ Digital   │
    └─────┬─────┘   └─────┬─────┘   │Storytell. │
          │               │         └────┬──────┘
          │               │              │
    ┌─────┴─────┐   ┌─────┴─────┐   ┌────┴──────┐
    │  HCI &    │   │ Learning  │   │  Ritual   │
    │   Info    │   │ Sciences  │   │  Design & │
    │Architect. │   │(stub)     │   │Indigenous │
    └───────────┘   └───────────┘   │ Paradigms │
                                    │  (stub)   │
                                    └───────────┘
```

---

## What Each Field Legitimizes

### HCI & Information Architecture
**Legitimizes:** Tab structure, agent card click-expand, density toggle, dual human/agent legibility, progressive disclosure across 5 views.
**Key claim:** "Overview first, zoom and filter, details on demand" (Shneiderman 1996) is the theoretical mandate for how the portal reveals information.
**Design decisions it supports:** collapsed agent cards, JSON/YAML toggle as rendering transform, tab-per-view structure, cognitive load ceiling of ~7 visible attributes per card.

### Narrative Studies & Digital Storytelling
**Legitimizes:** 13-agent pipeline sequence, story bible as continuity contract, continuity ledger as active constraint system, episode memory structure, agent mandate boundaries as distinct transmedia contributions.
**Key claim:** The pipeline (Brief → Bible → Outline → Chapters → Export) mirrors the dramaturgical arc (Aristotle → Bordwell) — giving the 13-agent sequence narrative logic, not just production logic.
**Design decisions it supports:** bible as read-before-writing artefact, beat-level chapter contracts, episode memory browser, handoff payloads carrying storyworld delta.

### Knowledge Organization, Archives & Provenance
**Legitimizes:** Source ledger, story-metadata.json schema, INDEX.md as finding aid, session folder naming convention (date--uuid--slug), export packet as archival information package.
**Key claim:** The OAIS SIP/AIP/DIP model maps directly to the Storyweaver export workflow — session workspace = SIP, story-packet = AIP, delivered story = DIP (Wilkinson et al. 2016 FAIR principles overlay for reusability).
**Design decisions it supports:** Dublin Core elements in metadata, BagIt-inspired manifest in exports/, W3C PROV-DM fields in source-ledger, persistent session UUIDs.

### Multi-Agent Systems & Software Orchestration
**Legitimizes:** Orchestration Architect as central conductor (not choreography), state.md as blackboard, FIPA-inspired handoff contracts, four pause routes (accept/revise/pause/ask-human).
**Key claim:** Hearsay-II's blackboard (1980) is the canonical precedent for state.md — and the pause condition (Horvitz 1999) is not a failure mode but a designed mixed-initiative gate.
**Design decisions it supports:** orchestration over choreography, state.md write discipline, handoff envelope schema, JSON/YAML as single-source dual-surface artifact.

### Learning Sciences & Cognitive Apprenticeship *(stub)*
**Legitimizes:** Demo scenario (Brief → Story Bible) as worked example, density toggle as scaffolding fading, agent card click-expand as coaching move, progressive disclosure as zone of proximal development support.
**Key claim:** The portal is simultaneously a working tool and a teaching surface — cognitive apprenticeship theory (Collins et al. 1989) grounds the design obligation to make expert reasoning visible.

### Ritual Design & Indigenous Research Paradigms *(stub — handle with care)*
**Legitimizes:** Soft Medicine Wheel binding as orientation frame, Cultural Protocol Steward as relational accountability gate, source ledger as accountability document (not just citation list), consent/authority review queue.
**Key claim:** Two-Eyed Seeing (Elder Marshall) grounds the decision to hold structural and relational knowledges simultaneously without resolving the tension — the compass in the header orients, the Cultural Protocol Steward gates.
**Caution:** This field requires engagement with Indigenous knowledge holders before being treated as authoritative. The stub is a flag of obligation, not a license.

---

## Cross-Field Synthesis

Three tensions run across all fields and must be held in the design:

| Tension | Structural pole | Relational pole | Design response |
|---------|----------------|----------------|-----------------|
| Machine vs. human legibility | JSON/YAML, structured state | Narrative prose, human-readable cards | JSON/YAML ↔ human view toggle; single source rendered twice |
| Archive vs. living document | Durable packets, provenance chains | Evolving story bible, continuity updates | Versioned artefacts with `wasRevised` provenance links |
| Orchestration vs. emergence | Central conductor, state manifest | Agent creativity, narrative surprise | Orchestration Architect holds state; agents hold creative mandate within bounds |

---

## What This Map Does Not Cover

- Real-time session console (runtime concern, not design-pass scope)
- Auth and access control (production concern)
- Full OAIS compliance (over-specification for mid-fi pass)
- Hard Medicine Wheel navigation (scope boundary — light dressing only)
- AutoGen/CrewAI as design precedents (useful practice; not peer-reviewed)
