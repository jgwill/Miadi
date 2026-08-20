# Storyweaver Foundations

**Branch:** `feat/miadi-agent-runtime-250-gaia`
**Date:** 2026-05-19
**Artifact:** `.pde/2605191404--fc39edd8-4d36-443d-b7d8-4e3617fc9835/miadi-storyweaver-discovery.html`

## Purpose

This folder grounds the Miadi Storyweaver Orchestration Kit — a 13-agent, 9-skill storytelling pipeline — in recognized academic and professional fields. Each subfolder identifies the disciplinary scaffolding that legitimizes a design or engineering decision. These are not decorative citations; they are the load-bearing beams: they answer "why this structure?" to academic, engineering, and narrative audiences simultaneously.

## Fields Covered

| Subfolder | Field | Primary anchor |
|-----------|-------|----------------|
| `human-computer-interaction-and-information-architecture/` | HCI & IA | Tab/card design, progressive disclosure, dual legibility |
| `narrative-studies-and-digital-storytelling/` | Narratology & Digital Storytelling | Story bible, pipeline logic, episode memory |
| `knowledge-organization-archives-and-provenance/` | Archival Science & Provenance | Source ledger, episode packet, OAIS, FAIR |
| `multi-agent-systems-and-software-orchestration/` | MAS & Workflow | Agent roles, handoffs, state manifest, pause gates |
| `hAWK/` | Hierarchical Agent Workflow & Computational Narrative | Five layers, sixteen interfaces, CreAgentive, A2A v2 lineage |
| `learning-sciences-cognitive-apprenticeship/` | Learning Sciences | Portal-as-teaching surface, scaffolded disclosure *(stub)* |
| `ritual-design-indigenous-research-paradigms/` | Relational & Ceremonial Design | Medicine Wheel soft binding, consent gates, relational accountability *(stub — handle with care)* |

## How These Feed the Storyweaver Design Artifact

Each field validates specific design decisions in the durable HTML portal:
- **HCI/IA** → tab structure, agent card click-expand, density toggle, dual human/agent legibility
- **Narratology** → agent mandate boundaries, continuity ledger as first-class artifact, episode packet structure
- **Archival Science** → `source-ledger.json`, `story-metadata.json`, `INDEX.md` conventions, durable packets
- **MAS** → Orchestration Architect as central conductor, `state.md` as blackboard, FIPA-inspired handoff contracts, pause/escalation gates
- **Learning Sciences** → progressive disclosure across 5 views as cognitive scaffolding
- **Ritual Design** → soft Medicine Wheel binding (orientation, not constraint), cultural protocol gate, consent/authority review

## How These Feed Voice-Chronicle / Miadi-Chronicle

Each `field.md` includes a **Lines worth carrying into voice chronicle** section: short, speakable formulations that translate academic grounding into Miadi's narrative register. Chronicle episodes can open with these lines as intellectual grounding before moving into the session story.

## How These Feed Visual Prompts

`visual-seeds.md` extracts one visual motif per field — ready for Grok Imagine or similar image generation. Each motif is described in prompt-ready language grounded in the field's visual vocabulary.

## Research Method

Diamond pattern: 4 parallel Sonnet research agents (HCI, Narrative, Provenance, MAS) + 2 inline stubs (Learning Sciences, Ritual Design). All sources drawn from training knowledge (cutoff August 2025); DOIs and URLs are training-knowledge references — verify before citing in formal publications.

## Closure Procedure

When a session produces or extends Storyweaver/foundations artifacts:

1. Relate implemented decisions to `deep-research-foundations` — note which field(s) grounded them
2. Append provenance to `source-ledger.yaml` (or the relevant `field.md` ledger section)
3. Commit only the touched foundations files with an issue-scoped message (ref `jgwill/Miadi#341` or a successor)
4. If a committed artifact does not yet exist, open a blocker issue labeled `foundations: grounding` before closing the session
