# Event-Driven Documentation — Foundation Packet

**Tracking issue**: `jgwill/Miadi#530` (event-driven documentation workflow — next-cycle optimal goal)
**Related RISE spec**: `rispecs/event-driven-documentation/00-event-driven-documentation-workflow.spec.md`
**Related entity**: Atlas (`rispecs/atlas/00-atlas-documentation-entity.spec.md`, `jgwill/Miadi#529`)
**Date created**: 2026-07-23
**Packet status**: 🌱 Initial — lean crosswalk packet; reuses existing foundations rather than re-researching them
**Verification**: `training-knowledge` — canonical sources named from established literature; live-verify before external transmission
**Visualization**: https://claude.ai/code/artifact/5a71f4ee-f5f4-4c15-8ff0-1d74d34729a6 — private artifact on the maintainer's account; share via the page's share menu

---

## Purpose

Academic grounding for the **event-driven documentation workflow** — the pattern
where a platform's own event stream authors its documentation, rendered
deterministically and kept current by an autonomic loop. This packet names the
research traditions the workflow stands on, and — per the balance the maintainer
asked for — **reuses existing foundation packets** instead of re-deriving fields
already grounded in this repo.

## Fields covered

| Field | Why it matters here | Grounding |
|-------|---------------------|-----------|
| **Event-Driven Architecture (EDA)** | events, not schedules or hand-edits, are the authorship signal | this packet + `jgwill/Miadi#135` |
| **Autonomic computing (MAPE-K)** | monitor→analyze→plan→execute over a knowledge model is the loop shape | this packet + `jgwill/Miadi#402` |
| **Knowledge organization & provenance** | the becoming-model and open-gate ledger are provenance chains | reuse → `foundations/knowledge-organization-archives-and-provenance/` |
| **Information visualization & exposure** | the rendered surfaces (Atlas map, pages) are the exposure layer | reuse → `foundations/content-visualization-and-exposure/` |
| **Multi-agent systems & orchestration** | the read-only subscriber sits beside the herd without dispatching it | reuse → `foundations/multi-agent-systems-and-software-orchestration/` |

## Files

- `context-layer.md` — canonical terms, fields, provenance rules, reuse crosswalk
- `intent-understanding.md` — why this packet exists, audience, structural tension
- `synthesis.md` — the bounded synthesis: how the five fields compose the workflow
- `source-ledger.yaml` — sources with provenance and verification status

## Reuse note

The three "reuse" rows above are **not** re-researched here. Their fields are
already grounded in the named packets; this packet crosswalks to them and adds
only the two fields specific to *event-driven* documentation (EDA, MAPE-K) plus
the synthesis that composes all five.
